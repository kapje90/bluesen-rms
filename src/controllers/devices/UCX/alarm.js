const logger = require('../../../../logger');

const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');

const Joi = require('joi');

const onem2m = require('../../../utils/onem2m');
const bluesen = require('../../../utils/bluesen');
const dataUtils = require('../../../utils/data');
const DeviceRepository = require('../../../core/repository/device');
const AlarmItemTypeRepository = require('../../../core/repository/alarmItemType');
const AlarmItemsRepository = require('../../../core/repository/alarmItems');
const AlarmLevelRepository = require('../../../core/repository/alarmLevel');
const AlarmTypeRepository = require('../../../core/repository/alarmType');
const AlarmDataTypeRepository = require('../../../core/repository/alarmDataType');
const AlarmHistoryRepository = require('../../../core/repository/alarmHistory');
const AlarmService = require('../../../core/service/alarm');

const errors = require('../../../utils/response/errors');

const SUCCESS_CODES = {
  CREATE_SETTING: 'CTR_DVCS_ALRM_001',
  UPDATE_SETTING: 'CTR_DVCS_ALRM_002',
  DELETE_SETTING: 'CTR_DVCS_ALRM_003',
  MAKE_RECOG: 'CTR_DVCS_ALRM_004',
  MAKE_ALARM_ALERT: 'CTR_DVCS_ALRM_005',
  ALARM_COUNT: 'CTR_DVCS_ALRM_006',
};

const ERROR_CODES = {
  UNEXPECTED_ERROR: new errors.InternalServerError(
    'ERR_CTR_DVCS_ALRM_001',
    'Unexpected error processing alarm-related requests'
  ),
  DEVICE_TYPE_MISMATCH: new errors.BadRequestError(
    'ERR_CTR_DVCS_ALRM_002',
    'Device type is not UCX.'
  ),
  CREATE_FAIL: new errors.BadRequestError(
    'ERR_CTR_DVCS_ALRM_003',
    'Failed to add device alarm settings'
  ),
  UPDATE_FAIL: new errors.BadRequestError(
    'ERR_CTR_DVCS_ALRM_004',
    'Failed to update device alarm settings'
  ),
  DELETE_FAIL: new errors.BadRequestError(
    'ERR_CTR_DVCS_ALRM_005',
    'Failed to delete device alarm settings'
  ),
  UNKNOWN_ALARM_ITEM: new errors.BadRequestError(
    'ERR_CTR_DVCS_ALRM_006',
    'Unknown alarm item'
  ),
  UNKNOWN_ALARM_TYPE: new errors.BadRequestError(
    'ERR_CTR_DVCS_ALRM_007',
    'Unknown alarm type'
  ),
  UNKNOWN_ALARM_LEVEL: new errors.BadRequestError(
    'ERR_CTR_DVCS_ALRM_008',
    'Unknown alarm level'
  ),
  USER_NOT_FOUND: new errors.InternalServerError(
    'ERR_CTR_DVCS_ALRM_009',
    'current user not found'
  ),
  RECOG_FAIL: new errors.BadRequestError(
    'ERR_CTR_DVCS_ALRM_010',
    'Failed to recogintion device alarm monitoring'
  ),
  MISS_MATCHED_DATA_TYPE: new errors.BadRequestError(
    'ERR_CTR_DVCS_ALRM_011',
    'Inconsistent data types'
  ),
  MISS_MATCHED_ALARM_LEVEL: new errors.BadRequestError(
    'ERR_CTR_DVCS_ALRM_012',
    'Inconsistent alarm level'
  ),
  INVALID_BOUNDARY_VALUE: new errors.BadRequestError(
    'ERR_CTR_DVCS_ALRM_013',
    'Invalid boundary value for this alarm item'
  ),
  DUPLICATE_ALARM: new errors.BadRequestError(
    'ERR_CTR_DVCS_ALRM_014',
    'Duplicate alarms'
  ),
  NO_CHANGES: new errors.BadRequestError(
    'ERR_CTR_DVCS_ALRM_015',
    'No changes have been made to the alarm settings'
  ),
};

const _validateSetting = (data) => {
  const EVENT_ALARM_ITEM_TYPE = AlarmItemTypeRepository.nameToIdx['Event'];
  const ANALOG_ALARM_DATA_TYPE = AlarmDataTypeRepository.nameToIdx['analog'];
  const alarmDataType = AlarmItemsRepository.UCX.nameToData[data.alarm_item];
  const alarmType = AlarmTypeRepository.nameToData[data.alarm_type];

  if (!alarmDataType)
    throw ERROR_CODES.UNKNOWN_ALARM_ITEM;
  if (!alarmType)
    throw ERROR_CODES.UNKNOWN_ALARM_TYPE;
  if (!AlarmLevelRepository.levelToData.hasOwnProperty(data.alarm_level))
    throw ERROR_CODES.UNKNOWN_ALARM_LEVEL;
  if ((alarmDataType.type === EVENT_ALARM_ITEM_TYPE || alarmType.ai_type === EVENT_ALARM_ITEM_TYPE) && data.alarm_level !== 9)
    throw ERROR_CODES.MISS_MATCHED_ALARM_LEVEL;

  if (alarmDataType.ad_type !== alarmType.ad_type)
    throw ERROR_CODES.MISS_MATCHED_DATA_TYPE;

  // 만약 경보의 데이터 타입이 analog라면 데이터 범주를 검증
  if (alarmDataType.ad_type === ANALOG_ALARM_DATA_TYPE) {
    const schema = bluesen.UCX.define.ValidateSchema.AI.humanSchema.extract(data.alarm_item);
    try {
      if (data.hihi_value != undefined) Joi.assert(data.hihi_value, schema);
      if (data.high_value != undefined) Joi.assert(data.high_value, schema);
      if (data.low_value != undefined) Joi.assert(data.low_value, schema);
      if (data.lolo_value != undefined) Joi.assert(data.lolo_value, schema);
    }
    catch (error) {
      throw ERROR_CODES.INVALID_BOUNDARY_VALUE;
    }
  }
};

const createSetting = wrapAsyncDBController(async (req, res) => {
  try {
    const { deviceSrn } = req.params;
    const deviceRep = new DeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrnAndUIdx(deviceSrn, req.user.id);

    if (!(device && device.type_name === 'UCX'))
      throw ERROR_CODES.DEVICE_TYPE_MISMATCH;

    _validateSetting(req.body);

    const baseRn = `${deviceSrn}/Alarm/Setting`;
    const rn = `${req.body.alarm_item}:${req.body.alarm_type}`;

    const recive = await onem2m.createContainerAndContent(
      baseRn,
      rn,
      req.body
    );

    if (recive.err) {
      if (recive.err.status === 409) throw ERROR_CODES.DUPLICATE_ALARM;
      throw ERROR_CODES.CREATE_FAIL;
    }

    const cin = recive.cin['m2m:cin'] || {};

    AlarmService.userAlarmGenerate({
      deviceType: device.type_name,
      deviceSrn: device.srn,
      alarmItem: "SETTING",
      extraInfo: {
        user_idx: req.user.id,
        user_name: (await req.user.data).name,
        user_email: (await req.user.data).email,
        target_device_idx: device.idx,
        target_device_address: device.address,
        type_description: '경보설정 추가',
        action: {
          ...req.body,
          description: AlarmItemsRepository.UCX.nameToData[req.body.alarm_item]?.description ?? '알수없음'
        }
      }
    });

    return res.status(201).success(SUCCESS_CODES.CREATE_SETTING, {
      lt: cin.lt,
      rn: cin.rn,
      con: cin.con
    });
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

const updateSetting = wrapAsyncDBController(async (req, res) => {
  try {
    const { deviceSrn, rn } = req.params;
    const deviceRep = new DeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrnAndUIdx(deviceSrn, req.user.id);

    if (!(device && device.type_name === 'UCX'))
      throw ERROR_CODES.DEVICE_TYPE_MISMATCH;

    _validateSetting(req.body);

    const [alarmItem, alarmType] = rn.split(':');

    const baseRn = `${deviceSrn}/Alarm/Setting`;
    const originRecive = await onem2m.core.get(`${baseRn}/${rn}/la`);
    if (originRecive.err) throw ERROR_CODES.UPDATE_FAIL;

    const originCinRecive = originRecive['m2m:cin']
    if (dataUtils.objectEquals(originCinRecive.con, req.body))
      throw ERROR_CODES.NO_CHANGES

    let cinRecive = null;
    if (alarmItem !== req.body.alarm_item || Number(alarmType) !== req.body.alarm_type) {
      const newRn = `${req.body.alarm_item}:${req.body.alarm_type}`;

      const createRecive = await onem2m.createContainerAndContent(
        baseRn,
        newRn,
        req.body
      );

      if (createRecive.err) {
        if (createRecive.err.status === 409) throw ERROR_CODES.DUPLICATE_ALARM;
        throw ERROR_CODES.UPDATE_FAIL;
      }

      const deleteRecive = await onem2m.deleteResource(`${baseRn}/${rn}`);
      if (deleteRecive.err)
        throw ERROR_CODES.UPDATE_FAIL;

      cinRecive = createRecive.cin;
    }
    else {
      cinRecive = await onem2m.core.create(
        4,
        `${deviceSrn}/Alarm/Setting`,
        rn,
        {
          con: req.body
        }
      );
      if (cinRecive.err)
        throw ERROR_CODES.UPDATE_FAIL;

      cinRecive = cinRecive['m2m:cin'] || {};;
    }

    AlarmService.userAlarmGenerate({
      deviceType: device.type_name,
      deviceSrn: device.srn,
      alarmItem: "SETTING",
      extraInfo: {
        user_idx: req.user.id,
        user_name: (await req.user.data).name,
        user_email: (await req.user.data).email,
        target_device_idx: device.idx,
        target_device_address: device.address,
        type_description: '경보설정 수정',
        action: {
          alarm_item: originCinRecive.con.alarm_item,
          description: AlarmItemsRepository.UCX.nameToData[originCinRecive.con.alarm_item]?.description ?? '알수없음',
          changes: dataUtils.trackChanges(
            {
              ...originCinRecive.con,
              description: AlarmItemsRepository.UCX.nameToData[originCinRecive.con.alarm_item]?.description ?? '알수없음'
            },
            {
              ...cinRecive.con,
              description: AlarmItemsRepository.UCX.nameToData[cinRecive.con.alarm_item]?.description ?? '알수없음'
            }
          )
        }
      }
    });

    res.success(SUCCESS_CODES.UPDATE_SETTING, {
      lt: cinRecive.lt,
      rn: cinRecive.rn,
      con: cinRecive.con
    });
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

const deleteSetting = wrapAsyncDBController(async (req, res) => {
  try {
    const { deviceSrn, rn } = req.params;
    const deviceRep = new DeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrnAndUIdx(deviceSrn, req.user.id);

    if (!(device && device.type_name === 'UCX'))
      throw ERROR_CODES.DEVICE_TYPE_MISMATCH;

    const baseRn = `${deviceSrn}/Alarm/Setting/${rn}`;
    const originRecive = await onem2m.core.get(`${baseRn}/la`);
    if (originRecive.err) throw ERROR_CODES.UPDATE_FAIL;

    const recive = await onem2m.deleteResource(`${baseRn}`);
    if (recive.err)
      throw ERROR_CODES.DELETE_FAIL;

    AlarmService.userAlarmGenerate({
      deviceType: device.type_name,
      deviceSrn: device.srn,
      alarmItem: "SETTING",
      extraInfo: {
        user_idx: req.user.id,
        user_name: (await req.user.data).name,
        user_email: (await req.user.data).email,
        target_device_idx: device.idx,
        target_device_address: device.address,
        type_description: '경보설정 삭제',
        action: {
          ...originRecive['m2m:cin'].con,
          description: AlarmItemsRepository.UCX.nameToData[originRecive['m2m:cin'].con.alarm_item]?.description ?? '알수없음'
        }
      }
    });
    res.success(SUCCESS_CODES.DELETE_SETTING, true);
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

const makeRecog = wrapAsyncDBController(async (req, res) => {
  try {
    const { deviceSrn, rn } = req.params;
    const deviceRep = new DeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrnAndUIdx(deviceSrn, req.user.id);

    if (!(device && device.type_name === 'UCX'))
      throw ERROR_CODES.DEVICE_TYPE_MISMATCH;

    const user = await req.user.data;
    if (!user)
      throw ERROR_CODES.USER_NOT_FOUND;

    const baseRn = `${deviceSrn}/Alarm/Monitor/${rn}`;
    const cinRecive = await onem2m.core.get(`${baseRn}/la`);
    if (cinRecive.err) throw ERROR_CODES.RECOG_FAIL;

    let updateRequired = false;
    const cinContent = cinRecive["m2m:cin"]?.con ?? {};
    if (!cinContent.extra_info?.action?.recognition_time) {
      if (cinContent.extra_info && Object.keys(cinContent.extra_info).length) {
        if (!cinContent.extra_info.action) cinContent.extra_info.action = {};

        cinContent.extra_info.recog_user_idx = req.user.id;
        cinContent.extra_info.recog_user_name = user.name;
        cinContent.extra_info.recog_user_email = user.email;
        cinContent.extra_info.action.recog = {
          user_name: user.name,
          recognition_time: new Date().toISOString()
        };
      }
      else {
        cinContent.extra_info = {
          user_idx: req.user.id,
          user_name: user.name,
          user_email: user.email,
          target_device_idx: device.idx,
          target_device_address: device.address,
          type_description: '경보인식',
          action: {
            recognition_time: new Date().toISOString()
          }
        };
      }
      updateRequired = true;
    }

    const alarmhistoryRep = new AlarmHistoryRepository(req.dbConn);
    await alarmhistoryRep.processRecog(
      deviceSrn,
      rn,
      user.email
    );
    const parsedAlarmData = AlarmService.AlarmDataParse(device, new Date(rn), cinContent);
    await alarmhistoryRep.creaetAlarm(parsedAlarmData);

    if (updateRequired) {
      const createConRecive = await onem2m.createContent(`${deviceSrn}/Alarm/Monitor`, rn, cinContent);

      if (createConRecive.err) throw ERROR_CODES.RECOG_FAIL;
    }

    const cntCreateRecive = await onem2m.createContainerAndContentAndSub(
      baseRn,
      'recog',
      bluesen.SUB_NAME,
      bluesen.createNotiUrl(),
      user.email
    );

    if (cntCreateRecive.err && cntCreateRecive.err.status !== 409)
      throw ERROR_CODES.RECOG_FAIL;

    res.success(SUCCESS_CODES.MAKE_RECOG, true);
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

// 테스트 하기 위한 설정을 통해 알림 생성 기능
// 주의: production에서 사용 금지
const makeAlarmBySetting = wrapAsyncDBController(async (req, res) => {
  try {
    const { deviceSrn } = req.params;
    const deviceRep = new DeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrnAndUIdx(deviceSrn, req.user.id);

    if (!(device && device.type_name === 'UCX'))
      throw ERROR_CODES.DEVICE_TYPE_MISMATCH;

    _validateSetting(req.body);

    const user = await req.user.data;
    if (!user)
      throw ERROR_CODES.USER_NOT_FOUND;

    const baseRn = `${deviceSrn}/Alarm/Monitor`;
    const now = new Date();
    const nowISOStirng = now.toISOString();
    const con = {
      alarm_item: req.body.alarm_item,
      alarm_type: req.body.alarm_type,
      alarm_level: req.body.alarm_level,
      alarm_value: Math.floor(Math.random() * 65536),
      alarm_state: 1,
      alarm_occ_time: nowISOStirng.replace(/[-:T.Z]/g, '').slice(0, 14),
      alarm_occ_string: req.body.alarm_occ_string,
    };
    const lbl = [`bluesen:Alarm:UCX:${req.body.alarm_item}:${req.body.alarm_type}:${req.body.alarm_level}:1`];

    const recive = await onem2m.createContainerWithLblAndContent(baseRn, nowISOStirng, lbl, con);
    res.success(SUCCESS_CODES.MAKE_ALARM_ALERT, recive.err ? false : true);
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

module.exports = {
  createSetting,
  updateSetting,
  deleteSetting,
  makeRecog,
  makeAlarmBySetting,
};