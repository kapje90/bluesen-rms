
const Joi = require('joi');
const {
  AccessTokenDTO,
  CsrfAccessTokenDTO,
  DeviceSrnDTO
} = require('../dto');
const { ValidateSchema: AdsSchemas } = require('../../../utils/bluesen/ads/define');

// TODO: responses 정의해야 함.

// manage
const DevicesRequestDTO = {
  summary: '장치 목록',
  description: '장치 목록을 가져옵니다.',
  tags: ['장치관리'],
  ...AccessTokenDTO,
  query: Joi.object({
    p: Joi.number().integer().min(0).description('페이지 번호'),
    ps: Joi.number().integer().min(0).description('페이지 크기'),
    ds: Joi.string().min(1).max(50).description('장치 일련번호'),
    dt: Joi.string().min(1).case('upper').description('장치 타입'),
    tu: Joi.number().integer().positive().description('사용자'),
    il: Joi.string().min(1).max(255).description('장치 설치 주소'),
    sns: Joi.string().valid('asc', 'desc').description('장치 일련번호로 정렬'),
    dts: Joi.string().valid('asc', 'desc').description('장치 타입로 정렬'),
    rds: Joi.string().valid('asc', 'desc').description('장치 설치위치로 정렬'),
    ils: Joi.string().valid('asc', 'desc').description('장치 주소로 정렬'),
    mode: Joi.string().valid('api', 'download').default('api').description('요청 모드를 설정'),
    format: Joi.string().valid('xlsx', 'csv', 'json').default('xlsx').description('<b>mode<b>가 <b>download</b>일 때 다운로드할 파일 서식 지정')
  }).required()
};

const DevicesCreateByFileRequestDTO = {
  summary: '장치 일괄등록',
  description: '파일을 통해서 장치를 일괄 등록합니다.',
  tags: ['장치관리'],
  ...CsrfAccessTokenDTO,
};

// history
const DevicesHistoryRequestDTO = {
  summary: '장치 경보 기록',
  description: `장치에서 발생한 경보의 이력을 가져옵니다.`,
  tags: ['장치이력'],
  ...AccessTokenDTO,
  query: Joi.object({
    ds: Joi.alternatives().try(
      Joi.array().items(Joi.string()),
      Joi.string().custom((value, helpers) => [value])
    ).description('장치 일련번호'),
    d: Joi.number().integer().min(0).description('가져올 범위(단위: 일)'),
    m: Joi.number().integer().min(0).description('가져올 범위(단위: 개월)'),
    dt: Joi.string().min(1).case('upper').description('장치 타입'),
    al: Joi.number().integer().min(0).max(9).description('경보 레벨'),
    at: Joi.number().integer().min(0).max(8).description('경보 종류'),
    as: Joi.alternatives().try(
      Joi.array().items(Joi.number().integer().valid(0, 1, 2)),
      Joi.number().integer().valid(0, 1, 2).custom((value, helpers) => [value])
    ).description('경보 상태(해제: 0, 발생: 1, 인식: 2)'),
    sm: Joi.date().description('범위, 시작 일시, 사용시 `m` 쿼리는 무시됩니다.'),
    em: Joi.date().description('범위, 종료 일시, 사용시 `m` 쿼리는 무시됩니다.'),
    ait: Joi.string().min(1).description('장치 설치 지역'),
    am: Joi.string().min(1).description('경보 메시지'),
    p: Joi.number().integer().min(0).description('페이지 번호'),
    ps: Joi.number().integer().min(0).description('페이지 크기'),
    dts: Joi.string().valid('asc', 'desc').description('장치 타입로 정렬'),
    ils: Joi.string().valid('asc', 'desc').description('장치 주소로 정렬'),
    ots: Joi.string().valid('asc', 'desc').description('경보 발생 시간으로 정렬'),
    dus: Joi.string().valid('asc', 'desc').description('경보 유지 시간으로 정렬'),
    lvs: Joi.string().valid('asc', 'desc').description('경보 레벨로 정렬'),
    mode: Joi.string().valid('api', 'download').default('api').description('요청 모드를 설정'),
    format: Joi.string().valid('xlsx', 'csv', 'json').default('xlsx').description('<b>mode<b>가 <b>download</b>일 때 다운로드할 파일 서식 지정')
  }).required()
};

const DevicesResetAlarmCountRequestDTO = {
  summary: '신규 경보 발생 건수 초기화',
  description: `모든 장치들에게서 발생한 신규 경보 발생 건수를 0으로 초기화 합니다.`,
  tags: ['장치이력'],
  ...AccessTokenDTO,
};

module.exports = {
  manage: {
    DevicesRequestDTO,
    DevicesCreateByFileRequestDTO,
  },
  history: {
    DevicesHistoryRequestDTO,
    DevicesResetAlarmCountRequestDTO,
  }
};