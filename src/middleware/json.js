const express = require('express');
const { wrapResponse } = require('./asyncWrapper');

/**
   * 
   * @param {express.Request} req 
   * @param {express.Response} res 
   * @param {express.NextFunction} next 
   */
const customExpressJSON = (req, res, next) => {
  wrapResponse(res);
  express.json()(req, res, (err) => {
    if (err) {
      res.status(400).error(
        "ERR_MDD_JSON_001",
        err.message
      );
    }
    else
      next();
  });
};

module.exports = {
  customExpressJSON
};