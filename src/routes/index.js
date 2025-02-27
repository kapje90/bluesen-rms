const config = require('../../config');
const express = require('express');
const swaggerUi = require('swagger-ui-express');
const { generateOpenApiSpec } = require('../middleware/validate');

const router = express.Router();

const { customExpressJSON } = require('../middleware/json');
const errorHandlers = require('../middleware/errorHandlers');

const getSwaggerHandler = () => {
  const specs = generateOpenApiSpec(apiRouter, {
    title: 'Bluesen Remote Manage System API Docs',
    version: config.version,
    servers: [{ url: '/api', description: 'API Server' }],
  });

  return [
    swaggerUi.serve,
    swaggerUi.setup(specs),
  ];
};

const apiRouter = require('./api');
const viewsRouter = require('./views');

apiRouter.use(errorHandlers.apiErrorHandlers.errorHandler);
viewsRouter.use(errorHandlers.viewsErrorHandlers.errorHandler);

if (config.runEnv === 'development') {
  router.use('/docs', getSwaggerHandler());
}

router.use(
  '/api',
  customExpressJSON, // json 파싱 미들웨어(api에서만 사용)
  apiRouter,
  errorHandlers.apiErrorHandlers.notFoundHandler
);
router.use('/', viewsRouter, errorHandlers.viewsErrorHandlers.notFoundHandler);

module.exports = router;