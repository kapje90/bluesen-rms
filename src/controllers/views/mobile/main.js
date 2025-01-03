const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');
const AlarmService = require('../../../core/service/alarm');
const FilterSettingRepository = require('../../../core/repository/filterSetting');

module.exports = wrapAsyncDBController(async (req, res) => {
  const alarmService = new AlarmService(req.dbConn);
  const alarmCount = await alarmService.getAlarmCount(req.user.id);
  const filterSettingRep = new FilterSettingRepository(req.dbConn);
  const alarmQuery = await filterSettingRep.findJsonByPrimaryKey(req.user.founder, 'mobile', '/m/alarm');
  res.render('pages/mobile/index', {
    showTopHeader: false,
    bottomTabbarTargetOn: 'main',
    alarmCount,
    alarmQuery,
  });
});