const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');
const AlarmService = require('../../../core/service/alarm');
const UserSettingRepository = require('../../../core/repository/userSetting');

module.exports = wrapAsyncDBController(async (req, res) => {
  const alarmService = new AlarmService(req.dbConn);
  const alarmCount = await alarmService.getAlarmCount(req.user.id);
  const userSettingRep = new UserSettingRepository(req.dbConn);
  const alarmQuery = await userSettingRep.findJsonByPrimaryKey(req.user.id, 'alarm');
  res.render('pages/mobile/index', {
    showTopHeader: false,
    bottomTabbarTargetOn: 'main',
    alarmCount,
    alarmQuery,
  });
});