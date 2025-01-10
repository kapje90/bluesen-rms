

const Joi = require('joi');
const {
  AccessTokenDTO,
  CsrfAccessTokenDTO,
} = require('../dto');

// TODO: responses 정의해야 함.

// filter
const FilterSettingCreateRequestDTO = {
  summary: '필터 설정 생성',
  description: '필터와 관련된 설정을 페이지, 환경, 세션별을 기준으로 생성합니다.<br>JSON 키 값 형식으로 설정하면 됩니다.',
  tags: ['설정관리'],
  ...CsrfAccessTokenDTO,
  body: Joi.object({
    // env: Joi.string().valid('mobile', 'desktop').required(),
    key: Joi.string().required(),
    json: Joi.any().required(),
  }).required()
};

const FilterSettingRequestDTO = {
  summary: '필터 설정 가져오기',
  description: '필터와 관련된 설정을 페이지, 환경, 세션별을 기준으로 가져옵니다.',
  tags: ['설정관리'],
  ...AccessTokenDTO,
  query: Joi.object({
    // env: Joi.string().valid('mobile', 'desktop').required(),
    key: Joi.string().required(),
  }).required()
};

module.exports = {
  filter : {
    FilterSettingCreateRequestDTO,
    FilterSettingRequestDTO,
  }
}