const config = require('../../../../config');
const express = require('express');
const router = express.Router();

const SettingsDTO = require('./dto');

const { validateSchema } = require('../../../middleware/validate');
const { requireAccessToken } = require('../../../middleware/jwt');
const SettingsControllers = require('../../../controllers/settings');

const alarmSettingMiddleware = requireAccessToken({
  permissions: ['ALARM_SETTINGS']
});
const csrfAlarmSettingMiddleware = requireAccessToken({
  csrf: true,
  permissions: ['ALARM_SETTINGS']
});

router.route('/alarm/levels')
  .get(
    alarmSettingMiddleware,
    validateSchema(SettingsDTO.alarmlevel.SettingsAlarmInfoRequestDTO),
    SettingsControllers.alarmLevel.levelInfo
  )
  .patch(
    csrfAlarmSettingMiddleware,
    validateSchema(SettingsDTO.alarmlevel.SettingsAlarmInfoPatchRequestDTO),
    SettingsControllers.alarmLevel.updateLevel
  );

router.post(
  '/alarm/levels/reset',
  csrfAlarmSettingMiddleware,
  validateSchema(SettingsDTO.alarmlevel.SettingsAlarmInfoResetRequestDTO),
  SettingsControllers.alarmLevel.resetLevel
);

router.get(
  '/alarm/sounds',
  alarmSettingMiddleware,
  validateSchema(SettingsDTO.alarmlevel.SettingsAlarmSoundsInfoRequestDTO),
  SettingsControllers.alarmLevel.soundInfo
);

router.get(
  '/alarm/colors',
  alarmSettingMiddleware,
  validateSchema(SettingsDTO.alarmlevel.SettingsAlarmColorInfoRequestDTO),
  SettingsControllers.alarmLevel.colorInfo
);



module.exports = router;