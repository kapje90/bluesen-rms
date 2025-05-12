const config = require('../../../../config');

const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');
const RmsDeviceRepository = require('../../../core/repository/device');
const RmsRolesRepository = require('../../../core/repository/roles');
const RmsAlarmLevelRepository = require('../../../core/repository/alarmLevel');
const RmsAlarmItemsRepository = require('../../../core/repository/alarmItems');
const RmsAlarmTypeRepository = require('../../../core/repository/alarmType');
const AlarmService = require('../../../core/service/alarm');
const DeviceService = require('../../../core/service/device');

const onem2m = require('../../../utils/onem2m');
const bluesen = require('../../../utils/bluesen');
const { dateUtil } = require('../../../utils/data');

const _createADSController = (pageName) => {
  return wrapAsyncDBController(async (req, res, next) => {
    const { deviceSrn } = req.params;
    const deviceRep = new RmsDeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrnAndUIdx(deviceSrn, req.user.id);

    if (device?.type_name !== 'ADS') return next();

    const other = {};
    if (pageName === 'tendency') {

    }
    else if (pageName === 'setting') {
      let { page = 1, pageSize = 10 } = req.query;
      page = Number(page);
      pageSize = Number(pageSize);

      other.alarmItems = RmsAlarmItemsRepository.list;
      other.alarmItemToData = RmsAlarmItemsRepository.nameToData;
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

    return res.render(`pages/mobile/list/ADS/${pageName}`, {
      title: device.address,
      // backUrl: `/m/list/ADS`,
      device,
      menuActive: pageName,
      ...other,
    });
  }, false);
};

const ListByADS = wrapAsyncDBController(async (req, res) => {
  const deviceService = new DeviceService(req.dbConn);
  const { deviceList, cityList } = await deviceService.getDeviceListWithUtils(
    req.user.id, 'ADS'
  );

  res.render('pages/mobile/list/index', {
    deviceList,
    cityList,
    title: 'ADS',
    showTopHeaderRight: false,
    bottomTabbarTargetOn: 'main',
    backUrl: '/m/main'
  });
});

const ADS = {
  index: _createADSController('index'),
  pipeline: _createADSController('pipeline'),
  control: _createADSController('control'),
  tendency: _createADSController('tendency'),
  history: _createADSController('history'),
  setting: _createADSController('setting'),
};

const _createUCXController = (pageName) => {
  return wrapAsyncDBController(async (req, res, next) => {
    const { deviceSrn } = req.params;
    const deviceRep = new RmsDeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrnAndUIdx(deviceSrn, req.user.id);

    if (device?.type_name !== 'UCX') return next();

    const other = {};
    if (pageName === 'tendency') {

    }
    else if (pageName === 'setting') {
      let { page = 1, pageSize = 10 } = req.query;
      page = Number(page);
      pageSize = Number(pageSize);

      other.alarmItems = RmsAlarmItemsRepository.list;
      other.alarmItemToData = RmsAlarmItemsRepository.nameToData;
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

    return res.render(`pages/mobile/list/ADS/${pageName}`, {
      title: device.address,
      // backUrl: `/m/list/ADS`,
      device,
      menuActive: pageName,
      ...other,
    });
  }, false);
};

const ListByUCX = wrapAsyncDBController(async (req, res) => {
  const deviceService = new DeviceService(req.dbConn);
  const { deviceList, cityList } = await deviceService.getDeviceListWithUtils(
    req.user.id, 'UCX'
  );

  res.render('pages/mobile/list/index', {
    deviceList,
    cityList,
    title: 'UCX',
    showTopHeaderRight: false,
    bottomTabbarTargetOn: 'main',
    backUrl: '/m/main'
  });
});
const UCX = {
  index: _createUCXController('index'),
  control: _createUCXController('control'),
  tendency: _createUCXController('tendency'),
  history: _createUCXController('history'),
  setting: _createUCXController('setting'),
};

const ListByP2 = wrapAsyncDBController(async (req, res) => {
  const deviceService = new DeviceService(req.dbConn);
  const { deviceList, cityList } = await deviceService.getDeviceListWithUtils(
    req.user.id, 'P2'
  );

  res.render('pages/mobile/list/index', {
    deviceList,
    cityList,
    title: 'P2',
    showTopHeaderRight: false,
    bottomTabbarTargetOn: 'main',
    backUrl: '/m/main'
  });
});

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
  ListByADS,
  ADS,
  ListByUCX,
  UCX,
  ListByP2,
  ListByP3,
};
