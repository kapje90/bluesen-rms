const config = require('../../../../config');

const { toTitleCase } = require('../../../utils/data');

const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');
const RmsAlarmLevelRepository = require('../../../core/repository/alarmLevel');
const RmsAlarmItemsRepository = require('../../../core/repository/alarmItems');
const RmsAlarmItemTypeRepository = require('../../../core/repository/alarmItemType');
const RmsAlarmTypeRepository = require('../../../core/repository/alarmType');
const RmsDeviceTypeRepository = require('../../../core/repository/deviceType');
const AlarmService = require('../../../core/service/alarm');
const DeviceService = require('../../../core/service/device');
const FilterSettingRepository = require('../../../core/repository/filterSetting');

module.exports = wrapAsyncDBController(async (req, res) => {
  let {
    m = config.const.DEFAULT_ALARM_HISTORY_PEROID,  // 기간(단위 월)
    dt = undefined,                                 // 장치 타입
    al = undefined,                                 // 경보 레벨
    at = undefined,                                 // 경보 종류
    as = undefined,                                 // 경보 상태
    sm = undefined,                                 // 필터 시작 일시
    em = undefined,                                 // 필터 종료 일시
    ait = undefined,                                // 경보원
    ia = undefined,                                 // 설치 지역
    am = undefined,                                 // 경보 메시지
  } = req.query;
  m = isNaN(m) || m > 12 || m < 1 ? undefined : parseInt(m);
  if (dt) dt = dt.toUpperCase();
  if (ait) ait = toTitleCase(ait);

  dt = RmsDeviceTypeRepository.nameToIdx.hasOwnProperty(dt) ? dt : undefined;
  al = !isNaN(al) && RmsAlarmLevelRepository.levelToData.hasOwnProperty(parseInt(al)) ? parseInt(al) : undefined;
  at = !isNaN(at) && RmsAlarmTypeRepository.nameSet.has(parseInt(at)) ? parseInt(at) : undefined;
  as = isNaN(as) || parseInt(as) > 2 || parseInt(as) < 0 ? undefined : parseInt(as);
  sm = isNaN(new Date(sm)) ? undefined : new Date(sm);
  em = isNaN(new Date(em)) ? undefined : new Date(em);
  ait = RmsAlarmItemTypeRepository.nameToIdx.hasOwnProperty(ait) ? ait : undefined;

  const deviceService = new DeviceService(req.dbConn);
  const { srnToTypeObj } = await deviceService.getDeviceListWithUtils(req.user.id);

  const alarmService = new AlarmService(req.dbConn);
  const alarmCount = await alarmService.getAlarmCount(req.user.id);
  const alarmHistory = await alarmService.findMonitorsByOptions2(
    Object.keys(srnToTypeObj),
    {
      month: m,
      deviceType: dt,
      alarmLevel: al,
      alarmType: at,
      alarmStatus: as,
      startMonth: sm,
      endMonth: em,
    }
  );
  const alarmList = alarmHistory.data;
  // const alarmRecogs = alarmHistory.alarmRecogs;
  
  const filterSettingRep = new FilterSettingRepository(req.dbConn);
  const alarmQuery = await filterSettingRep.findJsonByPrimaryKey(req.user.founder, 'mobile', '/m/alarm');

  res.render('pages/mobile/history', {
    title: '이력',
    showTopHeaderRight: false,
    bottomTabbarTargetOn: 'history',
    backUrl: '/m/main',
    alarmLevels: RmsAlarmLevelRepository.list,
    alarmLevelToData: RmsAlarmLevelRepository.levelToData,
    alarmTypes: RmsAlarmTypeRepository.list,
    deviceTypes: RmsDeviceTypeRepository.list,
    alarmItemTypes: RmsAlarmItemTypeRepository.list,
    alarmItemToData: RmsAlarmItemsRepository.nameToData,
    srnToTypeObj,
    alarmList,
    // alarmRecogs,
    range: {
      mode: alarmHistory.mode,
      month: alarmHistory.month,
      start: alarmHistory.start,
      end: alarmHistory.end,
      page: alarmHistory.page,
      pageSize: alarmHistory.pageSize,
      totalPages: alarmHistory.totalPages,
    },
    selected: { dt, al, at, as, ait, ia, am },
    DEFAULT_ALARM_HISTORY_PEROID: config.const.DEFAULT_ALARM_HISTORY_PEROID,
    alarmCount,
    alarmQuery,
  });
});