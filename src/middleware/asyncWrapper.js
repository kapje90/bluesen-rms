const express = require('express');

const { withTransaction, withConnection } = require('../../config/db');
const response = require('../utils/response');
const config = require('../../config');
const logger = require('../../logger');

/**
 * 
 * @typedef {(code: string, data:Object) => void} ExpressSuccessFunction 
 */

/**
 * 
 * @typedef {(code: string, msg:Object, debug:any|undefined) => void} ExpressErrorFunction 
 */

/**
 * @typedef {express.Request & {
 *   dbConn: import("mysql2/promise").PoolConnection, 
 *   user: {id:number, role:number, founder:string, data:Promise<import('../core/model/schema/user').RmsUser>} | undefined
 * }} NewExpressRequest
 */

/**
 * @typedef {express.Response & {success:ExpressSuccessFunction, error:ExpressErrorFunction}} NewExpressResponse
 */

/**
 * 
 * @param {express.Response} res
 */
const wrapResponse = (res) => {
  res.success = (code, data) => {
    if (res.statusCode >= 400) res.status(200);

    res.json(response.formatSuccess(code, data));
  };
  res.error = (code, msg, debug = undefined) => {
    if (res.statusCode < 400) res.status(400);

    const error = response.formatError(code, msg);
    if (config.runEnv === 'development') {
      error.debug = debug;
    }
    res.json(error);
  };
};

/**
 * @param {(req: NewExpressRequest, res: NewExpressResponse, next: express.NextFunction) => any} fn 
 */
const wrapAsyncController = (fn) => {
  /**
   * @param {express.Request} req
   * @param {NewExpressResponse} res
   * @param {express.NextFunction} next
   * @returns {Promise<void>}
   */
  return (req, res, next) => {
    wrapResponse(res);
    Promise.resolve(fn(req, res, next))
      .then((result) => {
        if (result !== undefined && !res.headersSent) {
          res.send(result);
        } else if (!res.headersSent) {
          next();
        }
      })
      .catch((error) => {
        next(error);
      });
  };
};


/**
 * @param {(req: NewExpressRequest, res: NewExpressResponse, next: express.NextFunction) => Promise<any>} fn 
 */
const wrapAsyncDBController = (fn, transaction_mode = true) => {
  /**
   * @param {express.Request} req
   * @param {express.Response} res
   * @param {express.NextFunction} next
   */
  return (req, res, next) => {
    wrapResponse(res);

    const getConnection = transaction_mode ? withTransaction : withConnection;

    getConnection(async (conn) => {
      try {
        req.dbConn = conn;

        const result = await Promise.resolve(fn(req, res, next));

        if (!res.headersSent) {
          if (result !== undefined) {
            res.send(result);
          } else {
            next();
          }
        }

        return result;
      } catch (error) {
        if (!res.headersSent) {
          next(error);
        }
        throw error;
      } finally {
        req.dbConn = undefined;
      }
    }).catch(error => {
      logger.error('Transaction error:', error);
      if (!res.headersSent && !res.finished) {
        next(error);
      }
    });
  };
};

module.exports = {
  wrapResponse,
  wrapAsyncController,
  wrapAsyncDBController,
  /**
   * @type {ExpressSuccessFunction}
   */
  ExpressSuccessFunction: null,
  /**
   * @type {ExpressErrorFunction}
   */
  ExpressErrorFunction: null,
  /**
   * @type {NewExpressRequest}
   */
  NewExpressRequest: null,
  /**
   * @type {NewExpressResponse}
   */
  NewExpressResponse: null,
};