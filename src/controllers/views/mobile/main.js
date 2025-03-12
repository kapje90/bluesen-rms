const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');
const AlarmService = require('../../../core/service/alarm');

module.exports = wrapAsyncDBController(async (req, res) => {
  const alarmService = new AlarmService(req.dbConn);
  const alarmCount = await alarmService.getAlarmCount(req.user.id);
  res.render('pages/mobile/index', {
    showTopHeader: false,
    bottomTabbarTargetOn: 'main',
    alarmCount,
  });
}, false);