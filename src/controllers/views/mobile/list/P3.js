const config = require('../../../../../config');

const { wrapAsyncDBController } = require('../../../../middleware/asyncWrapper');
const RmsDeviceRepository = require('../../../../core/repository/device');
const RmsRolesRepository = require('../../../../core/repository/roles');
const RmsAlarmLevelRepository = require('../../../../core/repository/alarmLevel');
const RmsAlarmItemsRepository = require('../../../../core/repository/alarmItems');
const RmsAlarmTypeRepository = require('../../../../core/repository/alarmType');
const AlarmService = require('../../../../core/service/alarm');
const DeviceService = require('../../../../core/service/device');

const onem2m = require('../../../../utils/onem2m');

const ListByP3 = wrapAsyncDBController(async (req, res) => {
  const deviceService = new DeviceService(req.dbConn);
  const { deviceList, cityList } = await deviceService.getDeviceListWithUtils(
    req.user.id, 'P3'
  );

  res.render('pages/mobile/list/index', {
    deviceList,
    cityList,
    title: 'P3',
    showTopHeaderRight: false,
    bottomTabbarTargetOn: 'main',
    backUrl: '/m/main'
  });
});

module.exports = {
  ListByP3,
}