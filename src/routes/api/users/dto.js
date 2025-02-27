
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
    p: Joi.number().integer().positive(),
    ps: Joi.number().integer().positive(),
    r: Joi.alternatives().try(
      Joi.string().max(50),
      Joi.number().integer().positive()
    ),
    org: Joi.string().max(100),
    da: Joi.string().max(255)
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
      phone: Joi.string().required(),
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
      phone: Joi.string().required(),
      permissions: Joi.array().items(Joi.number().integer().positive()).required(),
    })
  ).required()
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
      phone: Joi.string().required(),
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
      phone: Joi.string().required(),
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
  UsersDeleteRequestDTO,
  UserRequestDTO,
  UserUpdateRequestDTO,
  UserDeleteRequestDTO,
};