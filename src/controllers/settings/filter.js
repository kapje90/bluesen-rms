const { wrapAsyncDBController } = require('../../middleware/asyncWrapper');

const RmsFilterSettingRepository = require('../../core/repository/filterSetting');

const errors = require('../../utils/response/errors');

const SUCCESS_CODES = {
  CREATE: 'CTR_STTN_FLTR_001',
  GET: 'CTR_STTN_FLTR_002',
};

const ERROR_CODES = {
  UNEXPECTED_ERROR: new errors.InternalServerError(
    'ERR_CTR_STTN_FLTR_001',
    'Unexpected error during operation related to filter settings'
  ),
};

const createFilter = wrapAsyncDBController(async (req, res, next) => {
  const { env, page, json: settingJson } = req.body;

  const ss_id = req.user.founder;
  
  try {
    const filterSettingRep = new RmsFilterSettingRepository(req.dbConn);
    const result = await filterSettingRep.create({
      ss_id, env, page, json: JSON.stringify(settingJson)
    });

    return res.success(SUCCESS_CODES.CREATE, result);
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    console.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

const getFilter = wrapAsyncDBController(async (req, res, next) => {
  const { env, page } = req.query;

  const ss_id = req.user.founder;

  try {
    const filterSettingRep = new RmsFilterSettingRepository(req.dbConn);
    const result = await filterSettingRep.findJsonByPrimaryKey(ss_id, env, page)

    return res.success(SUCCESS_CODES.GET, result);
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    console.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

module.exports = {
  createFilter,
  getFilter,
};