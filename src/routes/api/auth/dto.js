const Joi = require('joi');
const {
  AccessTokenDTO,
  CsrfAccessTokenDTO,
  CsrfRefreshTokenDTO,
  createCsrfSimpleTokenDTO
} = require('../dto');
const {
  CORE_SUCCESS_CODES,
  FCM_SUCCESS_CODES,
  CORE_ERROR_CODES,
} = require('../../../controllers/auth/index');
const AuthService = require('../../../core/service/auth');

// TODO: responses 정의해야 함.

/**
 * @typedef {Object} AuthDeliveryMethodHeaderDTOJSDoc
 * @property {import("../../../utils/jwt/define").UsageType} auth-delivery-method
 */

const SessionInfoRequestDTO = {
  summary: '세션 확인',
  description: '현재 jwt가 만료 시간이 지났는지 확인 하거나, 갱신 가능한지 확인할 수 있습니다.',
  tags: ['인증/인가'],
  query: Joi.object({
    detail: Joi.boolean().optional()
      .description('인증/인가에 대한 세부 정보를 포함할지에 대한 여부')
      .messages({
        'boolean.base': 'detail must be a boolean value (true or false).'
      }),
    page: Joi.number().integer().positive().min(1).default(1)
      .description('페이지 번호. 기본값은 1입니다.')
      .messages({
        'number.base': 'page must be a number.',
        'number.integer': 'page must be an integer.',
        'number.positive': 'page must be a positive number.',
        'number.min': 'page must be greater than or equal to 1.'
      }),
    size: Joi.number().integer().min(0).max(100).default(0)
      .description('페이지당 항목 수. 기본값은 0, 최대는 100입니다. 통일성을 위해 나중에 pageSize로 바뀔 수 있습니다.')
      .messages({
        'number.base': 'size must be a number.',
        'number.integer': 'size must be an integer.',
        'number.min': 'size must be greater than or equal to 0.',
        'number.max': 'size cannot exceed 100.'
      })
  }).required(),
};


const LoginRequestDTO = {
  summary: '로그인 요청',
  description: '로그인 요청을 보냅니다. 응답으로 jwt 토큰이 cookie로 옵니다.',
  tags: ['인증/인가'],
  body: Joi.object({
    id: Joi.string().min(6).max(255).required()
      .pattern(/^[A-Za-z0-9@$!%*?&.]+$/)
      .trim()
      .description('사용자 ID')
      .messages({
        'string.pattern.base': 'User ID must contain only English letters, numbers, and special characters (@$!%*?&.).',
        'string.empty': 'User ID is required.',
        'string.min': 'User ID must be at least 6 characters long.',
        'string.max': 'User ID must be no more than 15 characters.'
      }),
    pw: Joi.string().min(8).max(20)
      .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[\S]{8,20}$/)
      .required()
      .description('사용자 Password')
      .messages({
        'string.pattern.base': 'Password must contain 8 to 20 characters including lowercase and uppercase letters, numbers, and special characters (@$!%*?&). Whitespace is not allowed.',
        'string.empty': 'Password is required.',
        'string.min': 'Password must be at least 8 characters long.',
        'string.max': 'Password must be no more than 20 characters.'
      }),
  }).required(),
};

const LogoutRequestDTO = {
  summary: '로그아웃 요청',
  description: `서버로 로그아웃 요청을 보냅니다. refresh 토큰의 갱신이 차단되며 cookie가 리셋됩니다.`,
  tags: ['인증/인가'],
  ...CsrfRefreshTokenDTO
};

const RefreshRequestDTO = {
  summary: 'access token 갱신 요청',
  description: 'access token 갱신 요청을 보냅니다. 응답으로 jwt 토큰이 cookie로 옵니다.',
  tags: ['인증/인가'],
  ...CsrfRefreshTokenDTO
};

const FreshRefreshRequestDTO = {
  summary: 'fresh access token 갱신 요청',
  description: 'fresh access token 갱신 요청을 보냅니다. 이는 사용자의 정보 또는 비밀번호와 같은 보안도가 높은 정보를 수정할 수 있습니다.',
  tags: ['인증/인가'],
  ...CsrfRefreshTokenDTO
};

const RefreshOKRequestDTO = {
  summary: 'access token 수신 완료 요청',
  description: 'access token을 정상적으로 수신했다는 응답을 보냅니다.',
  tags: ['인증/인가'],
  ...CsrfRefreshTokenDTO
};

const FCMTokenRequestDTO = {
  summary: 'FCM 토큰 가져오기',
  description: '현재 session에 등록되어 있는 FCM 토큰을 가져옵니다.',
  tags: ['FCM'],
  ...AccessTokenDTO,
};

const FCMTokenCreateRequestDTO = {
  summary: 'FCM 토큰 추가',
  description: '현재 session에 FCM 토큰을 추가합니다. 이미 토큰이 있을 경우 실패합니다.',
  tags: ['FCM'],
  ...CsrfAccessTokenDTO,
  body: Joi.object({
    token: Joi.string().min(1).max(255).required()
      .pattern(/^\S*$/)
      .trim()
      .description('FCM Token')
      .messages({
        'string.empty': 'FCM Token must not be an empty string.',
        'string.pattern.base': 'FCM Token must be a string no more than 255 characters with no spaces.',
        'string.max': 'FCM Token must be no more than 255 characters.',
        'string.min': 'FCM Token must not be empty.'
      }),
  }).required()
};

const FCMTokenUpdateRequestDTO = {
  summary: 'FCM 토큰 수정',
  description: '현재 session에 FCM 토큰을 수정합니다. 세션이 기존 토큰이 없다면 추가합니다.',
  tags: ['FCM'],
  ...CsrfAccessTokenDTO,
  body: Joi.object({
    token: Joi.string().min(1).max(255).required()
      .pattern(/^\S*$/)
      .trim()
      .description('FCM Token')
      .messages({
        'string.empty': 'FCM Token must not be an empty string.',
        'string.pattern.base': 'FCM Token must be a string no more than 255 characters with no spaces.',
        'string.max': 'FCM Token must be no more than 255 characters.',
        'string.min': 'FCM Token must not be empty.'
      }),
  }).required()
};

const FCMRequestDTO = {
  summary: 'FCM 설정 수정',
  description: 'FCM 설정을 수정합니다. FCM 토큰을 변경하거나, 알림의 사용유무를 변경할 수 있습니다.',
  tags: ['FCM'],
  ...CsrfAccessTokenDTO,
  body: Joi.object({
    token: Joi.string().min(1).max(255)
      .pattern(/^\S*$/)
      .optional()
      .trim()
      .description('FCM Token to renew')
      .messages({
        'string.empty': 'FCM Token must not be an empty string.',
        'string.pattern.base': 'FCM Token must be a string no more than 255 characters with no spaces.',
        'string.max': 'FCM Token must be no more than 255 characters.',
        'string.min': 'FCM Token must not be empty.'
      }),
    useNoti: Joi.boolean().optional()
      .description('Whether to receive FCM notification')
      .messages({
        'boolean.base': 'useNoti must be a boolean value (true or false).'
      })
  }).min(1).messages({
    'object.min': 'You must enter at least one of [useNoti, token]'
  }).required()
};


const UserInfoRequestDTO = {
  summary: '상세 정보 조회',
  description: '자기 자신의 상세 정보를 조회 합니다. 여기에는 세션 정보도 포함되어 있습니다.',
  tags: ['내정보관리'],
  ...AccessTokenDTO,
};

const UserInfoUpdateRequestDTO = {
  summary: '정보 갱신',
  description: '자기 자신의 정보를 갱신합니다.',
  tags: ['내정보관리'],
  ...CsrfAccessTokenDTO,
  body: Joi.object({
    name: Joi.string().min(1).max(50).required(),
    organization: Joi.string().max(100).required(),
    r_idx: Joi.number().integer().positive().required(),
    email: Joi.string().max(255).pattern(/^[^\s@]+@[^\s@]+\.[^\s@]+$/).required().messages({
      'string.pattern.base': 'must be a valid email address'
    }),
    phone: Joi.string().max(13).pattern(/^01[0-9]-\d{4}-\d{4}$/).required().messages({
      'string.pattern.base': 'must be a valid phone number'
    })
  }).required(),
};

const UserWithDrawalRequestDTO = {
  summary: '회원탈퇴',
  description: '회원을 탈퇴합니다.',
  tags: ['내정보관리'],
  ...CsrfAccessTokenDTO,
};

const UserPasswordUpdateRequestDTO = {
  summary: '비밀번호 변경',
  description: '현재 적용된 비밀번호가 존재한다면 변경합니다.',
  tags: ['내정보관리'],
  ...CsrfAccessTokenDTO,
  body: Joi.object({
    password: Joi.string().min(8).max(20)
      .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[\S]{8,20}$/)
      .required()
      .description('사용자 Password')
      .messages({
        'string.pattern.base': 'Password must contain 8 to 20 characters including lowercase and uppercase letters, numbers, and special characters (@$!%*?&). Whitespace is not allowed.',
        'string.empty': 'Password is required.',
        'string.min': 'Password must be at least 8 characters long.',
        'string.max': 'Password must be no more than 20 characters.'
      }),
  })
};

const PasswordCreateRequestDTO = {
  summary: '비밀번호 적용',
  description: '현재 적용된 비밀번호가 없다면 적용합니다.',
  tags: ['내정보관리'],
  ...createCsrfSimpleTokenDTO('registration'),
  params: Joi.object({
    idx: Joi.number().positive().required(),
  }).required(),
  body: Joi.object({
    id: Joi.string().min(6).max(255).required()
      .pattern(/[A-Za-z0-9@$!%*?&.]+$/)
      .trim()
      .description('사용자 ID')
      .messages({
        'string.pattern.base': 'User ID must not contain any whitespace.',
        'string.empty': 'User ID is required.',
        'string.min': 'User ID must be at least 6 characters long.',
        'string.max': 'User ID must be no more than 15 characters.'
      }),
    password: Joi.string().min(8).max(20)
      .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[\S]{8,20}$/)
      .required()
      .description('사용자 Password')
      .messages({
        'string.pattern.base': 'Password must contain 8 to 20 characters including lowercase and uppercase letters, numbers, and special characters (@$!%*?&). Whitespace is not allowed.',
        'string.empty': 'Password is required.',
        'string.min': 'Password must be at least 8 characters long.',
        'string.max': 'Password must be no more than 20 characters.'
      }),
  })
};

const PasswordResetRequestDTO = {
  summary: '비밀번호 재설정',
  description: '현재 적용된 비밀번호가 존재할 때 세션없이 재설정합니다.',
  tags: ['내정보관리'],
  ...createCsrfSimpleTokenDTO('passwordReset'),
  params: Joi.object({
    idx: Joi.number().positive().required(),
  }).required(),
  body: Joi.object({
    password: Joi.string().min(8).max(20)
      .pattern(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[\S]{8,20}$/)
      .required()
      .description('사용자 Password')
      .messages({
        'string.pattern.base': 'Password must contain 8 to 20 characters including lowercase and uppercase letters, numbers, and special characters (@$!%*?&). Whitespace is not allowed.',
        'string.empty': 'Password is required.',
        'string.min': 'Password must be at least 8 characters long.',
        'string.max': 'Password must be no more than 20 characters.'
      }),
  })
};

const UserAlarmSettingCreateRequestDTO = {
  summary: '사용자 계정의 경보 설정 생성',
  description: '사용자 계정에 경보 설정을 등록합니다. 이 설정은 이후 FCM 푸시를 보낼때 사용됩니다.',
  tags: ['내정보관리'],
  ...CsrfAccessTokenDTO,
  body: Joi.any().required(),
};

const UserAlarmSettingRequestDTO = {
  summary: '사용자 계정의 경보 설정 가져오기',
  description: '용자 계정에 경보 설정을 가져오니다.',
  tags: ['내정보관리'],
  ...AccessTokenDTO,
};

const SendVerificationRequestDTO = {
  summary: '인증 코드 발송 요청',
  description: '아이디 찾기 또는 비밀번호 재설정을 위한 인증 코드를 사용자 이메일로 발송합니다.',
  tags: ['계정관리'],
  body: Joi.object({
    type: Joi.string().valid('findId', 'resetPassword').required()
      .description('인증 코드의 용도 (findId: 아이디 찾기, resetPassword: 비밀번호 재설정)')
      .messages({
        'string.empty': '인증 코드 용도는 필수입니다.',
        'any.only': '인증 코드 용도는 findId 또는 resetPassword 중 하나여야 합니다.'
      }),
    name: Joi.string().min(1).max(50)
      .when('type', {
        is: 'findId',
        then: Joi.required(),
        otherwise: Joi.optional()
      })
      .description('사용자 이름')
      .messages({
        'string.empty': '이름은 필수입니다.',
        'string.min': '이름은 최소 1자 이상이어야 합니다.',
        'string.max': '이름은 최대 50자까지 가능합니다.'
      }),
    email: Joi.string().max(255).pattern(/^[^\s@]+@[^\s@]+\.[^\s@]+$/).required()
      .description('사용자 이메일')
      .messages({
        'string.empty': '이메일은 필수입니다.',
        'string.pattern.base': '유효한 이메일 형식이어야 합니다.',
        'string.max': '이메일은 최대 255자까지 가능합니다.'
      }),
    userId: Joi.string().min(6).max(255)
      .when('type', {
        is: 'resetPassword',
        then: Joi.required(),
        otherwise: Joi.optional()
      })
      .pattern(/^[A-Za-z0-9@$!%*?&.]+$/)
      .description('사용자 ID (비밀번호 재설정시 필수)')
      .messages({
        'string.empty': '사용자 ID는 필수입니다.',
        'string.min': '사용자 ID는 최소 6자 이상이어야 합니다.',
        'string.max': '사용자 ID는 최대 255자까지 가능합니다.',
        'string.pattern.base': '사용자 ID는 영문자, 숫자, 특수문자(@$!%*?&.)만 포함해야 합니다.'
      })
  }).required(),
};

const FindIdRequestDTO = {
  summary: '아이디 찾기 요청',
  description: '인증 코드를 검증하고 사용자 아이디를 조회합니다.',
  tags: ['계정관리'],
  body: Joi.object({
    name: Joi.string().min(1).max(50).required()
      .description('사용자 이름')
      .messages({
        'string.empty': '이름은 필수입니다.',
        'string.min': '이름은 최소 1자 이상이어야 합니다.',
        'string.max': '이름은 최대 50자까지 가능합니다.'
      }),
    email: Joi.string().max(255).pattern(/^[^\s@]+@[^\s@]+\.[^\s@]+$/).required()
      .description('사용자 이메일')
      .messages({
        'string.empty': '이메일은 필수입니다.',
        'string.pattern.base': '유효한 이메일 형식이어야 합니다.',
        'string.max': '이메일은 최대 255자까지 가능합니다.'
      }),
    requestId: Joi.string().required()
      .description('인증 요청 ID')
      .messages({
        'string.empty': '인증 요청 ID는 필수입니다.'
      }),
    code: Joi.string().pattern(/^[A-Z0-9]{6}$/).required()
      .description('인증 코드 (6자리 영문 대문자 및 숫자)')
      .messages({
        'string.empty': '인증 코드는 필수입니다.',
        'string.pattern.base': '인증 코드는 6자리 영문 대문자 및 숫자로 구성되어야 합니다.'
      })
  }).required(),
};

const ResetPasswordRequestDTO = {
  summary: '비밀번호 재설정 요청',
  description: '인증 코드를 검증하고 비밀번호 재설정 링크를 이메일로 발송합니다.',
  tags: ['계정관리'],
  body: Joi.object({
    name: Joi.string().min(1).max(50).required()
      .description('사용자 이름')
      .messages({
        'string.empty': '이름은 필수입니다.',
        'string.min': '이름은 최소 1자 이상이어야 합니다.',
        'string.max': '이름은 최대 50자까지 가능합니다.'
      }),
    userId: Joi.string().min(6).max(255).required()
      .pattern(/^[A-Za-z0-9@$!%*?&.]+$/)
      .description('사용자 ID')
      .messages({
        'string.empty': '사용자 ID는 필수입니다.',
        'string.min': '사용자 ID는 최소 6자 이상이어야 합니다.',
        'string.max': '사용자 ID는 최대 255자까지 가능합니다.',
        'string.pattern.base': '사용자 ID는 영문자, 숫자, 특수문자(@$!%*?&.)만 포함해야 합니다.'
      }),
    requestId: Joi.string().required()
      .description('인증 요청 ID')
      .messages({
        'string.empty': '인증 요청 ID는 필수입니다.'
      }),
    code: Joi.string().pattern(/^[A-Z0-9]{6}$/).required()
      .description('인증 코드 (6자리 영문 대문자 및 숫자)')
      .messages({
        'string.empty': '인증 코드는 필수입니다.',
        'string.pattern.base': '인증 코드는 6자리 영문 대문자 및 숫자로 구성되어야 합니다.'
      })
  }).required(),
};

module.exports = {
  core: {
    SessionInfoRequestDTO,
    LoginRequestDTO,
    LogoutRequestDTO,
    RefreshRequestDTO,
    FreshRefreshRequestDTO,
    RefreshOKRequestDTO,
  },
  fcm: {
    FCMTokenRequestDTO,
    FCMTokenCreateRequestDTO,
    FCMTokenUpdateRequestDTO,
    FCMRequestDTO,
  },
  user: {
    UserInfoRequestDTO,
    UserInfoUpdateRequestDTO,
    UserWithDrawalRequestDTO,
    UserPasswordUpdateRequestDTO,
    PasswordCreateRequestDTO,
    PasswordResetRequestDTO,
  },
  setting: {
    UserAlarmSettingCreateRequestDTO,
    UserAlarmSettingRequestDTO,
  },
  account: {
    SendVerificationRequestDTO,
    FindIdRequestDTO,
    ResetPasswordRequestDTO,
  }
};