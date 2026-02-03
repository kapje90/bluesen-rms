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

const _createSWFController = (pageName) => {
  return wrapAsyncDBController(async (req, res, next) => {
    const { deviceSrn } = req.params;
    const deviceRep = new RmsDeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrnAndUIdx(deviceSrn, req.user.id);

    // 디버깅: device 정보 확인
    if (!device) {
      console.error(`[SWF Mobile Controller] Device not found: ${deviceSrn}, user: ${req.user.id}`);
      const errors = require('../../../../utils/response/errors');
      throw new errors.NotFoundError();
    }

    // SRN 기반 타입 보정: SRN이 'SWF-'로 시작하면 type_name을 'SWF'로 강제 설정
    if (device.srn && device.srn.startsWith('SWF-')) {
      device.type_name = 'SWF';
    }

    if (device.type_name !== 'SWF') {
      console.warn(`[SWF Mobile Controller] Device type mismatch: ${deviceSrn}, type_name: ${device.type_name}, expected: SWF`);
      const errors = require('../../../../utils/response/errors');
      throw new errors.NotFoundError();
    }
    // extra_json 파싱 처리
    if (typeof device.extra_json === 'string') {
      try {
        device.extra_json = JSON.parse(device.extra_json);
      } catch {
        device.extra_json = {};
      }
    } else if (!device.extra_json || typeof device.extra_json !== 'object') {
      device.extra_json = {};
    }

    // 장비 별칭 추출 (우선순위: extra_json.device_name > address > srn)
    let deviceDisplayName = device.srn; // 기본값: SRN
    if (device.extra_json?.device_name && typeof device.extra_json.device_name === 'string' && device.extra_json.device_name.trim()) {
      deviceDisplayName = device.extra_json.device_name.trim();
    } else if (device.address && typeof device.address === 'string' && device.address.trim()) {
      deviceDisplayName = device.address.trim();
    }

    const other = {};
    if (pageName === 'tendency') {

    }
    else if (pageName === 'setting') {
      let { page = 1, pageSize = 10 } = req.query;
      page = Number(page);
      pageSize = Number(pageSize);

      other.alarmItems = RmsAlarmItemsRepository.SWF?.list || [];
      other.alarmItemToData = RmsAlarmItemsRepository.SWF?.nameToData || {};
      other.alarmLevel = RmsAlarmLevelRepository.list;
      other.alarmType = RmsAlarmTypeRepository.list;

      try {
        const settings = await AlarmService.findSettings(deviceSrn);
        const ofset = (page - 1) * 10;
        const items = await onem2m.getDataByTempGroup(req.user.id, settings.slice(ofset, ofset + pageSize));
        other.alarmSettings = {
          totalPages: parseInt((settings.length - 1) / pageSize) + 1,
          page,
          pageSize,
          items: items.err ? [] : items
        };
      } catch (error) {
        console.error(`[SWF Mobile Controller] Error in setting page:`, error);
        other.alarmSettings = {
          totalPages: 0,
          page,
          pageSize,
          items: []
        };
      }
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
      const userData = await req.user.data;
      other.isSuperAdmin = RmsRolesRepository.SUPER_ADMIN_IDX === userData.r_idx;
    }

    return res.render(`pages/mobile/list/SWF/${pageName}`, {
      title: deviceDisplayName,
      // backUrl: `/m/list/SWF`,
      device,
      menuActive: pageName,
      ...other,
    });
  }, false);
};

const ListBySWF = wrapAsyncDBController(async (req, res) => {
  const deviceService = new DeviceService(req.dbConn);
  const { deviceList, cityList } = await deviceService.getDeviceListWithUtils(
    req.user.id, 'SWF'
  );

  res.render('pages/mobile/list/SWF', {
    deviceList,
    cityList,
    title: 'SWF', // 라우팅용 (URL에 사용)
    displayTitle: '음수기', // 표시용 (헤더에 사용)
    showTopHeaderRight: false,
    bottomTabbarTargetOn: 'main',
    backUrl: '/m/main',
    KAKAO_MAP_API_KEY: config.KAKAO_MAP_API_KEY,
  });
});

const SWF = {
  index: _createSWFController('index'),
  pipeline: _createSWFController('pipeline'),
  control: _createSWFController('control'),
  tendency: _createSWFController('tendency'),
  history: _createSWFController('history'),
  setting: _createSWFController('setting'),
};

module.exports = {
  ListBySWF,
  SWF,
};