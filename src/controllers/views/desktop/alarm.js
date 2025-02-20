const express = require('express');
const router = express.Router();

const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');
const { minifyHtml } = require('../../../middleware/minify');
const {
  requireAccessTokenWithRefresh,
  checkAccessTokenAndRedirect,
} = require('../../../middleware/jwt');
const { errors } = require('../../../utils/response');

const RmsUserRepository = require('../../../core/repository/user');
const RmsPermissionsRepository = require('../../../core/repository/permissions');
const RmsRolesRepository = require('../../../core/repository/roles');
const RmsDeviceRepository = require('../../../core/repository/device');
const RmsDeviceTypeRepository = require('../../../core/repository/deviceType');
const AlarmService = require('../../../core/service/alarm');
const DeviceService = require('../../../core/service/device');
const RmsAlarmLevelRepository = require('../../../core/repository/alarmLevel');
const RmsAlarmItemsRepository = require('../../../core/repository/alarmItems');
const RmsUserDefaultSetting = require('../../../core/repository/userDefaultSetting');
const RmsAlarmTypeRepository = require('../../../core/repository/alarmType');

module.exports = wrapAsyncDBController(async (req, res) => {
  const user = await req.user.data;

  if (!user)
    throw new errors.UnauthorizedError();

  let {
    page = 1,                                       // 페이지 번호
    pageSize = 10,                                  // 페이지 크기
    dtSort, ilSort, otSort, duSort, lvSort
  } = req.query;

  page = isNaN(page) || page < 0 ? undefined : parseInt(page);
  pageSize = isNaN(pageSize) || pageSize < 0 ? undefined : parseInt(pageSize);

  const alarmService = new AlarmService(req.dbConn);
  const alarmCount = await alarmService.resetAlarmCount(req.user.id);

  const deviceService = new DeviceService(req.dbConn);
  const { srnToTypeObj, cityList } = await deviceService.getDeviceListWithUtils(req.user.id);

  const sort = [];
  if (dtSort === 'asc' || dtSort === 'desc') sort.push({ column: 'device_type', direction: dtSort });
  if (ilSort === 'asc' || ilSort === 'desc') sort.push({ column: 'address', direction: ilSort });
  if (otSort === 'asc' || otSort === 'desc') sort.push({ column: 'occ_time', direction: otSort });
  if (duSort === 'asc' || duSort === 'desc') sort.push({ column: 'duration_time', direction: duSort });
  if (lvSort === 'asc' || lvSort === 'desc') sort.push({ column: 'alarm_level', direction: lvSort });

  const { alarmQuery, alarmList, start, now: end } = await alarmService.findAlarms(
    req.user.id,
    {
      page, pageSize,
      sort: sort.length ? sort : undefined
    }
  );

  try {
    const queryKeys = Array.isArray(req.query.keys) ? req.query.keys : (req.query.keys ? [req.query.keys] : []);
    const query = alarmQuery.map(v => `keys=${v}`).join('&');
    const url = '/alarm' + (alarmQuery.length ? `?${query}` : '');
    if ((queryKeys.length ?? 0) !== alarmQuery.length) return res.redirect(url);
    if (!alarmQuery.every((e, i) => e === queryKeys[i])) return res.redirect(url);
  } catch { }

  res.render(
    'pages/desktop/alarm',
    {
      menuActive: 'alarm',
      userName: user.name,
      userRole: RmsRolesRepository.idxToDescription[user.r_idx],
      alarmLevels: RmsAlarmLevelRepository.list,
      alarmLevelToData: RmsAlarmLevelRepository.levelToData,
      alarmItems: RmsAlarmItemsRepository.list,
      alarmDefaultFilter: RmsUserDefaultSetting.keyToJson.alarm,
      alarmTypeNameToData: RmsAlarmTypeRepository.nameToData,
      alarmTypes: RmsAlarmTypeRepository.list,
      alarmList,
      srnToTypeObj,
      cityList,
      alarmCount,
      alarmCount,
      alarmQuery,
      start, end,
      pageSize,
    }
  );
});