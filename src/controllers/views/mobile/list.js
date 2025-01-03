const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');
const RmsDeviceRepository = require('../../../core/repository/device');
const RmsRolesRepository = require('../../../core/repository/roles');
const RmsAlarmLevelRepository = require('../../../core/repository/alarmLevel');
const RmsAlarmItemsRepository = require('../../../core/repository/alarmItems');
const RmsAlarmTypeRepository = require('../../../core/repository/alarmType');
const AlarmService = require('../../../core/service/alarm');
const DeviceService = require('../../../core/service/device');
const FilterSettingRepository = require('../../../core/repository/filterSetting');

const onem2m = require('../../../utils/onem2m');
const bluesen = require('../../../utils/bluesen');
const { dateUtil } = require('../../../utils/data');

const SUPERADMIN_ROLE_IDX = RmsRolesRepository.nameToIdx['SUPER_ADMIN'] ?? 1;

const _createADSController = (pageName) => {
  return wrapAsyncDBController(async (req, res, next) => {
    const { deviceSrn } = req.params;
    const deviceRep = new RmsDeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrnAndUIdx(deviceSrn, req.user.id);

    if (device?.type_name !== 'ADS') return next();

    const other = {};
    if (pageName === 'tendency') {
      const oneDayAgoISOString = onem2m.stringfyDateTime(dateUtil.getTodayDate());
      const query = `${device.srn}/AI`;
      const result = await onem2m.core.get(query, { rcn: 4, ty: 4, ms: oneDayAgoISOString });
      const cinList = result?.["m2m:rsp"]?.["m2m:cin"] || [];
      const conList = cinList.map(value => {
        const lt = onem2m.parseDateTime(value.lt);
        try {
          return {
            lt,
            data: bluesen.parseAnalogHexString(value.con, bluesen.ADS.define.ValidateSchema.AI.rawSchema)
          };
        }
        catch (err) {
          console.error([value.con, err]);
          return { lt, data: {} };
        }
      });
      other.conList = conList;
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
      const monitors = await new AlarmService(req.dbConn).findMonitorsByOptions2(
        [deviceSrn],
        { startMonth: `2000-01-01T00:00:00Z` }
      );
      other.pageNavigation = {
        start: monitors.start,
        end: monitors.end,
        page: monitors.page,
        pageSize: monitors.pageSize,
        totalPages: monitors.totalPages,
      };
      other.monitors = monitors.data;
      other.alarmLevelToData = RmsAlarmLevelRepository.levelToData;
    }
    else if (pageName === 'control') {
      other.isSuperAdmin = SUPERADMIN_ROLE_IDX === (await req.user.data).r_idx;
    }


    const filterSettingRep = new FilterSettingRepository(req.dbConn);
    const alarmQuery = await filterSettingRep.findJsonByPrimaryKey(req.user.founder, 'mobile', '/m/alarm');
    other.alarmQuery = alarmQuery;

    return res.render(`pages/mobile/list/ADS/${pageName}`, {
      title: device.address,
      // backUrl: `/m/list/ADS`,
      device,
      menuActive: pageName,
      ...other,
    });
  });
};

const ListByADS = wrapAsyncDBController(async (req, res) => {
  const deviceService = new DeviceService(req.dbConn);
  const { deviceList, cityList } = await deviceService.getDeviceListWithUtils(req.user.id);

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

module.exports = {
  ListByADS,
  ADS,
};