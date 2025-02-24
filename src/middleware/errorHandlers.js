const express = require('express');
const { wrapResponse, NewExpressResponse } = require('./asyncWrapper');
const response = require('../utils/response');
const logger = require('../../logger');

const apiErrorHandlers = {
  /**
   * 
   * @param {express.Request} req 
   * @param {NewExpressResponse} res 
   * @param {express.NextFunction} next 
   */
  notFoundHandler: (req, res, next) => {
    wrapResponse(res);
    res.status(404).error('ERR_MDD_RES_001', `Unfound api : '${req.originalUrl}'`);
  },
  /**
   * 
   * @param {Error} err 
   * @param {express.Request} req 
   * @param {NewExpressResponse} res 
   * @param {express.NextFunction} next 
   */
  errorHandler: (err, req, res, next) => {
    wrapResponse(res);
    if (err instanceof response.errors.BaseCustomError) {
      res.status(err.statusCode).error(
        err.code,
        err.message,
        // err.stack ? err.stack.split('\n') : err.stack
      );
    }
    else {
      logger.error(err.stack);
      res.status(500).error(
        'ERR_MDD_RES_002',
        'The server encountered an unexpected error. Please contact your server administrator.',
        // err.stack ? err.stack.split('\n') : err.stack
      );
    }
  }
};



const viewsErrorHandlers = {
  /**
   * 
   * @param {express.Request} req 
   * @param {NewExpressResponse} res 
   * @param {express.NextFunction} next 
   */
  notFoundHandler: (req, res, next) => {
    wrapResponse(res);
    res.status(404).render('pages/error', {
      title: 404,
      summary: "페이지를 찾을 수 없습니다",
      description: "죄송합니다. 요청하신 페이지를 찾을 수 없습니다.",
    });
  },
  /**
   * 
   * @param {Error} err 
   * @param {express.Request} req 
   * @param {NewExpressResponse} res 
   * @param {express.NextFunction} next 
   */
  errorHandler: (err, req, res, next) => {
    wrapResponse(res);
    if (err instanceof response.errors.BaseCustomError) {
      let description = err.message;
      if (err.statusCode === 400) {
        description = '잘못된 요청입니다.'
      }
      else if (err.statusCode === 401) {
        description = '인증되지 않았습니다.'
      }
      else if (err.statusCode === 403) {
        description = '권한이 없습니다.';
      }
      else if (err.statusCode === 410) {
        description = '더 이상 사용할 수 없습니다. <br>관리자에게 문의해 주십시오.';
      }
      else if (err.statusCode === 500) {
        description = '서버에 오류가 발생했습니다.<br>관리자에게 문의해 주십시오.';
      }

      res.status(err.statusCode).render('pages/error', {
        title: err.statusCode,
        summary: err.name,
        description,
      });
    }
    else {
      logger.error(err.stack);
      res.status(500).render('pages/error', {
        title: 500,
        summary: "서버 오류",
        description: "죄송합니다. 서버에 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.",
      });
    }
  }
};

module.exports = {
  apiErrorHandlers,
  viewsErrorHandlers,
};