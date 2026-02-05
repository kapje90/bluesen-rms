const Joi = require('joi');

const DI_FILEDS = [
  'evalve_fclose_stts',
  'evalve_fopen_stts',
  'evalve_stop_stts',
  'evalve_closing_stts',
  'evalve_opening_stts',
  'evalve_auto_stts',
  'evalve_manual_stts',
  'evalve_auto_quality_mode',
  'sensor1_cleaning_stts',
  'sensor2_cleaning_stts',
  'sample_water_stts',
];

const AI_FIELDS = {
  stringLength: 56,
  fields: [
    { name: 'ph_val', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'cl_val', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'tu_val', type: 'UINT32', bytes: 4, scale: 1000 },
    { name: 'ec_val', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'watertemp_val', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'color_val', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'ph2_val', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'cl2_val', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'tu2_val', type: 'UINT32', bytes: 4, scale: 1000 },
    { name: 'ec2_val', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'watertemp2_val', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'color2_val', type: 'UINT16', bytes: 2, scale: 1000 },
  ],
};

const DO_FIELDS = [
  'evalve_auto_ctrl',
  'evalve_manual_ctrl',
  'evalve_open_ctrl',
  'evalve_stop_ctrl',
  'evalve_close_ctrl',
  'evalve_auto_quality_ctrl',
  'evalve_auto_time_ctrl',
  'sensor1_cleaning_open_ctrl',
  'sensor1_cleaning_close_ctrl',
  'sensor2_cleaning_open_ctrl',
  'sensor2_cleaning_close_ctrl',
];

const DO_FIELDS_DESCRIPTIONS = {
  'evalve_auto_ctrl': '전동밸브 자동 제어',
  'evalve_manual_ctrl': '전동밸브 수동 제어',
  'evalve_open_ctrl': '전동밸브 열림 제어',
  'evalve_stop_ctrl': '전동밸브 정지 제어',
  'evalve_close_ctrl': '전동밸브 닫힘 제어',
  'evalve_auto_quality_ctrl': '전동밸브 자동 수질제어',
  'evalve_auto_time_ctrl': '전동밸브 자동 시간제어',
  'sensor1_cleaning_open_ctrl': "센서1 세정 밸브 OPEN",
  'sensor1_cleaning_close_ctrl': "센서1 세정 밸브 CLOSE",
  'sensor2_cleaning_open_ctrl': "센서2 세정 밸브 OPEN",
  'sensor2_cleaning_close_ctrl': "센서2 세정 밸브 CLOSE",
};

const AO_FIELDS = {
  stringLength: 60,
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
    { name: 'tu_th_set', type: 'UINT32', bytes: 4, scale: 1 },
    { name: 'time_driving_open_hh_set', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'time_driving_open_mm_set', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'time_driving_close_hh_set', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'time_driving_close_mm_set', type: 'UINT16', bytes: 2, scale: 1 },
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
  'tu_th_set': "탁도 기준값 설정",
  'time_driving_open_hh_set': "시간운전 열림시간 HH 설정",
  'time_driving_open_mm_set': "시간운전 열림시간 MM 설정",
  'time_driving_close_hh_set': "시간운전 닫힘시간 HH 설정",
  'time_driving_close_mm_set': "시간운전 닫힘시간 MM 설정",
};

// 아래는 기존 코드 바꿔야함

/**
 * @typedef {"DI/Ads"|"DI/Valve"|"DI/I5"|"AI/Ads"|"AI/Valve"|"AI/I5"|"Alarm/Monitor"|"Info"|"Info/Request"} RequiredSubscriptionType
 */

const REQUIRED_SUBSCRIPTION_LIST = [
  "DI", "AI", "DO", "AO", "Alarm/Monitor", "Info", "Info/Request"
];

const ValidateSchema = {
  "DI": {
    isDigital: true,
    rawSchema: DI_FILEDS,
    humanSchema: Joi.object({
      evalve_fclose_stts: Joi.boolean(),
      evalve_fopen_stts: Joi.boolean(),
      evalve_stop_stts: Joi.boolean(),
      evalve_closing_stts: Joi.boolean(),
      evalve_opening_stts: Joi.boolean(),
      evalve_auto_stts: Joi.boolean(),
      evalve_manual_stts: Joi.boolean(),
      evalve_auto_quality_mode: Joi.boolean(),
      sensor1_cleaning_stts: Joi.boolean(),
      sensor2_cleaning_stts: Joi.boolean(),
      sample_water_stts: Joi.boolean(),
    }).required()
  },
  "AI": {
    isDigital: false,
    rawSchema: AI_FIELDS,
    humanSchema: Joi.object({
      ph_val: Joi.number().min(0).max(14),
      cl_val: Joi.number().min(0).max(10),
      tu_val: Joi.number().min(0).max(200),
      ec_val: Joi.number().min(0).max(655),
      watertemp_val: Joi.number().min(0).max(100),
      color_val: Joi.number().min(0).max(40),
      ph2_val: Joi.number().min(0).max(14),
      cl2_val: Joi.number().min(0).max(10),
      tu2_val: Joi.number().min(0).max(200),
      ec2_val: Joi.number().min(0).max(500),
      watertemp2_val: Joi.number().min(0).max(100),
      color2_val: Joi.number().min(0).max(40),
    }).required()
  },
  "DO": {
    isDigital: true,
    rawSchema: DO_FIELDS,
    humanSchema: Joi.object({
      evalve_auto_ctrl: Joi.boolean(),
      evalve_manual_ctrl: Joi.boolean(),
      evalve_open_ctrl: Joi.boolean(),
      evalve_stop_ctrl: Joi.boolean(),
      evalve_close_ctrl: Joi.boolean(),
      evalve_auto_quality_ctrl: Joi.boolean(),
      evalve_auto_time_ctrl: Joi.boolean(),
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
      sensor1_cleaning_low: Joi.number().min(0).max(10000),
      sensor2_cleaning_interval: Joi.number().integer().min(0).max(65535),
      sensor2_cleaning_period: Joi.number().integer().min(0).max(65535),
      sensor2_cleaning_delay: Joi.number().integer().min(0).max(65535),
      sensor2_cleaning_high: Joi.number().min(0).max(10),
      sensor2_cleaning_low: Joi.number().min(0).max(10),
      tu_th_set: Joi.number().integer().min(0).max(200),
      time_driving_open_hh_set: Joi.number().integer().min(0).max(23),
      time_driving_open_mm_set: Joi.number().integer().min(0).max(59),
      time_driving_close_hh_set: Joi.number().integer().min(0).max(23),
      time_driving_close_mm_set: Joi.number().integer().min(0).max(59),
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