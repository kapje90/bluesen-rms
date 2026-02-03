const Joi = require('joi');

const DI_FILEDS = [
  'booth_human_detect_stts',
  'booth_door_auto_stts',
  'booth_door_manual_stts',
  'booth_door_lock_stts',
  'drain_tank_level_stts',
  'i5_tu_cleaning_stts',
  'i5_cl_cleaning_stts',
  'i5_sample_water_stts',
  // 사양서에 없는 필드 제거: cl_select_stts, tu_select_stts, ph_select_stts, ec_select_stts
];

const AI_FIELDS = {
  stringLength: 86, // 실제 수신 데이터 길이: 18개 필드 = 43 bytes = 86 hex characters
  // 참고: 실제 장치 데이터에는 유량 필드(flowmeter_inst_val, flowmeter_accum_val)가 포함되지 않음
  fields: [
    { name: 'i5_ph_val', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'i5_cl_val', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'i5_tu_val', type: 'UINT32', bytes: 4, scale: 1000 },
    { name: 'i5_ec_val', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'i5_water_temp_val', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'driking_water_quality_result', type: 'UINT8', bytes: 1, scale: 1 },
    { name: 'disinfection_ct', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'virus_inactivation_rate', type: 'UINT8', bytes: 1, scale: 10 },
    { name: 'food_poison_index', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'food_poison_level', type: 'UINT8', bytes: 1, scale: 1 },
    { name: 'daily_cold_water_amount', type: 'UINT16', bytes: 2, scale: 10 },
    { name: 'total_cold_water_amount', type: 'UINT32', bytes: 4, scale: 10 },
    { name: 'daily_hot_water_amount', type: 'UINT16', bytes: 2, scale: 10 },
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
  // 사양서에 없는 필드 제거: cl_select_enable_ctrl, tu_select_enable_ctrl, ph_select_enable_ctrl, ec_select_enable_ctrl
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
  // 사양서에 없는 필드 제거: cl_select_enable_ctrl, tu_select_enable_ctrl, ph_select_enable_ctrl, ec_select_enable_ctrl
  'i5_tu_cleaning_open_ctrl': '수질계측기 탁도 세정 밸브 OPEN',
  'i5_tu_cleaning_close_ctrl': '수질계측기 탁도 세정 밸브 CLOSE',
  'i5_cl_cleaning_open_ctrl': '수질계측기 잔류염소 세정 밸브 OPEN',
  'i5_cl_cleaning_close_ctrl': '수질계측기 잔류염소 세정 밸브 CLOSE',
};

const AO_FIELDS = {
  stringLength: 96,
  fields: [
    { name: 'cl_cleaning_auto_set', type: 'UINT8', bytes: 1, scale: 1 },
    { name: 'cl_cleaning_interval', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'cl_cleaning_period', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'cl_cleaning_delay', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'cl_cleaning_high', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'cl_cleaning_low', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'tu_cleaning_auto_set', type: 'UINT8', bytes: 1, scale: 1 },
    { name: 'tu_cleaning_interval', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'tu_cleaning_period', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'tu_cleaning_delay', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'tu_cleaning_high', type: 'UINT32', bytes: 4, scale: 1000 },
    { name: 'tu_cleaning_low', type: 'UINT32', bytes: 4, scale: 1000 },
    { name: 'ph_cleaning_auto_set', type: 'UINT8', bytes: 1, scale: 1 },
    { name: 'ph_cleaning_interval', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'ph_cleaning_period', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'ph_cleaning_delay', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'ph_cleaning_high', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'ph_cleaning_low', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'ec_cleaning_auto_set', type: 'UINT8', bytes: 1, scale: 1 },
    { name: 'ec_cleaning_interval', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'ec_cleaning_period', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'ec_cleaning_delay', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'ec_cleaning_high', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'ec_cleaning_low', type: 'UINT16', bytes: 2, scale: 100 },
  ],
};

const AO_FIELDS_DESCRIPTIONS = {
  'cl_cleaning_auto_set': '잔류염소 자동세정 설정',
  'cl_cleaning_interval': '잔류염소 자동세정 주기',
  'cl_cleaning_period': '잔류염소 자동세정 시간',
  'cl_cleaning_delay': '잔류염소 자동세정 지연',
  'cl_cleaning_high': '잔류염소 자동세정 상한값',
  'cl_cleaning_low': '잔류염소 자동세정 하한값',
  'tu_cleaning_auto_set': '탁도 자동세정 설정',
  'tu_cleaning_interval': '탁도 자동세정 주기',
  'tu_cleaning_period': '탁도 자동세정 시간',
  'tu_cleaning_delay': '탁도 자동세정 지연',
  'tu_cleaning_high': '탁도 자동세정 상한값',
  'tu_cleaning_low': '탁도 자동세정 하한값',
  'ph_cleaning_auto_set': '수소이온 자동세정 설정',
  'ph_cleaning_interval': '수소이온 자동세정 주기',
  'ph_cleaning_period': '수소이온 자동세정 시간',
  'ph_cleaning_delay': '수소이온 자동세정 지연',
  'ph_cleaning_high': '수소이온 자동세정 상한값',
  'ph_cleaning_low': '수소이온 자동세정 하한값',
  'ec_cleaning_auto_set': '전기전도도 자동세정 설정',
  'ec_cleaning_interval': '전기전도도 자동세정 주기',
  'ec_cleaning_period': '전기전도도 자동세정 시간',
  'ec_cleaning_delay': '전기전도도 자동세정 지연',
  'ec_cleaning_high': '전기전도도 자동세정 상한값',
  'ec_cleaning_low': '전기전도도 자동세정 하한값',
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
      drain_tank_level_stts: Joi.boolean(),
      i5_tu_cleaning_stts: Joi.boolean(),
      i5_cl_cleaning_stts: Joi.boolean(),
      i5_sample_water_stts: Joi.boolean(),
      // 사양서에 없는 필드 제거: cl_select_stts, tu_select_stts, ph_select_stts, ec_select_stts
    }).required()
  },
  "AI": {
    isDigital: false,
    rawSchema: AI_FIELDS,
    humanSchema: Joi.object({
      i5_ph_val: Joi.number().min(0).max(65.535).allow(null),
      i5_cl_val: Joi.number().min(0).max(65.535).allow(null),
      i5_tu_val: Joi.number().min(0).max(655.35).allow(null),
      i5_ec_val: Joi.number().min(0).max(6553.5).allow(null),
      i5_water_temp_val: Joi.number().min(0).max(100).allow(null),
      driking_water_quality_result: Joi.number().min(1).max(3).allow(null),
      disinfection_ct: Joi.number().min(0).max(65535).allow(null),
      virus_inactivation_rate: Joi.number().min(0).max(255).allow(null),
      food_poison_index: Joi.number().min(0).max(100).allow(null),
      food_poison_level: Joi.number().min(0).max(3).allow(null),
      daily_cold_water_amount: Joi.number().min(0).max(65.535).allow(null),
      total_cold_water_amount: Joi.number().min(0).max(429496729.5).allow(null),
      daily_hot_water_amount: Joi.number().min(0).max(65.535).allow(null),
      total_hot_water_amount: Joi.number().min(0).max(429496729.5).allow(null),
      daily_saved_carbon_amount: Joi.number().min(0).max(6553.5).allow(null),
      total_saved_carbon_amount: Joi.number().min(0).max(429496729.5).allow(null),
      daily_user_count: Joi.number().min(0).max(65535).allow(null),
      total_user_count: Joi.number().min(0).max(4294967295).allow(null),

      // Missing fields found in logs
      ph_1hour_avr_val: Joi.number().min(0).max(65.535).allow(null),
      ph_1hour_avr_hi_val: Joi.number().min(0).max(65.535).allow(null),
      ph_1hour_avr_lo_val: Joi.number().min(0).max(65.535).allow(null),
      cl_1hour_avr_val: Joi.number().min(0).max(65.535).allow(null),
      cl_1hour_avr_th_val: Joi.number().min(0).max(65.535).allow(null),
      tu_1hour_avr_val: Joi.number().min(0).max(655.35).allow(null),
      tu_1hour_avr_th_val: Joi.number().min(0).max(655.35).allow(null),
      ec_1hour_avr_val: Joi.number().min(0).max(6553.5).allow(null),
      ec_1hour_avr_hi_val: Joi.number().min(0).max(6553.5).allow(null),
      ec_1hour_avr_lo_val: Joi.number().min(0).max(6553.5).allow(null),
      drain_tank_level_stts: Joi.boolean().allow(null),
      evalve_openrate_val: Joi.number().allow(null),
      pipe_pressure_val: Joi.number().allow(null),
      ctrlbox_temp_val: Joi.number().allow(null),
      driving_emission_val: Joi.number().allow(null),
      step1_emission_val: Joi.number().allow(null),
      step2_emission_val: Joi.number().allow(null),
      step3_emission_val: Joi.number().allow(null),
      step4_emission_val: Joi.number().allow(null),
      step5_emission_val: Joi.number().allow(null),
      flowmeter_inst_val: Joi.number().allow(null),
      flowmeter_accum_val: Joi.number().allow(null),
    }).unknown(true) // 부분 파싱 지원: 실제 데이터에 없는 필드는 무시
  },
  "DO": {
    isDigital: true,
    rawSchema: DO_FIELDS,
    humanSchema: Joi.object({
      booth_door_auto_ctrl: Joi.boolean(),
      booth_door_manual_ctrl: Joi.boolean(),
      booth_door_lock_ctrl: Joi.boolean(),
      booth_door_unlock_ctrl: Joi.boolean(),
      // 사양서에 없는 필드 제거: cl_select_enable_ctrl, tu_select_enable_ctrl, ph_select_enable_ctrl, ec_select_enable_ctrl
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
      cl_cleaning_auto_set: Joi.number().min(0).max(255).allow(null),
      cl_cleaning_interval: Joi.number().min(0).max(65535).allow(null),
      cl_cleaning_period: Joi.number().min(0).max(65535).allow(null),
      cl_cleaning_delay: Joi.number().min(0).max(65535).allow(null),
      cl_cleaning_high: Joi.number().min(0).max(65.535).allow(null),
      cl_cleaning_low: Joi.number().min(0).max(65.535).allow(null),
      tu_cleaning_auto_set: Joi.number().min(0).max(255).allow(null),
      tu_cleaning_interval: Joi.number().min(0).max(65535).allow(null),
      tu_cleaning_period: Joi.number().min(0).max(65535).allow(null),
      tu_cleaning_delay: Joi.number().min(0).max(65535).allow(null),
      tu_cleaning_high: Joi.number().min(0).max(4294967.295).allow(null),
      tu_cleaning_low: Joi.number().min(0).max(4294967.295).allow(null),
      ph_cleaning_auto_set: Joi.number().min(0).max(255).allow(null),
      ph_cleaning_interval: Joi.number().min(0).max(65535).allow(null),
      ph_cleaning_period: Joi.number().min(0).max(65535).allow(null),
      ph_cleaning_delay: Joi.number().min(0).max(65535).allow(null),
      ph_cleaning_high: Joi.number().min(0).max(65.535).allow(null),
      ph_cleaning_low: Joi.number().min(0).max(65.535).allow(null),
      ec_cleaning_auto_set: Joi.number().min(0).max(255).allow(null),
      ec_cleaning_interval: Joi.number().min(0).max(65535).allow(null),
      ec_cleaning_period: Joi.number().min(0).max(65535).allow(null),
      ec_cleaning_delay: Joi.number().min(0).max(65535).allow(null),
      ec_cleaning_high: Joi.number().min(0).max(655.35).allow(null),
      ec_cleaning_low: Joi.number().min(0).max(655.35).allow(null),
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
    else if (key === 'operation_start_time') {
      result[key] = {
        value: `${obj[key].slice(0, 2)}:${obj[key].slice(2, 4)}`,
        description: '음수기 운영 시작시간',
      };
    }
    else if (key === 'operation_end_time') {
      result[key] = {
        value: `${obj[key].slice(0, 2)}:${obj[key].slice(2, 4)}`,
        description: '음수기 운영 종료시간',
      };
    }
    else if (key === 'water_source_clean') {
      result[key] = {
        value: obj[key],
        description: '취수원-정수지',
      };
    }
    else if (key === 'water_source_dist') {
      result[key] = {
        value: obj[key],
        description: '취수원-배수지',
      };
    }
    else if (key === 'water_source_user') {
      result[key] = {
        value: obj[key],
        description: '취수원-수용가',
      };
    }
    else if (key === 'operation_wait_time') {
      result[key] = {
        value: obj[key],
        description: '운영 대기시간(초)',
      };
    }
    else if (key === 'data_transfer_time') {
      result[key] = {
        value: obj[key],
        description: '데이터 전송주기(초)',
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