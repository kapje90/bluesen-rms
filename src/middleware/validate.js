const express = require('express');
const Joi = require('joi');
const logger = require('../../logger');
const errors = require('../utils/response/errors');

/**
 * 
 * @typedef {Object} SchemaOptions
 * @property {string} [specId='default']
 * @property {string} [summary]
 * @property {string} [description]
 * @property {Array<string>} [tags]
 * @property {Joi.ObjectSchema} [body]
 * @property {Joi.ObjectSchema} [params]
 * @property {Joi.ObjectSchema} [query]
 * @property {Object<string, {description: string, security: boolean|undefined}>} [headers]
 * @property {Object<string, {description: string, security: boolean|undefined}>} [cookies]
 * @property {Array<Object>} [security]
 * @property {Object<number, {description: string, schema: Joi.ObjectSchema}>} [responses]
 */

/**
* @param {SchemaOptions} [options]
*/
const validateSchema = (options = {}) => {
  const defaultOptions = {
    specId: 'default',
    summary: '',
    description: '',
    tags: [],
    body: null,
    params: null,
    query: null,
    headers: {},
    cookies: {},
    security: [],
    responses: {
      200: {
        description: 'Success', schema: Joi.object({
          state: Joi.string().required().default('success'),
          code: Joi.string().required(),
          data: Joi.any(),
        }).required()
      },
      400: {
        description: 'Bad Request', schema: Joi.object({
          state: Joi.string().required().default('error'),
          code: Joi.string().required().default('ERR_MDD_VLD_001'),
          msg: Joi.any(),
        }).required()
      },
      500: {
        description: 'Server Error', schema: Joi.object({
          state: Joi.string().required().default('error'),
          code: Joi.string().required().default('ERR_MDD_VLD_001'),
          msg: Joi.any(),
        }).required()
      }
    }
  };

  const mergedOptions = { ...defaultOptions, ...options };

  const processSecuritySchemas = (headers = {}, cookies = {}) => {
    const securitySchemas = {};
    const securities = [];

    Object.entries({ ...headers, ...cookies }).forEach(([key, value]) => {
      if (value?.security) {
        const schemaName = `${key}Auth`;
        const isHeader = key in headers;

        securitySchemas[schemaName] = {
          type: 'apiKey',
          in: isHeader ? 'header' : 'cookie',
          name: key,
          description: value.description || `Authentication via ${key}`
        };

        securities.push({ [schemaName]: [] });
      }
    });

    return { securitySchemas, securities };
  };

  const { securitySchemas, securities } = processSecuritySchemas(
    mergedOptions.headers,
    mergedOptions.cookies
  );
  const { body, params, query, ...metadataOptions } = mergedOptions;

  const middleware = (req, res, next) => {
    const validationResults = {};
    const schemaMap = { body, params, query };

    for (const [key, schema] of Object.entries(schemaMap)) {
      if (schema) {
        const { error, value } = schema.validate(req[key], { abortEarly: false });
        if (error) {
          validationResults[key] = error.details.map(detail => ({
            message: detail.message,
            path: detail.path,
          }));
        }
        else {
          req[key] = value;
        }
      }
    }

    if (Object.keys(validationResults).length > 0) {
      logger.error("ERR_MDD_VLD_001", {
        url: req.originalUrl,
        method: req.method,
        validationResults: validationResults,
        body: req.body,
        params: req.params,
        query: req.query
      });
      return next(new errors.BadRequestError(
        "ERR_MDD_VLD_001",
        validationResults
      ));
    }

    next();
  };

  middleware._schemaMetadata = {
    ...metadataOptions,
    schema: { body, params, query },
    headers: mergedOptions.headers,
    cookies: mergedOptions.cookies,
    responses: {
      ...defaultOptions.responses,
      ...mergedOptions.responses
    },
    security: [...securities, ...mergedOptions.security],
    securitySchemas,
    path: null,
    method: null,
  };

  return middleware;
};

const joiToOpenApi = (joiSchema) => {
  const describe = joiSchema.describe();
  return convertDescription(describe);
};

const processRulesByType = (rule, desc, schema) => {
  const type = desc.type;

  switch (rule.name) {
    // 길이/크기 관련 규칙
    case 'min':
      switch (type) {
        case 'string':
          schema.minLength = rule.args.limit;
          break;
        case 'number':
        case 'integer':
          schema.minimum = rule.args.limit;
          break;
        case 'array':
          schema.minItems = rule.args.limit;
          break;
        case 'object':
          schema.minProperties = rule.args.limit;
          break;
      }
      break;

    case 'max':
      switch (type) {
        case 'string':
          schema.maxLength = rule.args.limit;
          break;
        case 'number':
        case 'integer':
          schema.maximum = rule.args.limit;
          break;
        case 'array':
          schema.maxItems = rule.args.limit;
          break;
        case 'object':
          schema.maxProperties = rule.args.limit;
          break;
      }
      break;

    // 문자열 전용 규칙
    case 'pattern':
      if (type === 'string') {
        schema.pattern = rule.args.regex.source;
      }
      break;
    case 'email':
      if (type === 'string') schema.format = 'email';
      break;
    case 'uri':
      if (type === 'string') schema.format = 'uri';
      break;

    // 숫자 전용 규칙
    case 'integer':
      if (type === 'number') schema.type = 'integer';
      break;
    case 'greater':
      if (['number', 'integer'].includes(type)) {
        schema.exclusiveMinimum = rule.args.limit;
      }
      break;
    case 'less':
      if (['number', 'integer'].includes(type)) {
        schema.exclusiveMaximum = rule.args.limit;
      }
      break;
    case 'precision':
      if (['number', 'integer'].includes(type)) {
        schema.format = `float-${rule.args.limit}`;
      }
      break;
    case 'sign':
      switch (rule.args.sign) {
        case 'positive':
          schema.maximum = 1;
          schema.exclusiveMinimum = true;
          break;
        case 'negative':
          schema.maximum = -1;
          schema.exclusiveMaximum = true;
          break;
      }

    // 배열 전용 규칙
    case 'unique':
      if (type === 'array') schema.uniqueItems = true;
      break;
    case 'length':
      if (type === 'array') {
        schema.minItems = rule.args.limit;
        schema.maxItems = rule.args.limit;
      } else if (type === 'string') {
        schema.minLength = rule.args.limit;
        schema.maxLength = rule.args.limit;
      }
      break;

    // 공통 규칙
    case 'required':
      schema.required = true;
      break;
  }
};

const convertDescription = (desc) => {
  const schema = { default: desc.flags?.default };

  // 기본 타입 설정
  switch (desc.type) {
    case 'date':
      schema.type = 'string';
      schema.format = 'date-time';
      break;
    case 'any':
      schema.oneOf = [
        { type: 'string' },
        { type: 'number' },
        { type: 'integer' },
        { type: 'boolean' },
        { type: 'array' },
        { type: 'object' }
      ];
      break;
    default:
      schema.type = desc.type;
  }

  // 필수값 처리
  if (desc.flags?.presence === 'required') {
    schema.required = true;
  }

  // alternatives 처리
  if (desc.type === 'alternatives') {
    delete schema.type;
    schema.oneOf = desc.matches.map(match => convertDescription(match.schema));
  }

  // 규칙 처리
  if (desc.rules) {
    desc.rules.forEach(rule => processRulesByType(rule, desc, schema));
  }

  // 배열 아이템 처리
  if (desc.items) {
    schema.items = desc.items.map(item => convertDescription(item));
  }

  // 객체 속성 처리
  if (desc.keys) {
    schema.properties = {};
    schema.required = [];

    Object.entries(desc.keys).forEach(([key, value]) => {
      schema.properties[key] = convertDescription(value);
      if (value.flags?.presence === 'required') {
        schema.required.push(key);
      }
    });

    if (schema.required.length === 0) {
      delete schema.required;
    }
  }

  // valid/invalid 값 처리
  if (desc.allow && desc.allow.length > 0) {
    schema.enum = desc.allow.map(item => item?.value ?? item);
  }

  // mode 처리
  if (desc.flags?.mode) {
    schema['x-mode'] = desc.flags.mode;
  }

  return schema;
};


/**
 * @typedef {Object} OpenApiOptions
 * @property {string} [title] - API title
 * @property {string} [version] - API version
 * @property {string} [description] - API description
 * @property {Array<Object>} [tags] - API tags
 * @property {Array<{url: string, description: string}>} [servers] - servers
 * @property {string} [specId='default'] - Specification ID
 */

/**
 * @param {express.Express | express.Router} router
 * @param {OpenApiOptions} [options]
 */
const generateOpenApiSpec = (routerOrApp, options = {}) => {
  const defaultOptions = {
    title: 'API Documentation',
    version: '1.0.0',
    description: '',
    tags: [],
    specId: 'default',
    servers: [],
  };

  const mergedOptions = { ...defaultOptions, ...options };

  const spec = {
    openapi: '3.0.3',
    info: {
      title: mergedOptions.title,
      version: mergedOptions.version,
      description: mergedOptions.description,
    },
    servers: mergedOptions.servers,
    paths: {},
    components: {
      securitySchemes: {}
    },
    tags: mergedOptions.tags,
  };

  const stack = routerOrApp._router ? routerOrApp._router.stack : routerOrApp.stack;

  const processRoute = (path, route, method) => {
    const middleware = route.stack.find(
      handler => handler.handle?._schemaMetadata?.specId === mergedOptions.specId
        && handler.method === method
    );

    if (!middleware?.handle._schemaMetadata) return;

    const metadata = middleware.handle._schemaMetadata;
    metadata.path = path;
    metadata.method = method;

    spec.paths[path] = spec.paths[path] || {};
    spec.paths[path][method] = {
      summary: metadata.summary,
      description: metadata.description,
      parameters: [],
      tags: metadata.tags,
      responses: {}  // 빈 객체로 초기화
    };

    // 요청 파라미터 처리
    Object.entries(metadata.schema).forEach(([location, schema]) => {
      if (!schema) return;

      const openApiSchema = joiToOpenApi(schema);
      if (location === 'body') {
        spec.paths[path][method].requestBody = {
          description: schema.describe().flags?.description ?? '',
          content: {
            'application/json': { schema: openApiSchema }
          },
          required: openApiSchema.required
        };
      } else {
        Object.entries(openApiSchema.properties || {}).forEach(([name, propSchema]) => {
          spec.paths[path][method].parameters.push({
            name,
            in: location === 'params' ? 'path' : location,
            description: schema.describe().keys?.[name]?.flags?.description ?? '',
            schema: propSchema,
            required: propSchema.required
          });
        });
      }
    });

    // 헤더와 쿠키 정보 추가
    if (metadata.headers) {
      Object.entries(metadata.headers).forEach(([name, config]) => {
        if (!config.security) {
          spec.paths[path][method].parameters.push({
            name,
            in: 'header',
            description: config.description,
            schema: { type: 'string', enum: config.enum }
          });
        }
      });
    }

    if (metadata.cookies) {
      Object.entries(metadata.cookies).forEach(([name, config]) => {
        if (!config.security) {
          spec.paths[path][method].parameters.push({
            name,
            in: 'cookie',
            description: config.description,
            schema: { type: 'string', enum: config.enum }
          });
        }
      });
    }

    // security 스키마 처리
    if (metadata.securitySchemas) {
      Object.assign(spec.components.securitySchemes, metadata.securitySchemas);
    }

    if (metadata.security?.length > 0) {
      spec.paths[path][method].security = metadata.security;
    }

    // 응답 스키마 처리
    if (metadata.responses) {
      Object.entries(metadata.responses).forEach(([status, response]) => {
        const convertedSchema = response.schema ? joiToOpenApi(response.schema) : undefined;

        spec.paths[path][method].responses[status] = {
          description: response.description,
          content: response.schema ? {
            'application/json': {
              schema: convertedSchema,
              examples: convertedSchema.examples || {}
            }
          } : undefined,
          headers: response.headers ? Object.fromEntries(
            Object.entries(response.headers).map(([name, header]) => [
              name,
              {
                description: header.description,
                schema: header.schema ? joiToOpenApi(header.schema) : undefined
              }
            ])
          ) : undefined
        };
      });
    }
  };

  // 재귀적으로 중첩된 라우터 처리
  const processStack = (stack, basePath = '') => {
    stack.forEach(layer => {
      if (layer.route) {
        let fullPath = basePath + layer.route.path;
        fullPath = fullPath
          .replace(/\(\?=\\\/\|\$\)/g, '')
          .replace(/\(\?=\/\|\$\)/g, '')
          .replace(/\?/g, '')
          .replace(/\^|\$/g, '')
          .replace(/\\\//g, '/')
          .replace(/\/\//g, '/')
          .replace(/\(=\/\|\)/g, '')
          .replace(/:([^\/]+)/g, '{$1}');

        // 모든 HTTP 메소드 처리
        Object.keys(layer.route.methods).forEach(method => {
          // 각 메소드에 대한 미들웨어 찾기
          const middleware = layer.route.stack.find(
            handler => handler.handle?._schemaMetadata?.specId === mergedOptions.specId
              && handler.method === method
          );

          if (middleware?.handle._schemaMetadata) {
            processRoute(fullPath, layer.route, method);
          }
        });
      } else if (layer.name === 'router') {
        let newBasePath = layer.regexp.toString() === '/^\\/?(?=\\/|$)/'
          ? basePath
          : basePath + layer.regexp.source
            .replace(/\(\?=\\\/\|\$\)/g, '')
            .replace(/\(\?=\/\|\$\)/g, '')
            .replace(/\?/g, '')
            .replace(/\^|\$/g, '')
            .replace(/\\\//g, '/')
            .replace(/\/\//g, '/')
            .replace(/\(=\/\|\)/g, '')
            .replace(/:([^\/]+)/g, '{$1}');

        processStack(layer.handle.stack, newBasePath);
      }
    });
  };

  processStack(stack);
  return spec;
};

module.exports = {
  validateSchema,
  generateOpenApiSpec
};