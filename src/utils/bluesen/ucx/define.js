const Joi = require('joi');

const AI_FIELDS = {
  stringLength: 60,
  fields: [
    { name: 'ph_val', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'cl_val', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'tu_val', type: 'UINT32', bytes: 4, scale: 1000 },
    { name: 'ec_val', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'watertemp_val', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'color_val', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'ph2_val', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'cl2_val', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'tu2_val', type: 'UINT32', bytes: 4, scale: 1000 },
    { name: 'ec2_val', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'watertemp2_val', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'color2_val', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'sample_water_stts', type: 'UINT16', bytes: 2, scale: 1 },
  ],
};

const DO_FIELDS = [
  'tu_cleaning_open_ctrl',
  'tu_cleaning_close_ctrl',
  'cl_cleaning_open_ctrl',
  'cl_cleaning_close_ctrl',
];

const DO_FIELDS_DESCRIPTIONS = {
  'tu_cleaning_open_ctrl': "수질계측기 탁도 세정 밸브 OPEN",
  'tu_cleaning_close_ctrl': "수질계측기 탁도 세정 밸브 CLOSE",
  'cl_cleaning_open_ctrl': "수질계측기 잔류염소 세정 밸브 OPEN",
  'cl_cleaning_close_ctrl': "수질계측기 잔류염소 세정 밸브 CLOSE",
};

const AO_FIELDS = {
  stringLength: 36,
  fields: [
    { name: 'tu_cleaning_interval', type: 'UINT8', bytes: 1, scale: 1 },
    { name: 'tu_cleaning_period', type: 'UINT8', bytes: 1, scale: 1 },
    { name: 'tu_cleaning_delay', type: 'UINT8', bytes: 1, scale: 1 },
    { name: 'tu_cleaning_high', type: 'UINT32', bytes: 4, scale: 1000 },
    { name: 'tu_cleaning_low', type: 'UINT32', bytes: 4, scale: 1000 },
    { name: 'cl_cleaning_interval', type: 'UINT8', bytes: 1, scale: 1 },
    { name: 'cl_cleaning_period', type: 'UINT8', bytes: 1, scale: 1 },
    { name: 'cl_cleaning_delay', type: 'UINT8', bytes: 1, scale: 1 },
    { name: 'cl_cleaning_high', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'cl_cleaning_low', type: 'UINT16', bytes: 2, scale: 1000 },
  ]
};

const AO_FIELDS_DESCRIPTIONS = {
  'tu_cleaning_interval': "탁도 자동세정 주기",
  'tu_cleaning_period': "탁도 자동세정 시간",
  'tu_cleaning_delay': "탁도 자동세정 지연",
  'tu_cleaning_high': "탁도 자동세정 상한값",
  'tu_cleaning_low': "탁도 자동세정 하한값",
  'cl_cleaning_interval': "염소 자동세정 주기",
  'cl_cleaning_period': "염소 자동세정 시간",
  'cl_cleaning_delay': "염소 자동세정 지연",
  'cl_cleaning_high': "염소 자동세정 상한값",
  'cl_cleaning_low': "염소 자동세정 하한값",
};

// 아래는 기존 코드 바꿔야함

/**
 * @typedef {"DI/Ads"|"DI/Valve"|"DI/I5"|"AI/Ads"|"AI/Valve"|"AI/I5"|"Alarm/Monitor"|"Info/Request"} RequiredSubscriptionType
 */

const REQUIRED_SUBSCRIPTION_LIST = [
  "AI", "DO", "AO", "Alarm/Monitor", "Info/Request"
];

const REQUIRED_SUBSCRIPTION_LIST_WITHOUT_AO = [
  "AI", "DO", "Alarm/Monitor", "Info/Request"
];

const ValidateSchema = {
  "AI": {
    isDigital: false,
    rawSchema: AI_FIELDS,
    humanSchema: Joi.object({
      ph_val: Joi.number().min(0).max(14),
      cl_val: Joi.number().min(0).max(10),
      tu_val: Joi.number().min(0).max(200),
      ec_val: Joi.number().min(0).max(500),
      watertemp_val: Joi.number().min(0).max(100),
      color_val: Joi.number().min(0).max(65535),
      ph2_val: Joi.number().min(0).max(14),
      cl2_val: Joi.number().min(0).max(10),
      tu2_val: Joi.number().min(0).max(200),
      ec2_val: Joi.number().min(0).max(500),
      watertemp2_val: Joi.number().min(0).max(100),
      color2_val: Joi.number().min(0).max(65535),
      sample_water_stts: Joi.number().min(0).max(1),
    }).required()
  },
  "DO": {
    isDigital: true,
    rawSchema: DO_FIELDS,
    humanSchema: Joi.object({
      tu_cleaning_open_ctrl: Joi.boolean(),
      tu_cleaning_close_ctrl: Joi.boolean(),
      cl_cleaning_open_ctrl: Joi.boolean(),
      cl_cleaning_close_ctrl: Joi.boolean(),
    }).required()
  },
  "AO": {
    isDigital: false,
    rawSchema: AO_FIELDS,
    humanSchema: Joi.object({
      tu_cleaning_interval: Joi.number().integer().min(0).max(65535),
      tu_cleaning_period: Joi.number().integer().min(0).max(65535),
      tu_cleaning_delay: Joi.number().integer().min(0).max(65535),
      tu_cleaning_high: Joi.number().min(0).max(200),
      tu_cleaning_low: Joi.number().min(0).max(200),
      cl_cleaning_interval: Joi.number().integer().min(0).max(65535),
      cl_cleaning_period: Joi.number().integer().min(0).max(65535),
      cl_cleaning_delay: Joi.number().integer().min(0).max(65535),
      cl_cleaning_high: Joi.number().min(0).max(10),
      cl_cleaning_low: Joi.number().min(0).max(10),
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
  REQUIRED_SUBSCRIPTION_LIST_WITHOUT_AO,
  /**
   * @type {RequiredSubscriptionType}
   */
  RequiredSubscriptionType: null,
  ValidateSchema,
  AO_FIELDS_DESCRIPTIONS,
  DO_FIELDS_DESCRIPTIONS,
  enrichDeviceOutputs,
};