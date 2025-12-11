const express = require('express');
const router = express.Router();

const logger = require('../../../../logger');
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

    // 정렬
    dtSort, ilSort, otSort, duSort, lvSort,         

    // 필터 폴드
    lvlFold, itmADSFold, itmUCXFold, 
    itmSWFFold, itmAQUA20005XFold, itmP2Fold, 
    itmP3Fold, itmAQUA20006PFold, evnFold,
  } = req.query;

  page = isNaN(page) || page < 0 ? undefined : parseInt(page);
  pageSize = isNaN(pageSize) || pageSize < 0 ? undefined : parseInt(pageSize);

  const alarmService = new AlarmService(req.dbConn);
  // const alarmCount = await alarmService.resetAlarmCount(req.user.id);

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
    if ((queryKeys.length ?? 0) !== alarmQuery.length || !alarmQuery.every((e, i) => e === queryKeys[i])) {
      const queryParams = new URLSearchParams();
      alarmQuery.forEach(key => queryParams.append('keys', key));

      if (!!dtSort) queryParams.append('dtSort', dtSort);
      if (!!ilSort) queryParams.append('ilSort', ilSort);
      if (!!otSort) queryParams.append('otSort', otSort);
      if (!!duSort) queryParams.append('duSort', duSort);
      if (!!lvSort) queryParams.append('lvSort', lvSort);

      if (!!lvlFold) queryParams.append('lvlFold', lvlFold);
      if (!!itmADSFold) queryParams.append('itmADSFold', itmADSFold);
      if (!!itmUCXFold) queryParams.append('itmUCXFold', itmUCXFold);
      if (!!itmSWFFold) queryParams.append('itmSWFFold', itmSWFFold);
      if (!!itmAQUA20005XFold) queryParams.append('itmAQUA20005XFold', itmAQUA20005XFold);
      if (!!itmP2Fold) queryParams.append('itmP2Fold', itmP2Fold);
      if (!!itmP3Fold) queryParams.append('itmP3Fold', itmP3Fold);
      if (!!itmAQUA20006PFold) queryParams.append('itmAQUA20006PFold', itmAQUA20006PFold);
      if (!!evnFold) queryParams.append('evnFold', evnFold);

      if (!!page) queryParams.append('page', page);
      if (!!pageSize) queryParams.append('pageSize', pageSize);

      const queryString = queryParams.toString();
      const url = '/alarm' + (queryString ? `?${queryString}` : '');
      return res.redirect(url);
    }
  } catch (err) { logger.error(err); }

  res.render(
    'pages/desktop/alarm',
    {
      menuActive: 'alarm',
      userName: user.name,
      userRole: RmsRolesRepository.idxToDescription[user.r_idx],
      alarmLevels: RmsAlarmLevelRepository.list,
      alarmLevelToData: RmsAlarmLevelRepository.levelToData,
      ADSAlarmItems: RmsAlarmItemsRepository.ADS.list,
      SWFAlarmItems: RmsAlarmItemsRepository.SWF.list,
      UCXAlarmItems: RmsAlarmItemsRepository.UCX.list,
      P2AlarmItems: RmsAlarmItemsRepository.P2.list,
      P3AlarmItems: RmsAlarmItemsRepository.P3.list,
      alarmDefaultFilter: RmsUserDefaultSetting.keyToJson.alarm,
      alarmTypeNameToData: RmsAlarmTypeRepository.nameToData,
      alarmTypes: RmsAlarmTypeRepository.list,
      alarmList,
      srnToTypeObj,
      cityList,
      // alarmCount,
      alarmQuery,
      start, end,
      pageSize,
      foldOption: {
        lvlFold: !!lvlFold ? lvlFold === 'true' : false,
        itmADSFold: !!itmADSFold ? itmADSFold === 'true' : true,
        itmUCXFold: !!itmUCXFold ? itmUCXFold === 'true' : true,
        itmSWFFold: !!itmSWFFold ? itmSWFFold === 'true' : true,
        itmAQUA20005XFold: !!itmAQUA20005XFold ? itmAQUA20005XFold === 'true' : true,
        itmP2Fold: !!itmP2Fold ? itmP2Fold === 'true' : true,
        itmP3Fold: !!itmP3Fold ? itmP3Fold === 'true' : true,
        itmAQUA20006PFold: !!itmAQUA20006PFold ? itmAQUA20006PFold === 'true' : true,
        evnFold: !!evnFold ? evnFold === 'true' : true,
      }
    }
  );
}, false);