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

const _createP3Controller = (pageName) => {
  return wrapAsyncDBController(async (req, res, next) => {
    const { deviceSrn } = req.params;
    const deviceRep = new RmsDeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrnAndUIdx(deviceSrn, req.user.id);

    if (device?.type_name !== 'P3') return next();

    const other = {};
    if (pageName === 'tendency') {

    }
    else if (pageName === 'setting') {
      let { page = 1, pageSize = 10 } = req.query;
      page = Number(page);
      pageSize = Number(pageSize);

      other.alarmItems = RmsAlarmItemsRepository.P3.list;
      other.alarmItemToData = RmsAlarmItemsRepository.P3.nameToData;
      other.alarmLevel = RmsAlarmLevelRepository.list;
      other.alarmType = RmsAlarmTypeRepository.list;

      const settings = await AlarmService.findSettings(deviceSrn);
      const ofset = (page - 1) * 10;
      const items = await onem2m.getDataByTempGroup(req.user.id, settings.slice(ofset, ofset + pageSize));
      other.alarmSettings = {
        totalPages: parseInt((settings.length - 1) / pageSize) + 1,
        page,
        pageSize,
        items: items.err ? [] : items
      };
    }
    else if (pageName === 'history') {
      const start = new Date();
      start.setDate(start.getDate() - config.const.DEFAULT_ALARM_DATE_RANGE);
      start.setHours(0, 0, 0, 0);
      const alarmHistory = await new AlarmService(req.dbConn).findMonitorsByOptions2(
        [deviceSrn],
        {
          startMonth: start,
          alarmStatus: [0, 1, 2],
        }
      );
      const alarmList = alarmHistory.data;
      other.monitors = alarmList;
      other.alarmLevelToData = RmsAlarmLevelRepository.levelToData;
    }
    else if (pageName === 'control') {
      other.isSuperAdmin = RmsRolesRepository.SUPER_ADMIN_IDX === (await req.user.data).r_idx;
    }

    return res.render(`pages/mobile/list/P3/${pageName}`, {
      title: device.address,
      device,
      menuActive: pageName,
      ...other,
    });
  }, false);
};

const ListByP3 = wrapAsyncDBController(async (req, res) => {
  const deviceService = new DeviceService(req.dbConn);
  const { deviceList, cityList } = await deviceService.getDeviceListWithUtils(
    req.user.id, 'P3'
  );

  res.render('pages/mobile/list/UCX', {
    deviceList,
    cityList,
    title: 'P3',
    showTopHeaderRight: false,
    bottomTabbarTargetOn: 'main',
    backUrl: '/m/main',
    KAKAO_MAP_API_KEY: config.KAKAO_MAP_API_KEY,
  });
});

const P3 = {
  index: _createP3Controller('index'),
  control: _createP3Controller('control'),
  tendency: _createP3Controller('tendency'),
  history: _createP3Controller('history'),
  setting: _createP3Controller('setting'),
};

module.exports = {
  ListByP3,
  P3,
}