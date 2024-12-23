const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');

const onem2m = require('../../../utils/onem2m');
const bluesen = require('../../../utils/bluesen');
const errors = require('../../../utils/response/errors');

const DeviceRepository = require('../../../core/repository/device');
const AlarmService = require('../../../core/service/alarm');

const SUCCESS_CODE = `CTR_DVCS_IN_001`;

const ERROR_CODES = {
  UNEXPECTED_ERROR: new errors.InternalServerError(
    'ERR_CTR_DVCS_IN_001',
    'Unexpected error processing alarm-related requests'
  ),
  DEVICE_TYPE_MISMATCH: new errors.BadRequestError(
    'ERR_CTR_DVCS_IN_002',
    'Device type is not ADS.'
  ),
};

const getLastAI = wrapAsyncDBController(async (req, res, next) => {

});

const getLastDI = wrapAsyncDBController(async (req, res, next) => {

});

const getAI = wrapAsyncDBController(async (req, res, next) => {

});

const getDI = wrapAsyncDBController(async (req, res, next) => {

});

module.exports = {
  getLastAI,
  getLastDI,
  getAI,
  getDI,
}