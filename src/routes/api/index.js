const express = require('express');
const router = express.Router();

const { validateSchema } =require('../../middleware/validate')

const authRouter = require('./auth');
const devicesRouter = require('./devices');
const usersRouter = require('./users')
const settingsRouter = require('./settings')

router.get('/ping',
  validateSchema({
    summary: '네트워크 상태 조회',
    responses: {
      200: {
        description: '언제나 pong 응답',
        schema: require('joi').string().required().default('pong')
      }
    }
  }),
  (req, res) => {
    res.status(200).send('pong');
  });

router.use('/auth', authRouter);
router.use('/devices', devicesRouter);
router.use('/users', usersRouter);
router.use('/settings', settingsRouter);

module.exports = router;