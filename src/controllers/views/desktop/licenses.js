const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');

const RmsAlarmSoundRepository = require('../../../core/repository/alarmSound');

module.exports = wrapAsyncDBController(async (req, res, next) => {
  const sounds = [];
  RmsAlarmSoundRepository.list.forEach(v => {
    sounds.push({
      author: v.licenseJSON.author,
      name: v.name,
      HTML: v.licenseJSON.attribution_html,
      resourceUrl: v.url
    });
  });

  return res.render('pages/desktop/licenses', {
    sounds,
  });
});