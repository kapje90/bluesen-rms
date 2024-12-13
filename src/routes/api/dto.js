const Joi = require("joi");

const AccessTokenDTO = {
  cookies: {
    access_token: { security: true, description: 'access token' }
  },
  headers: {
    'auth-delivery-method': {
      enum: {
        BROWSER: 'browser',
        API: 'api',
        WEBVIEW: 'webview'
      },
      description: 'jwt 사용처를 결정합니다. 이 헤더가 비어있으면 "browser"로 인식합니다.'
    }
  }
};

const CsrfAccessTokenDTO = {
  cookies: {
    access_token: { security: true, description: 'access token' }
  },
  headers: {
    'X-Csrf-Token': { security: true, description: 'csrf access token' },
    'auth-delivery-method': {
      enum: {
        BROWSER: 'browser',
        API: 'api',
        WEBVIEW: 'webview'
      },
      description: 'jwt 사용처를 결정합니다. 이 헤더가 비어있으면 "browser"로 인식합니다.'
    }
  },
};

const RefreshTokenDTO = {
  cookies: {
    refresh_token: { security: true, description: 'access token' }
  },
  headers: {
    'auth-delivery-method': {
      enum: {
        BROWSER: 'browser',
        API: 'api',
        WEBVIEW: 'webview'
      },
      description: 'jwt 사용처를 결정합니다. 이 헤더가 비어있으면 "browser"로 인식합니다.'
    }
  }
};

const CsrfRefreshTokenDTO = {
  cookies: {
    refresh_token: { security: true, description: 'access token' }
  },
  headers: {
    'X-Csrf-Token': { security: true, description: 'csrf access token' },
    'auth-delivery-method': {
      enum: {
        BROWSER: 'browser',
        API: 'api',
        WEBVIEW: 'webview'
      },
      description: 'jwt 사용처를 결정합니다. 이 헤더가 비어있으면 "browser"로 인식합니다.'
    }
  },
};

const DeviceSrnDTO = Joi.string().required().max(50).description('장치 일련번호');

// 요청 검증 미들웨어 응답
const _validationResponses = {
  400: {
    description: '요청 검증 실패',
    schema: Joi.object({
      state: Joi.string().required().default('error'),
      code: Joi.string().required(),
      msg: Joi.object({
        body: Joi.array().items(Joi.object({
          message: Joi.string().required(),
          path: Joi.array().items(Joi.string()).required()
        })),
        query: Joi.array().items(Joi.object({
          message: Joi.string().required(),
          path: Joi.array().items(Joi.string()).required()
        })),
        params: Joi.array().items(Joi.object({
          message: Joi.string().required(),
          path: Joi.array().items(Joi.string()).required()
        }))
      }).required()
    }).required()
      .meta({
        example: {
          'Invalid Schema': {
            value: {
              state: 'error',
              code: 'ERR_MDD_VLD_001',
              msg: {
                query: [
                  {
                    "message": "message",
                    "path": [
                      "target variable"
                    ]
                  }
                ]
              }
            }
          }
        }
      })
  }
};

const _jwtResponses = {
  401: {
    headers: {

    },
    description: '인증 실패',
    schema: Joi.object({
      state: Joi.string().required().default('error'),
      code: Joi.string().required(),
      msg: Joi.string().required()
    }).required()
      .meta({
        example: {
          'Authentication Required': {
            value: {
              state: 'error',
              code: 'ERR_MDD_JWT_001',
              msg: 'Authentication information is required.'
            }
          }
        }
      })
      .meta({
        example: {
          'Invalid Token': {
            value: {
              state: 'error',
              code: 'ERR_SRV_AUTH_013',
              msg: 'Invalid token'
            }
          }
        }
      })
      .meta({
        example: {
          'Session Hijacking': {
            value: {
              state: 'error',
              code: 'ERR_SRV_AUTH_005',
              msg: 'Session hijacking detected and logged out'
            }
          }
        }
      })
  },
  403: {
    description: '권한 없음',
    schema: Joi.object({
      state: Joi.string().required().default('error'),
      code: Joi.string().required(),
      msg: Joi.string().required()
    }).required()
      .meta({
        example: {
          'Invalid Session': {
            value: {
              state: 'error',
              code: 'ERR_SRV_AUTH_004',
              msg: 'Invalid session'
            }
          }
        }
      })
      .meta({
        example: {
          'No Permission': {
            value: {
              state: 'error',
              code: 'ERR_SRV_AUTH_018',
              msg: 'Request is prohibited because you do not have permission'
            }
          }
        }
      })
  },
  500: {
    description: '서버 에러',
    schema: Joi.object({
      state: Joi.string().required().default('error'),
      code: Joi.string().required(),
      msg: Joi.string().required()
    }).required()
      .meta({
        example: {
          'Server Config Error': {
            value: {
              state: 'error',
              code: 'ERR_MDD_JWT_002',
              msg: "The server's initial settings are less than or have been mishandled."
            }
          }
        }
      })
      .meta({
        example: {
          'Session Creation Failed': {
            value: {
              state: 'error',
              code: 'ERR_SRV_AUTH_003',
              msg: 'Failed to create session'
            }
          }
        }
      })
  }
};

const createSimpleTokenDTO = (name) => {
  const cookies = {}
  cookies[name] = { 
    security: true, 
    description: 'simple token'
  }
  return {
    cookies,
    headers: {
      'auth-delivery-method': {
        enum: {
          BROWSER: 'browser',
          API: 'api',
          WEBVIEW: 'webview'
        },
        description: 'jwt 사용처를 결정합니다. 이 헤더가 비어있으면 "browser"로 인식합니다.'
      }
    }
  }
}

const createCsrfSimpleTokenDTO = (name) => {
  const cookies = {}
  cookies[name] = { 
    security: true, 
    description: 'simple token'
  }
  return {
    cookies,
    headers: {
      'auth-delivery-method': {
        enum: {
          BROWSER: 'browser',
          API: 'api',
          WEBVIEW: 'webview'
        },
        description: 'jwt 사용처를 결정합니다. 이 헤더가 비어있으면 "browser"로 인식합니다.'
      },
      'X-Simple-Csrf-Token': { security: true, description: 'csrf simple token' },
    }
  }
}

module.exports = {
  AccessTokenDTO,
  CsrfAccessTokenDTO,
  RefreshTokenDTO,
  CsrfRefreshTokenDTO,
  DeviceSrnDTO,
  createSimpleTokenDTO,
  createCsrfSimpleTokenDTO,
};