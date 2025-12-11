const Joi = require('joi');
const { NET } = require('../utils');

const DI_FILEDS = [
  'power_monitor_stts',
  'local_driving_stts',
  'flowmeter_comm_stts',
  'plc_comm_stts',
  'i5_comm_stts',
  'em_closure_sel_stts',
  'time_driving_sel_stts',
  'heater_driving_stts',
  'fan_driving_stts',
  'evalve_fclose_stts',
  'evalve_fopen_stts',
  'evalve_auto_stts',
  'evalve_manual_stts',
  'evalve_step_manual_stts',
  'evalve_stop_stts',
  'evalve_closing_stts',
  'evalve_opening_stts',
  'i5_sample_water_stts',
  'i5_tu_cleaning_stts',
  'i5_cl_cleaning_stts',
  'cl_driving_stts',
  'cl_select_stts',
  'tu_driving_stts',
  'tu_select_stts',
  'ph_driving_stts',
  'ph_select_stts',
  'ec_driving_stts',
  'ec_select_stts'
];

const AI_FIELDS = {
  stringLength: 128,
  fields: [
    { name: 'i5_ph_val', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'i5_cl_val', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'i5_tu_val', type: 'UINT32', bytes: 4, scale: 1000 },
    { name: 'i5_ec_val', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'i5_water_temp_val', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'flowmeter_inst_val', type: 'UINT32', bytes: 4, scale: 1000 },
    { name: 'flowmeter_accum_val', type: 'UINT32', bytes: 4, scale: 1 },
    { name: 'evalve_openrate_val', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'pipe_pressure_val', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'ctrlbox_temp_val', type: 'INT16', bytes: 2, scale: 100 },
    { name: 'driving_emission_val', type: 'UINT32', bytes: 4, scale: 10 },
    { name: 'step1_emission_val', type: 'UINT16', bytes: 2, scale: 10 },
    { name: 'step2_emission_val', type: 'UINT16', bytes: 2, scale: 10 },
    { name: 'step3_emission_val', type: 'UINT16', bytes: 2, scale: 10 },
    { name: 'step4_emission_val', type: 'UINT16', bytes: 2, scale: 10 },
    { name: 'step5_emission_val', type: 'UINT16', bytes: 2, scale: 10 },
    { name: 'cl_1hour_avr_val', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'cl_1hour_avr_th_val', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'tu_1hour_avr_val', type: 'UINT32', bytes: 4, scale: 1000 },
    { name: 'tu_1hour_avr_th_val', type: 'UINT32', bytes: 4, scale: 1000 },
    { name: 'ph_1hour_avr_val', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'ph_1hour_avr_lo_val', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'ph_1hour_avr_hi_val', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'ec_1hour_avr_val', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'ec_1hour_avr_lo_val', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'ec_1hour_avr_hi_val', type: 'UINT16', bytes: 2, scale: 100 }
  ],
};

const DO_FIELDS = [
  'local_driving_ctrl',
  'remote_driving_ctrl',
  'em_closing_enable_ctrl',
  'time_drving_enable_ctrl',
  'evalve_auto_ctrl',
  'evalve_manual_ctrl',
  'evalve_step_manual_ctrl',
  'evalve_open_ctrl',
  'evalve_stop_ctrl',
  'evalve_close_ctrl',
  'evalve_step_apply_ctrl',
  'cl_select_enable_ctrl',
  'tu_select_enable_ctrl',
  'ph_select_enable_ctrl',
  'ec_select_enable_ctrl',
  'i5_tu_cleaning_open_ctrl',
  'i5_tu_cleaning_close_ctrl',
  'i5_cl_cleaning_open_ctrl',
  'i5_cl_cleaning_close_ctrl'
];

const DO_FIELDS_DESCRIPTIONS = {
  'local_driving_ctrl': "현장운전 제어",
  'remote_driving_ctrl': "원격운전 제어",
  'em_closing_enable_ctrl': "비상닫힘 선택 제어",
  'time_drving_enable_ctrl': "시간운전 선택 제어",
  'evalve_auto_ctrl': "전동밸브 자동 제어",
  'evalve_manual_ctrl': "전동밸브 수동 제어",
  'evalve_step_manual_ctrl': "전동밸브 개도 제어",
  'evalve_open_ctrl': "전동밸브 열림 제어",
  'evalve_stop_ctrl': "전동밸브 정지 제어",
  'evalve_close_ctrl': "전동밸브 닫힘 제어",
  'evalve_step_apply_ctrl': "전동밸브 개도 운전 적용",
  'cl_select_enable_ctrl': "잔류염소 선택 제어",
  'tu_select_enable_ctrl': "탁도 선택 제어",
  'ph_select_enable_ctrl': "PH 선택 제어",
  'ec_select_enable_ctrl': "전기전도도 선택 제어",
  'i5_tu_cleaning_open_ctrl': "수질계측기 탁도 세정 밸브 OPEN",
  'i5_tu_cleaning_close_ctrl': "수질계측기 탁도 세정 밸브 CLOSE",
  'i5_cl_cleaning_open_ctrl': "수질계측기 잔류염소 세정 밸브 OPEN",
  'i5_cl_cleaning_close_ctrl': "수질계측기 잔류염소 세정 밸브 CLOSE",
};

const AO_FIELDS = {
  stringLength: 156,
  fields: [
    { name: 'time_driving_hh_set', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'time_driving_mm_set', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'time_driving_duration_set', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'em_closing_time_set', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'ctrlbox_lotemp_set', type: 'INT16', bytes: 2, scale: 100 },
    { name: 'ctrlbox_lotemp_duration_set', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'ctrlbox_lotemp_openrate_set', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'ctrlbox_heater_temp_set', type: 'INT16', bytes: 2, scale: 100 },
    { name: 'ctrlbox_fan_temp_set', type: 'INT16', bytes: 2, scale: 100 },
    { name: 'pipe_depth_set', type: 'UINT16', bytes: 2, scale: 10 },
    { name: 'step1_pipe_len_set', type: 'UINT16', bytes: 2, scale: 10 },
    { name: 'step2_pipe_len_set', type: 'UINT16', bytes: 2, scale: 10 },
    { name: 'step3_pipe_len_set', type: 'UINT16', bytes: 2, scale: 10 },
    { name: 'step4_pipe_len_set', type: 'UINT16', bytes: 2, scale: 10 },
    { name: 'step5_pipe_len_set', type: 'UINT16', bytes: 2, scale: 10 },
    { name: 'step1_openrate_set', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'step2_openrate_set', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'step3_openrate_set', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'step4_openrate_set', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'step5_openrate_set', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'manual_openrate_set', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'cl_th_set', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'cl_avr_set', type: 'UINT16', bytes: 2, scale: 10 },
    { name: 'cl_delaytime_set', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'tu_th_set', type: 'UINT32', bytes: 4, scale: 1000 },
    { name: 'tu_surcharge_set', type: 'UINT32', bytes: 4, scale: 1000 },
    { name: 'tu_delaytime_set', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'ph_loth_set', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'ph_hith_set', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'ph_discount_set', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'ph_surcharge_set', type: 'UINT16', bytes: 2, scale: 1000 },
    { name: 'ph_delaytime_set', type: 'UINT16', bytes: 2, scale: 1 },
    { name: 'ec_loth_set', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'ec_hith_set', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'ec_discount_set', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'ec_surcharge_set', type: 'UINT16', bytes: 2, scale: 100 },
    { name: 'ec_delaytime_set', type: 'UINT16', bytes: 2, scale: 1 }
  ]
};

const AO_FIELDS_DESCRIPTIONS = {
  'time_driving_hh_set': "시간운전 HH 시간설정",
  'time_driving_mm_set': "시간운전 MM 시간설정",
  'time_driving_duration_set': "시간운전 지속시간 설정",
  'em_closing_time_set': "비상닫힘 시간 설정",
  'ctrlbox_lotemp_set': "제어반 저온 설정",
  'ctrlbox_lotemp_duration_set': "제어반 저온 지속시간 설정",
  'ctrlbox_lotemp_openrate_set': "제어반 저온 개도율 설정",
  'ctrlbox_heater_temp_set': "제어반 히터 온도 설정",
  'ctrlbox_fan_temp_set': "제어반 팬 온도 설정",
  'pipe_depth_set': "본관 관경 설정",
  'step1_pipe_len_set': "1단계 배출 관길이 설정",
  'step2_pipe_len_set': "2단계 배출 관길이 설정",
  'step3_pipe_len_set': "3단계 배출 관길이 설정",
  'step4_pipe_len_set': "4단계 배출 관길이 설정",
  'step5_pipe_len_set': "5단계 배출 관길이 설정",
  'step1_openrate_set': "1단계 개도율 설정",
  'step2_openrate_set': "2단계 개도율 설정",
  'step3_openrate_set': "3단계 개도율 설정",
  'step4_openrate_set': "4단계 개도율 설정",
  'step5_openrate_set': "5단계 개도율 설정",
  'manual_openrate_set': "전동밸브 개도운전 설정값",
  'cl_th_set': "잔류염소 기준값 설정",
  'cl_avr_set': "잔류염소 평균율 설정",
  'cl_delaytime_set': "잔류염소 지연시간 설정",
  'tu_th_set': "탁도 기준값 설정",
  'tu_surcharge_set': "탁도 할증값 설정",
  'tu_delaytime_set': "탁도 지연시간 설정",
  'ph_loth_set': "PH 기준LO값 설정",
  'ph_hith_set': "PH 기준HI값 설정",
  'ph_discount_set': "PH 할인값 설정",
  'ph_surcharge_set': "PH 할증값 설정",
  'ph_delaytime_set': "PH 지연시간 설정",
  'ec_loth_set': "전기전도도 기준LO값 설정",
  'ec_hith_set': "전기전도도 기준HI값 설정",
  'ec_discount_set': "전기전도도 할인값 설정",
  'ec_surcharge_set': "전기전도도 할증값 설정",
  'ec_delaytime_set': "전기전도도 지연시간 설정",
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
      power_monitor_stts: Joi.boolean(),
      local_driving_stts: Joi.boolean(),
      flowmeter_comm_stts: Joi.boolean(),
      plc_comm_stts: Joi.boolean(),
      i5_comm_stts: Joi.boolean(),
      em_closure_sel_stts: Joi.boolean(),
      time_driving_sel_stts: Joi.boolean(),
      heater_driving_stts: Joi.boolean(),
      fan_driving_stts: Joi.boolean(),
      evalve_fclose_stts: Joi.boolean(),
      evalve_fopen_stts: Joi.boolean(),
      evalve_auto_stts: Joi.boolean(),
      evalve_manual_stts: Joi.boolean(),
      evalve_step_manual_stts: Joi.boolean(),
      evalve_stop_stts: Joi.boolean(),
      evalve_closing_stts: Joi.boolean(),
      evalve_opening_stts: Joi.boolean(),
      i5_sample_water_stts: Joi.boolean(),
      i5_tu_cleaning_stts: Joi.boolean(),
      i5_cl_cleaning_stts: Joi.boolean(),
      cl_driving_stts: Joi.boolean(),
      cl_select_stts: Joi.boolean(),
      tu_driving_stts: Joi.boolean(),
      tu_select_stts: Joi.boolean(),
      ph_driving_stts: Joi.boolean(),
      ph_select_stts: Joi.boolean(),
      ec_driving_stts: Joi.boolean(),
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
      i5_ec_val: Joi.number().min(0).max(655),
      i5_water_temp_val: Joi.number().min(0).max(100),
      flowmeter_inst_val: Joi.number().min(0).max(4294967295),
      flowmeter_accum_val: Joi.number().min(0).max(4294967295),
      evalve_openrate_val: Joi.number().min(0).max(100),
      pipe_pressure_val: Joi.number().min(0).max(10),
      ctrlbox_temp_val: Joi.number().min(-30).max(80),
      driving_emission_val: Joi.number().min(0).max(4294967295),
      step1_emission_val: Joi.number().min(0).max(65535),
      step2_emission_val: Joi.number().min(0).max(65535),
      step3_emission_val: Joi.number().min(0).max(65535),
      step4_emission_val: Joi.number().min(0).max(65535),
      step5_emission_val: Joi.number().min(0).max(65535),
      cl_1hour_avr_val: Joi.number().min(0).max(10),
      cl_1hour_avr_th_val: Joi.number().min(0).max(10),
      tu_1hour_avr_val: Joi.number().min(0).max(200),
      tu_1hour_avr_th_val: Joi.number().min(0).max(200),
      ph_1hour_avr_val: Joi.number().min(0).max(14),
      ph_1hour_avr_lo_val: Joi.number().min(0).max(14),
      ph_1hour_avr_hi_val: Joi.number().min(0).max(14),
      ec_1hour_avr_val: Joi.number().min(0).max(500),
      ec_1hour_avr_lo_val: Joi.number().min(0).max(500),
      ec_1hour_avr_hi_val: Joi.number().min(0).max(500),
    }).required()
  },
  "DO": {
    isDigital: true,
    rawSchema: DO_FIELDS,
    humanSchema: Joi.object({
      local_driving_ctrl: Joi.boolean(),
      remote_driving_ctrl: Joi.boolean(),
      em_closing_enable_ctrl: Joi.boolean(),
      time_drving_enable_ctrl: Joi.boolean(),
      evalve_auto_ctrl: Joi.boolean(),
      evalve_manual_ctrl: Joi.boolean(),
      evalve_step_manual_ctrl: Joi.boolean(),
      evalve_open_ctrl: Joi.boolean(),
      evalve_stop_ctrl: Joi.boolean(),
      evalve_close_ctrl: Joi.boolean(),
      evalve_step_apply_ctrl: Joi.boolean(),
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
      time_driving_hh_set: Joi.number().min(0).max(23),
      time_driving_mm_set: Joi.number().min(0).max(59),
      time_driving_duration_set: Joi.number().min(0).max(65535),
      em_closing_time_set: Joi.number().min(0).max(65535),
      ctrlbox_lotemp_set: Joi.number().min(-30).max(80),
      ctrlbox_lotemp_duration_set: Joi.number().min(0).max(65535),
      ctrlbox_lotemp_openrate_set: Joi.number().min(0).max(100),
      ctrlbox_heater_temp_set: Joi.number().min(-30).max(80),
      ctrlbox_fan_temp_set: Joi.number().min(-30).max(80),
      pipe_depth_set: Joi.number().min(0).max(500),
      step1_pipe_len_set: Joi.number().min(0).max(5000),
      step2_pipe_len_set: Joi.number().min(0).max(5000),
      step3_pipe_len_set: Joi.number().min(0).max(5000),
      step4_pipe_len_set: Joi.number().min(0).max(5000),
      step5_pipe_len_set: Joi.number().min(0).max(5000),
      step1_openrate_set: Joi.number().min(0).max(100),
      step2_openrate_set: Joi.number().min(0).max(100),
      step3_openrate_set: Joi.number().min(0).max(100),
      step4_openrate_set: Joi.number().min(0).max(100),
      step5_openrate_set: Joi.number().min(0).max(100),
      manual_openrate_set: Joi.number().min(0).max(100),
      cl_th_set: Joi.number().min(0).max(10),
      cl_avr_set: Joi.number().min(0).max(100),
      cl_delaytime_set: Joi.number().min(0).max(65535),
      tu_th_set: Joi.number().min(0).max(200),
      tu_surcharge_set: Joi.number().min(0).max(200),
      tu_delaytime_set: Joi.number().min(0).max(65535),
      ph_loth_set: Joi.number().min(0).max(14),
      ph_hith_set: Joi.number().min(0).max(14),
      ph_discount_set: Joi.number().min(0).max(14),
      ph_surcharge_set: Joi.number().min(0).max(14),
      ph_delaytime_set: Joi.number().min(0).max(65535),
      ec_loth_set: Joi.number().min(0).max(500),
      ec_hith_set: Joi.number().min(0).max(500),
      ec_discount_set: Joi.number().min(0).max(500),
      ec_surcharge_set: Joi.number().min(0).max(500),
      ec_delaytime_set: Joi.number().min(0).max(65535),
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