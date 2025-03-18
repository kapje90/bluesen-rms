
const Joi = require('joi');
const {
  AccessTokenDTO,
  CsrfAccessTokenDTO,
} = require('../dto');

const UsersRequestDTO = {
  summary: '모든 사용자 정보 조회',
  description: '모든 사용자 정보를 조회합니다.<br>페이지, 조직명, 연동된 장치의 설치 위치, 사용자 등급 등으로 조회가 가능합니다.',
  tags: ['사용자관리'],
  ...AccessTokenDTO,
  query: Joi.object({
    p: Joi.number().integer().positive().description('페이지 번호'),
    ps: Joi.number().integer().positive().description('페이지 크기'),
    n: Joi.string().min(1).max(50),
    r: Joi.alternatives().try(
      Joi.string().max(50),
      Joi.number().integer().positive()
    ).description('사용자 역할'),
    org: Joi.string().max(100).description('기관'),
    da: Joi.string().max(255).description('연관된 장치의 설치 지역'),
    ids: Joi.string().valid('asc', 'desc').description('사용자 ID로 정렬'),
    nms: Joi.string().valid('asc', 'desc').description('사용자 명으로 정렬'),
    ogs: Joi.string().valid('asc', 'desc').description('기관 명으로 정렬'),
    ems: Joi.string().valid('asc', 'desc').description('이메일로 정렬'),
    phs: Joi.string().valid('asc', 'desc').description('휴대폰 번호로 정렬'),
    lgs: Joi.string().valid('asc', 'desc').description('최근 로그인 일시로 정렬'),
    mode: Joi.string().valid('api', 'download').default('api').description('요청 모드를 설정'),
    format: Joi.string().valid('xlsx', 'csv', 'json').default('xlsx').description('<b>mode<b>가 <b>download</b>일 때 다운로드할 파일 서식 지정')
  })
};

const UserCreateRequestDTO = {
  summary: '사용자 생성',
  description: '사용자를 생성합니다. 이름, 조직, 역할, 이메일, 폰번호, 권한들을 설정할 수 있습니다.',
  tags: ['사용자관리'],
  ...CsrfAccessTokenDTO,
  body: Joi.alternatives().try(
    Joi.object({
      name: Joi.string().required(),
      organization: Joi.string().required(),
      email: Joi.string().required(),
      role: Joi.alternatives().try(
        Joi.string().max(50),
        Joi.number().integer().positive()
      ).required(),
      phone: Joi.string().max(13).pattern(/^01[0-9]-\d{4}-\d{4}$/).required(),
      permissions: Joi.array().items(Joi.number().integer().positive()).required(),
    }),

    Joi.object({
      name: Joi.string().required(),
      organization: Joi.string().required(),
      parentIdx: Joi.number().positive().required(),
      role: Joi.alternatives().try(
        Joi.string().max(50),
        Joi.number().integer().positive()
      ).required(),
      phone: Joi.string().max(13).pattern(/^01[0-9]-\d{4}-\d{4}$/).required(),
      permissions: Joi.array().items(Joi.number().integer().positive()).required(),
    })
  ).required()
};

const UserCreateByFileRequestDTO = {
  summary: '파일로 사용자 일괄 생성',
  description: '파일을 통해서 사용자를 생성(일괄 등록)합니다.',
  tags: ['사용자관리'],
  ...CsrfAccessTokenDTO,
};

const UsersDeleteRequestDTO = {
  summary: '사용자들 삭제',
  description: '원하는 사용자들을 삭제합니다.',
  tags: ['사용자관리'],
  ...CsrfAccessTokenDTO,
  body: Joi.object({
    users: Joi.array().items(Joi.number().integer().positive().required()).required()
  }).required()
};

const UserRequestDTO = {
  summary: '사용자 정보 조회',
  description: '사용자 정보를 조회합니다. 내 정보 관리와 다른 점은 권한 정보도 포함되어 있습니다.',
  tags: ['사용자관리'],
  ...AccessTokenDTO,
  params: Joi.object({
    userIdx: Joi.number().integer().positive().description('사용자 인덱스').required()
  }).required(),
};

const UserUpdateRequestDTO = {
  summary: '사용자 정보 갱신',
  description: '사용자 정보를 갱신합니다. 내 정보 관리와 다른 점은 권한 정보도 갱신할 수 있습니다..',
  tags: ['사용자관리'],
  ...CsrfAccessTokenDTO,
  params: Joi.object({
    userIdx: Joi.number().integer().positive().description('사용자 인덱스').required()
  }).required(),
  body: Joi.alternatives().try(
    Joi.object({
      name: Joi.string().required(),
      organization: Joi.string().required(),
      email: Joi.string().required(),
      role: Joi.alternatives().try(
        Joi.string().max(50),
        Joi.number().integer().positive()
      ).required(),
      phone: Joi.string().max(13).pattern(/^01[0-9]-\d{4}-\d{4}$/).required(),
      permissions: Joi.array().items(Joi.number().integer().positive()).required(),
    }),

    Joi.object({
      name: Joi.string().required(),
      organization: Joi.string().required(),
      parentIdx: Joi.number().positive().required(),
      role: Joi.alternatives().try(
        Joi.string().max(50),
        Joi.number().integer().positive()
      ).required(),
      phone: Joi.string().max(13).pattern(/^01[0-9]-\d{4}-\d{4}$/).required(),
      permissions: Joi.array().items(Joi.number().integer().positive()).required(),
    })
  ).required()
};

const UserDeleteRequestDTO = {
  summary: '사용자 정보 조회',
  description: '사용자를 회원 탈퇴 시킵니다.',
  tags: ['사용자관리'],
  ...CsrfAccessTokenDTO,
  params: Joi.object({
    userIdx: Joi.number().integer().positive().description('사용자 인덱스').required()
  }).required(),
};

module.exports = {
  UsersRequestDTO,
  UserCreateRequestDTO,
  UserCreateByFileRequestDTO,
  UsersDeleteRequestDTO,
  UserRequestDTO,
  UserUpdateRequestDTO,
  UserDeleteRequestDTO,
};