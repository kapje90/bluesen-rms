const AbstractBaseModel = require('../base/schema');
const Joi = require('joi');

/**
 * @typedef {Object} RmsAlarmHistoryObject
 * @property {string} device_srn 장치일련번호
 * @property {string} device_type 장치타입
 * @property {string} alarm_origin 경보원
 * @property {string} alarm_item 경보항목
 * @property {number} alarm_type 경보종류(0~8)
 * @property {number} alarm_level 경보레벨(0~9)
 * @property {number|null} alarm_value 경보값(0~65536)
 * @property {number} alarm_state 경보상태(0, 1)
 * @property {Date} occ_time 경보발생시간
 * @property {string} occ_string 경보발생시 표시 문자열
 * @property {Date|null} free_time 경보해제시간
 * @property {string} free_string 경보해제시 표시 문자열
 * @property {string|null} duration_time 경보유지시간
 * @property {string|null} recog 인식자 이메일
 * @property {boolean} is_alarm 인식자 이메일
 * @property {Date} created_dt 생성시간 정렬할 때 사용.
 * @property {string|null} extra_info 경보 발생 정보 이외의 정보를 저장하는 JSON 컬럼
 */

class RmsAlarmHistory extends AbstractBaseModel {
  setData(data) {
    const validatedData = this.constructor.validate(data);

    this.device_srn = validatedData.device_srn;
    this.device_type = validatedData.device_type;
    this.alarm_origin = validatedData.alarm_origin;
    this.alarm_item = validatedData.alarm_item;
    this.alarm_type = validatedData.alarm_type;
    this.alarm_level = validatedData.alarm_level;
    this.alarm_value = validatedData.alarm_value;
    this.alarm_state = validatedData.alarm_state;
    this.occ_time = validatedData.occ_time;
    this.occ_string = validatedData.occ_string;
    this.free_time = validatedData.free_time;
    this.free_string = validatedData.free_string;
    this.duration_time = validatedData.duration_time;
    this.recog = validatedData.recog;
    this.is_alarm = validatedData.is_alarm;
    this.created_dt = validatedData.created_dt;
    this.extra_info = validatedData.extra_info;
  }

  static schema = Joi.object({
    device_srn: Joi.string().max(50).required(),
    device_type: Joi.string().max(50).required(),
    alarm_origin: Joi.string().max(50).required(),
    alarm_item: Joi.string().max(50).required(),
    alarm_type: Joi.number().integer().min(0).max(8).required(),
    alarm_level: Joi.number().integer().min(0).max(9).required(),
    alarm_value: Joi.number().integer().min(0).max(65535).allow(null),
    alarm_state: Joi.number().integer().valid(0, 1).required(),
    occ_time: Joi.date().required(),
    occ_string: Joi.string().max(255).required().default(''),
    free_time: Joi.date().allow(null),
    free_string: Joi.string().max(255).required().default(''),
    duration_time: Joi.string().allow(null), // TIME 타입을 문자열로 처리
    recog: Joi.string().max(255).email().allow(null),
    is_alarm: Joi.boolean(),
    created_dt: Joi.date().required(),
    extra_info: Joi.string().default('""').required(),
  });

  /**
   * @param {RmsAlarmHistoryObject} data 
   * @returns {RmsAlarmHistoryObject}
   */
  static validate(data) {
    const { error, value } = this.schema.validate(data, { abortEarly: false });

    if (error) {
      const errors = error.details.map(detail => {
        let message = detail.message;
        if (detail.type === 'number.base') {
          message = 'must be a number';
        } else if (detail.type === 'number.min' || detail.type === 'number.max') {
          message = `must be between ${detail.context.limit}`;
        }
        return `${detail.path[0]}: ${message}`;
      });
      throw new TypeError(`Invalid RmsAlarmHistory data: ${errors.join(', ')}`);
    }

    return value;
  }

  toJSON() {
    return {
      device_srn: this.device_srn,
      device_type: this.device_type,
      alarm_origin: this.alarm_origin,
      alarm_item: this.alarm_item,
      alarm_type: this.alarm_type,
      alarm_level: this.alarm_level,
      alarm_value: this.alarm_value,
      alarm_state: this.alarm_state,
      occ_time: this.occ_time,
      occ_string: this.occ_string,
      free_time: this.free_time,
      free_string: this.free_string,
      duration_time: this.duration_time,
      recog: this.recog,
      is_alarm: this.is_alarm,
      created_dt: this.created_dt,
      extra_info: this.extra_info,
    };
  }
}

module.exports = {
  /**
   * @type {RmsAlarmHistoryObject}
   */
  RmsAlarmHistoryObject: null,
  RmsAlarmHistory: RmsAlarmHistory,
};