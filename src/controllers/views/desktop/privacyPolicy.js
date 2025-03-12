const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');

const RmsPrivacyPolicyRepository = require('../../../core/repository/privacyPolicy');

module.exports = wrapAsyncDBController(async (req, res, next) => {
  const { version } = req.params;

  const privacyPolicyRep = new RmsPrivacyPolicyRepository(req.dbConn);
  const versions = await privacyPolicyRep.findVersionList();

  let privacyPolicy = null;
  try {
    if (version === 'latest') {
      privacyPolicy = await privacyPolicyRep.findLastVersion();
    }
    else {
      privacyPolicy = await privacyPolicyRep.findOneWithVersion(version);
    }
  } catch { }

  if (!privacyPolicy) return next();

  return res.render('pages/desktop/privacy-policy', {
    version: privacyPolicy.version,
    html: privacyPolicy.html,
    versions
  });
}, false);