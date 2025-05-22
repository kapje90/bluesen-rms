const Joi = require('joi');

const DI_FILEDS = [
  'sensor1_cleaning_stts',
  'sensor2_cleaning_stts',
];

const AI_FIELDS = {
  stringLength: 48,
  fields: [
    { name: 'ph_val', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'cl_val', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'tu_val', type: 'UINT32', bytes: 4, scale: 1000 },
    { name: 'ec_val', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'watertemp_val', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'ph2_val', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'cl2_val', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'tu2_val', type: 'UINT32', bytes: 4, scale: 1000 },
    { name: 'ec2_val', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'watertemp2_val', type: 'UINT16', bytes: 2, scale: 100 },
  ],
};

const DO_FIELDS = [
  'sensor1_cleaning_open_ctrl',
  'sensor1_cleaning_close_ctrl',
  'sensor2_cleaning_open_ctrl',
  'sensor2_cleaning_close_ctrl',
];

const DO_FIELDS_DESCRIPTIONS = {
  'sensor1_cleaning_open_ctrl': "센서1 세정 밸브 OPEN",
  'sensor1_cleaning_close_ctrl': "센서1 세정 밸브 CLOSE",
  'sensor2_cleaning_open_ctrl': "센서2 세정 밸브 OPEN",
  'sensor2_cleaning_close_ctrl': "센서2 세정 밸브 CLOSE",
};

const AO_FIELDS = {
  stringLength: 36,
  fields: [
    { name: 'sensor1_cleaning_interval', type: 'UINT8', bytes: 1, scale: 1 },
    { name: 'sensor1_cleaning_period', type: 'UINT8', bytes: 1, scale: 1 },
    { name: 'sensor1_cleaning_delay', type: 'UINT8', bytes: 1, scale: 1 },
    { name: 'sensor1_cleaning_high', type: 'UINT32', bytes: 4, scale: 1000 },
    { name: 'sensor1_cleaning_low', type: 'UINT32', bytes: 4, scale: 1000 },
    { name: 'sensor2_cleaning_interval', type: 'UINT8', bytes: 1, scale: 1 },
    { name: 'sensor2_cleaning_period', type: 'UINT8', bytes: 1, scale: 1 },
    { name: 'sensor2_cleaning_delay', type: 'UINT8', bytes: 1, scale: 1 },
    { name: 'sensor2_cleaning_high', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'sensor2_cleaning_low', type: 'UINT16', bytes: 2, scale: 1000 },
  ]
};

const AO_FIELDS_DESCRIPTIONS = {
  'sensor1_cleaning_interval': "센서1 자동세정 주기",
  'sensor1_cleaning_period': "센서1 자동세정 시간",
  'sensor1_cleaning_delay': "센서1 자동세정 지연",
  'sensor1_cleaning_high': "센서1 자동세정 상한값",
  'sensor1_cleaning_low': "센서1 자동세정 하한값",
  'sensor2_cleaning_interval': "센서2 자동세정 주기",
  'sensor2_cleaning_period': "센서2 자동세정 시간",
  'sensor2_cleaning_delay': "센서2 자동세정 지연",
  'sensor2_cleaning_high': "센서2 자동세정 상한값",
  'sensor2_cleaning_low': "센서2 자동세정 하한값",
};

// 아래는 기존 코드 바꿔야함

/**
 * @typedef {"DI/Ads"|"DI/Valve"|"DI/I5"|"AI/Ads"|"AI/Valve"|"AI/I5"|"Alarm/Monitor"|"Info/Request"} RequiredSubscriptionType
 */

const REQUIRED_SUBSCRIPTION_LIST = [
  "DI", "AI", "DO", "AO", "Alarm/Monitor", "Info/Request"
];

const ValidateSchema = {
  "DI": {
    isDigital: true,
    rawSchema: DI_FILEDS,
    humanSchema: Joi.object({
      sensor1_cleaning_stts: Joi.boolean(),
      sensor2_cleaning_stts: Joi.boolean(),
    }).required()
  },
  "AI": {
    isDigital: false,
    rawSchema: AI_FIELDS,
    humanSchema: Joi.object({
      ph_val: Joi.number().min(0).max(14),
      cl_val: Joi.number().min(0).max(10),
      tu_val: Joi.number().min(0).max(200),
      ec_val: Joi.number().min(0).max(500),
      watertemp_val: Joi.number().min(0).max(100),
      ph2_val: Joi.number().min(0).max(14),
      cl2_val: Joi.number().min(0).max(10),
      tu2_val: Joi.number().min(0).max(200),
      ec2_val: Joi.number().min(0).max(500),
      watertemp2_val: Joi.number().min(0).max(100),
    }).required()
  },
  "DO": {
    isDigital: true,
    rawSchema: DO_FIELDS,
    humanSchema: Joi.object({
      sensor1_cleaning_open_ctrl: Joi.boolean(),
      sensor1_cleaning_close_ctrl: Joi.boolean(),
      sensor2_cleaning_open_ctrl: Joi.boolean(),
      sensor2_cleaning_close_ctrl: Joi.boolean(),
    }).required()
  },
  "AO": {
    isDigital: false,
    rawSchema: AO_FIELDS,
    humanSchema: Joi.object({
      sensor1_cleaning_interval: Joi.number().integer().min(0).max(65535),
      sensor1_cleaning_period: Joi.number().integer().min(0).max(65535),
      sensor1_cleaning_delay: Joi.number().integer().min(0).max(65535),
      sensor1_cleaning_high: Joi.number().min(0).max(200),
      sensor1_cleaning_low: Joi.number().min(0).max(200),
      sensor2_cleaning_interval: Joi.number().integer().min(0).max(65535),
      sensor2_cleaning_period: Joi.number().integer().min(0).max(65535),
      sensor2_cleaning_delay: Joi.number().integer().min(0).max(65535),
      sensor2_cleaning_high: Joi.number().min(0).max(10),
      sensor2_cleaning_low: Joi.number().min(0).max(10),
    }).required()
  },
  "Alarm/Monitor": Joi.object({
    alarm_item: Joi.string(),
    alarm_type: Joi.number().integer().min(0).max(255),
    alarm_level: Joi.number().integer().min(0).max(255),
    alarm_value: Joi.number(),
    alarm_state: Joi.number().integer().min(0).max(255),
    alarm_occ_time: Joi.string(),
    alarm_occ_string: Joi.string(),
    alarm_free_time: Joi.string(),
    alarm_free_string: Joi.string(),
    alarm_duration_time: Joi.string()
  }).required(),
  "Alarm/Setting": Joi.object({
    alarm_item: Joi.string(),
    alarm_enable: Joi.boolean(),
    alarm_type: Joi.number().integer().min(0).max(8),
    alarm_level: Joi.number().integer().min(0).max(9),
    alarm_delay: Joi.number().integer().min(0).max(65535),
    alarm_occ_string: Joi.string()/*.allow('')*/,
    alarm_free_string: Joi.string()/*.allow('')*/,
    hihi_value: Joi.number(),
    high_value: Joi.number(),
    low_value: Joi.number(),
    lolo_value: Joi.number(),
  }).required(),
};

const enrichDeviceOutputs = (obj) => {
  const result = {};
  Object.keys(obj).forEach(key => {
    if (DO_FIELDS_DESCRIPTIONS[key]) {
      result[key] = {
        value: obj[key],
        description: DO_FIELDS_DESCRIPTIONS[key],
      };
    }
    else if (AO_FIELDS_DESCRIPTIONS[key]) {
      result[key] = {
        value: obj[key],
        description: AO_FIELDS_DESCRIPTIONS[key],
      };
    }
    else {
      result[key] = '알수없는 요청';
    }
  });

  return result;
};

module.exports = {
  REQUIRED_SUBSCRIPTION_LIST,
  /**
   * @type {RequiredSubscriptionType}
   */
  RequiredSubscriptionType: null,
  ValidateSchema,
  AO_FIELDS_DESCRIPTIONS,
  DO_FIELDS_DESCRIPTIONS,
  enrichDeviceOutputs,
};