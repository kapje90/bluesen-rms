
const Joi = require('joi');
const {
  AccessTokenDTO,
  CsrfAccessTokenDTO,
  DeviceSrnDTO
} = require('../dto');
const { ValidateSchema: AdsSchemas } = require('../../../utils/bluesen/ads/define');


const SettingsAlarmInfoRequestDTO = {
  summary: '경보 레벨 별 설정 확인',
  description: '경보 레벨 별 설정을 확인합니다.',
  tags: ['설정'],
  ...AccessTokenDTO,
};

const SettingsAlarmInfoPatchRequestDTO = {
  summary: '경보 레벨 별 설정 수정',
  description: '경보 레벨 별 설정을 수정합니다.',
  tags: ['설정'],
  ...CsrfAccessTokenDTO,
  body: Joi.object().pattern(
    Joi.number().integer().min(0).required(),
    Joi.object({
      // sound: Joi.string().optional(),
      color: Joi.string().required()
    }).required()
  ).required(),
};

const SettingsAlarmInfoResetRequestDTO = {
  summary: '경보 레벨 별 설정 초기화',
  description: '경보 레벨 별 설정을 초기화 합니다.',
  tags: ['설정'],
  ...CsrfAccessTokenDTO,
};

const SettingsAlarmSoundsInfoRequestDTO = {
  summary: '경보음 종류',
  description: '경보음 종류를 확인합니다.',
  tags: ['설정'],
  ...AccessTokenDTO,
};

const SettingsAlarmColorInfoRequestDTO = {
  summary: '경고 색상',
  description: '경보 색상 종류를 확인합니다.',
  tags: ['설정'],
  ...AccessTokenDTO,
};


module.exports = {
  alarmlevel: {
    SettingsAlarmInfoRequestDTO,
    SettingsAlarmInfoPatchRequestDTO,
    SettingsAlarmInfoResetRequestDTO,
    SettingsAlarmSoundsInfoRequestDTO,
    SettingsAlarmColorInfoRequestDTO,
  }
};