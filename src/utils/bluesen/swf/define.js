const Joi = require('joi');

const DI_FILEDS = [
  'booth_human_detect_stts',
  'booth_door_auto_stts',
  'booth_door_manual_stts',
  'booth_door_lock_stts',
  'i5_tu_cleaning_stts',
  'i5_cl_cleaning_stts',
  'i5_sample_water_stts',
  'cl_select_stts',
  'tu_select_stts',
  'ph_select_stts',
  'ec_select_stts',
];

const AI_FIELDS = {
  stringLength: 56,
  fields: [
    { name: 'i5_ph_val', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'i5_cl_val', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'i5_tu_val', type: 'UINT32', bytes: 4, scale: 1000 },
    { name: 'i5_ec_val', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'i5_watertemp_val', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'driking_water_quality_result', type: 'UINT8', bytes: 1, scale: 1 },
    { name: 'disinfection_ct', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'virus_inactivation_rate', type: 'UINT8', bytes: 1, scale: 10 },
    { name: 'food_poison_index', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'food_poison_level', type: 'UINT8', bytes: 1, scale: 1 },
    { name: 'daily_cold_water_amount', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'total_cold_water_amount', type: 'UINT32', bytes: 4, scale: 10 },
    { name: 'daily_hot_water_amount', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'total_hot_water_amount', type: 'UINT32', bytes: 4, scale: 10 },
    { name: 'daily_saved_carbon_amount', type: 'UINT16', bytes: 2, scale: 10 },
    { name: 'total_saved_carbon_amount', type: 'UINT32', bytes: 4, scale: 10 },
    { name: 'daily_user_count', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'total_user_count', type: 'UINT32', bytes: 4, scale: 1 },
  ],
};

const DO_FIELDS = [
  'booth_door_auto_ctrl',
  'booth_door_manual_ctrl',
  'booth_door_lock_ctrl',
  'booth_door_unlock_ctrl',
  'cl_select_enable_ctrl',
  'tu_select_enable_ctrl',
  'ph_select_enable_ctrl',
  'ec_select_enable_ctrl',
  'i5_tu_cleaning_open_ctrl',
  'i5_tu_cleaning_close_ctrl',
  'i5_cl_cleaning_open_ctrl',
  'i5_cl_cleaning_close_ctrl',
];

const DO_FIELDS_DESCRIPTIONS = {
  'booth_door_auto_ctrl': '부스문열림 자동 제어',
  'booth_door_manual_ctrl': '부스문열림 수동 제어',
  'booth_door_lock_ctrl': '부스문열림 잠금 제어',
  'booth_door_unlock_ctrl': '부스문열림 잠금 해제 ',
  'cl_select_enable_ctrl': '잔류염소 선택 제어',
  'tu_select_enable_ctrl': '탁도 선택 제어',
  'ph_select_enable_ctrl': 'PH 선택 제어',
  'ec_select_enable_ctrl': '전기전도도 선택 제어',
  'i5_tu_cleaning_open_ctrl': '수질계측기 탁도 세정 밸브 OPEN',
  'i5_tu_cleaning_close_ctrl': '수질계측기 탁도 세정 밸브 CLOSE',
  'i5_cl_cleaning_open_ctrl': '수질계측기 잔류염소 세정 밸브 OPEN',
  'i5_cl_cleaning_close_ctrl': '수질계측기 잔류염소 세정 밸브 CLOSE',
};

const AO_FIELDS = {
  stringLength: 52,
  fields: [
    { name: 'cl_cleaning_auto_set', type: 'UINT8', bytes: 1, scale: 1 },
    { name: 'cl_cleaning_interval', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'cl_cleaning_period', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'cl_cleaning_dealy', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'cl_cleaning_high', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'cl_cleaning_low', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'tu_cleaning_auto_set', type: 'UINT8', bytes: 1, scale: 1 },
    { name: 'tu_cleaning_interval', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'tu_cleaning_period', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'tu_cleaning_dealy', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'tu_cleaning_high', type: 'UINT32', bytes: 4, scale: 1000 },
    { name: 'tu_cleaning_low', type: 'UINT32', bytes: 4, scale: 1000 },
  ],
};

const AO_FIELDS_DESCRIPTIONS = {
  'cl_cleaning_auto_set': '잔류염소 자동세정 설정',
  'cl_cleaning_interval': '잔류염소 자동세정 주기',
  'cl_cleaning_period': '잔류염소 자동세정 시간',
  'cl_cleaning_dealy': '잔류염소 자동세정 지연',
  'cl_cleaning_high': '잔류염소 자동세정 상한값',
  'cl_cleaning_low': '잔류염소 자동세정 하한값',
  'tu_cleaning_auto_set': '탁도 자동세정 설정',
  'tu_cleaning_interval': '탁도 자동세정 주기',
  'tu_cleaning_period': '탁도 자동세정 시간',
  'tu_cleaning_dealy': '탁도 자동세정 지연',
  'tu_cleaning_high': '탁도 자동세정 상한값',
  'tu_cleaning_low': '탁도 자동세정 하한값',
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
      booth_human_detect_stts: Joi.boolean(),
      booth_door_auto_stts: Joi.boolean(),
      booth_door_manual_stts: Joi.boolean(),
      booth_door_lock_stts: Joi.boolean(),
      i5_tu_cleaning_stts: Joi.boolean(),
      i5_cl_cleaning_stts: Joi.boolean(),
      i5_sample_water_stts: Joi.boolean(),
      cl_select_stts: Joi.boolean(),
      tu_select_stts: Joi.boolean(),
      ph_select_stts: Joi.boolean(),
      ec_select_stts: Joi.boolean(),
    }).required()
  },
  "AI": {
    isDigital: false,
    rawSchema: AI_FIELDS,
    humanSchema: Joi.object({
      i5_ph_val: Joi.number().min(0).max(14),
      i5_cl_val: Joi.number().min(0).max(10),
      i5_tu_val: Joi.number().min(0).max(200),
      i5_ec_val: Joi.number().min(0).max(655.35),
      i5_watertemp_val: Joi.number().min(0).max(100),
      driking_water_quality_result: Joi.number().min(0).max(255),
      disinfection_ct: Joi.number().min(0).max(65535),
      virus_inactivation_rate: Joi.number().min(0).max(255),
      food_poison_index: Joi.number().min(0).max(100),
      food_poison_level: Joi.number().min(0).max(255),
      daily_cold_water_amount: Joi.number().min(0).max(65.535),
      total_cold_water_amount: Joi.number().min(0).max(429496729.5),
      daily_hot_water_amount: Joi.number().min(0).max(65.535),
      total_hot_water_amount: Joi.number().min(0).max(429496729.5),
      daily_saved_carbon_amount: Joi.number().min(0).max(6553.5),
      total_saved_carbon_amount: Joi.number().min(0).max(429496729.5),
      daily_user_count: Joi.number().min(0).max(65535),
      total_user_count: Joi.number().min(0).max(4294967295),
    }).required()
  },
  "DO": {
    isDigital: true,
    rawSchema: DO_FIELDS,
    humanSchema: Joi.object({
      booth_door_auto_ctrl: Joi.boolean(),
      booth_door_manual_ctrl: Joi.boolean(),
      booth_door_lock_ctrl: Joi.boolean(),
      booth_door_unlock_ctrl: Joi.boolean(),
      cl_select_enable_ctrl: Joi.boolean(),
      tu_select_enable_ctrl: Joi.boolean(),
      ph_select_enable_ctrl: Joi.boolean(),
      ec_select_enable_ctrl: Joi.boolean(),
      i5_tu_cleaning_open_ctrl: Joi.boolean(),
      i5_tu_cleaning_close_ctrl: Joi.boolean(),
      i5_cl_cleaning_open_ctrl: Joi.boolean(),
      i5_cl_cleaning_close_ctrl: Joi.boolean(),
    }).required()
  },
  "AO": {
    isDigital: false,
    rawSchema: AO_FIELDS,
    humanSchema: Joi.object({
      cl_cleaning_auto_set: Joi.number().min(0).max(255),
      cl_cleaning_interval: Joi.number().min(0).max(65535),
      cl_cleaning_period: Joi.number().min(0).max(65535),
      cl_cleaning_dealy: Joi.number().min(0).max(65535),
      cl_cleaning_high: Joi.number().min(0).max(65.535),
      cl_cleaning_low: Joi.number().min(0).max(65.535),
      tu_cleaning_auto_set: Joi.number().min(0).max(255),
      tu_cleaning_interval: Joi.number().min(0).max(65535),
      tu_cleaning_period: Joi.number().min(0).max(65535),
      tu_cleaning_dealy: Joi.number().min(0).max(65535),
      tu_cleaning_high: Joi.number().min(0).max(4294967.295),
      tu_cleaning_low: Joi.number().min(0).max(4294967.295),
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
    else if (key == 'operation_start_time') {
      result[key] = {
        value: `${obj[key].slice(0, 2)}:${2, 4}`,
        description: '음수기 운영 시작시간',
      };
    }
    else if (key === 'operation_end_time') {
      result[key] = {
        value: `${obj[key].slice(0, 2)}:${2, 4}`,
        description: '음수기 운영 종료시간',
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