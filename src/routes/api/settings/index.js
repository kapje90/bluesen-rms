const config = require('../../../../config');
const express = require('express');
const router = express.Router();

const SettingDTO = require('./dto');

const { validateSchema } = require('../../../middleware/validate');
const { requireAccessToken } = require('../../../middleware/jwt');
const SettingsControllers = require('../../../controllers/settings');

const csrfMiddleware = requireAccessToken({
  csrf: true,
});

router.route('/filter')
  .get(
    requireAccessToken(),
    validateSchema(SettingDTO.filter.FilterSettingRequestDTO),
    SettingsControllers.filter.getFilter,
  )
  .post(
    csrfMiddleware,
    validateSchema(SettingDTO.filter.FilterSettingCreateRequestDTO),
    SettingsControllers.filter.createFilter,
  );



module.exports = router;