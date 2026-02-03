const logger = require('../../../../logger');

const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');

const config = require('../../../../config');

const bluesen = require('../../../utils/bluesen');
const onem2m = require('../../../utils/onem2m');
const data = require('../../../utils/data');
const { parseCity } = require('../../../utils/data');
const DeviceRepository = require('../../../core/repository/device');
const DeviceTypeRepository = require('../../../core/repository/deviceType');
const DeviceUserRepository = require('../../../core/repository/deviceUser');
const RolesRepository = require('../../../core/repository/roles');
const UserRepository = require('../../../core/repository/user');

const AlarmService = require('../../../core/service/alarm');

const errors = require('../../../utils/response/errors');

const SUCCESS_CODES = {
  CREATE_DEVICE: 'CTR_DVCS_DVC_001',
  UPDATE_DEVICE: 'CTR_DVCS_DVC_002',
  ALREADY_DELETE_DEVICE: 'CTR_DVCS_DVC_003',
  DELETE_DEVICE: 'CTR_DVCS_DVC_004',
  GET_DEVICE: 'CTR_DVCS_DVC_005',
};

const ERROR_CODES = {
  UNEXPECTED_ERROR: new errors.InternalServerError(
    'ERR_CTR_DVCS_DVC_001',
    'Unexpected error during device processing'
  ),
  DEVICE_NOT_FOUND: new errors.NotFoundError(
    'ERR_CTR_DVCS_DVC_002',
    'Device not found onem2m standard server'
  ),
  CREATE_FAILED: new errors.BadRequestError(
    'ERR_CTR_DVCS_DVC_003',
    'Device registration failed'
  ),
  UPDATE_FAILED: new errors.BadRequestError(
    'ERR_CTR_DVCS_DVC_004',
    'Device update failed'
  ),
  DEVICE_NO_REGIST: new errors.NotFoundError(
    'ERR_CTR_DVCS_DVC_005',
    'Device not found bluesen server'
  ),
  DELETE_FAILED: new errors.BadRequestError(
    'ERR_CTR_DVCS_DVC_006',
    'Device delete failed'
  ),
  UNKONW_CITY: new errors.BadRequestError(
    'ERR_CTR_DVCS_DVC_007',
    'Unknown city information'
  ),
};

const createDevice = wrapAsyncDBController(async (req, res) => {
  try {
    let {
      serial_number,
      installation_date,
      city,
      address,
      latitude,
      longitude,
      instrument_type,
      booth_type,
      parent_ae_name,
      protocol_version,
      device_name,
      operation_start_time,
      operation_end_time,
      user_list,
    } = req.body;
    const paredCity = parseCity(city);
    if (!paredCity) throw ERROR_CODES.UNKONW_CITY;
    city = paredCity.sido;

    const installationDateObj = new Date(installation_date);
    installation_date = bluesen.dateObjToDateStr(installationDateObj);

    let deviceAE = await onem2m.core.get(serial_number);
    if (deviceAE.err) {
      const aeID = `C${serial_number}`;
      deviceAE = await onem2m.createAE(
        serial_number,
        {
          api: 'www.bluesen.com',
          rr: true,
          poa: [
            `${config.onem2m.mqtt.protocol}://${config.onem2m.mqtt.host}:${config.onem2m.mqtt.port}/${aeID}?ct=json`
          ]
        },
        aeID
      );
    }
    if (deviceAE.err) {
      logger.error(`[SWF 장치 등록] OneM2M AE 생성 실패: ${serial_number}`, deviceAE.err);
      throw ERROR_CODES.CREATE_FAILED;
    }

    let deviceSub = await onem2m.core.get(`${serial_number}/${bluesen.utils.SUB_NAME}`);
    if (deviceSub.err) {
      deviceSub = await onem2m.createSub(serial_number, '', bluesen.utils.SUB_NAME, bluesen.SWF.sub.createNotiUrl())
    }
    if (deviceSub.err) {
      logger.error(`[SWF 장치 등록] OneM2M Subscription 생성 실패: ${serial_number}`, deviceSub.err);
      throw ERROR_CODES.CREATE_FAILED;
    }

    const cntAndcin = await onem2m.createContentOrLastContainer(serial_number, 'Info', {
      serial_number,
      installation_date,
      city,
      address,
      latitude,
      longitude,
      instrument_type,
      booth_type,
      parent_ae_name,
      protocol_version,
      device_name,
      operation_start_time,
      operation_end_time,
    });
    if (cntAndcin.err) {
      logger.error(`[SWF 장치 등록] OneM2M Container 생성 실패: ${serial_number}`, cntAndcin.err);
      throw ERROR_CODES.CREATE_FAILED;
    }

    const resetSub = await bluesen.SWF.sub.resetSub(`${serial_number}`);
    if (!resetSub) {
      logger.error(`[SWF 장치 등록] Subscription 리셋 실패: ${serial_number}`);
      throw ERROR_CODES.CREATE_FAILED;
    }

    const deviceRep = new DeviceRepository(req.dbConn);
    // DISPENSER 타입을 사용 (DB에는 DISPENSER로 등록되어 있음)
    const deviceTypeIdx = DeviceTypeRepository.nameToIdx['DISPENSER'] || DeviceTypeRepository.nameToIdx['SWF'];
    if (!deviceTypeIdx) {
      logger.error(`[SWF 장치 등록] DISPENSER/SWF device type not found in DeviceTypeRepository. Available types: ${Object.keys(DeviceTypeRepository.nameToIdx).join(', ')}`);
      throw ERROR_CODES.CREATE_FAILED;
    }

    const deviceData = {
      srn: serial_number,
      type: deviceTypeIdx,
      city: city,
      address: address,
      lat: latitude,
      lng: longitude,
      extra_json: JSON.stringify({
        instrument_type,
        booth_type,
        parent_ae_name,
        protocol_version,
        device_name,
        operation_start_time,
        operation_end_time,
      }),
      install_dt: installationDateObj,
    };

    logger.info(`[SWF 장치 등록] DB 저장 시도: ${serial_number}`, { deviceData });
    const deviceSuccess = await deviceRep.createDevice(deviceData);

    if (!deviceSuccess) {
      logger.error(`[SWF 장치 등록] DB 장치 생성 실패: ${serial_number}`, { deviceData });
      throw ERROR_CODES.CREATE_FAILED;
    }

    const userRep = new UserRepository(req.dbConn);
    const superAdminIdxList = await userRep.findAllByRIdx(RolesRepository.SUPER_ADMIN_IDX);
    const userList = [...new Set([...user_list, ...superAdminIdxList.map(user => user.idx)])];

    const device = await deviceRep.findBySrn(serial_number);
    if (!device) {
      logger.error(`[SWF 장치 등록] 등록된 장치를 찾을 수 없음: ${serial_number}`);
      throw ERROR_CODES.CREATE_FAILED;
    }

    if (userList.length) {
      const deviceUserRep = new DeviceUserRepository(req.dbConn);
      const success = await deviceUserRep.create(device.idx, userList);

      if (success) {
        logger.info(`[SWF 장치 등록] 성공: ${serial_number}`);
        return res.status(201).success(SUCCESS_CODES.UPDATE_DEVICE, true);
      } else {
        logger.error(`[SWF 장치 등록] DeviceUser 생성 실패: ${serial_number}`, { deviceIdx: device.idx, userList });
        throw ERROR_CODES.CREATE_FAILED;
      }
    }
    else {
      logger.info(`[SWF 장치 등록] 성공 (담당자 없음): ${serial_number}`);
      return res.status(201).success(SUCCESS_CODES.UPDATE_DEVICE, true);
    }
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

const getDevice = wrapAsyncDBController(async (req, res) => {
  try {
    const { deviceSrn } = req.params;

    const deviceRep = new DeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrn(deviceSrn);

    if (!device) {
      throw ERROR_CODES.DEVICE_NO_REGIST;
    }

    const deviceUserRep = new DeviceUserRepository(req.dbConn);
    const users = await deviceUserRep.findAllUserByDeviceSrn(device.srn);
    device.userList = users ? users.map(u => u.idx) : [];

    return res.status(200).success(SUCCESS_CODES.GET_DEVICE, device);
  } catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

const updateDevice = wrapAsyncDBController(async (req, res) => {
  try {
    const { deviceSrn } = req.params;
    let {
      installation_date,
      city,
      address,
      latitude,
      longitude,
      instrument_type,
      booth_type,
      parent_ae_name,
      protocol_version,
      device_name,
      operation_start_time,
      operation_end_time,
      user_list,
    } = req.body;
    const paredCity = parseCity(city);
    if (!paredCity) throw ERROR_CODES.UNKONW_CITY;
    city = paredCity.sido;

    const installationDateObj = new Date(installation_date);
    installation_date = bluesen.dateObjToDateStr(installationDateObj);

    const deviceRep = new DeviceRepository(req.dbConn);
    const device = await deviceRep.findWithTypeNameBySrn(deviceSrn);

    if (!device)
      throw ERROR_CODES.DEVICE_NO_REGIST;

    const updateCin = await onem2m.core.create(
      4,
      `${device.srn}`,
      `Info`,
      {
        con: {
          serial_number: device.srn,
          installation_date,
          city,
          address,
          latitude,
          longitude,
          instrument_type,
          booth_type,
          parent_ae_name,
          protocol_version,
          device_name,
          operation_start_time,
          operation_end_time,
        }
      }
    );
    if (updateCin.err)
      throw ERROR_CODES.UPDATE_FAILED;

    const deviceSuccess = await deviceRep.updateDevice(
      device.idx,
      {
        srn: device.srn,
        type: DeviceTypeRepository.nameToIdx['DISPENSER'] || DeviceTypeRepository.nameToIdx['SWF'],
        city: city,
        address: address,
        lat: latitude,
        lng: longitude,
        extra_json: JSON.stringify({
          instrument_type,
          booth_type,
          parent_ae_name,
          protocol_version,
          device_name,
          operation_start_time,
          operation_end_time,
        }),
        install_dt: installationDateObj,
      }
    );

    if (!deviceSuccess)
      throw ERROR_CODES.UPDATE_FAILED;

    const userRep = new UserRepository(req.dbConn);
    const superAdminIdxList = await userRep.findAllByRIdx(RolesRepository.SUPER_ADMIN_IDX);
    const userList = [...new Set([...user_list, ...superAdminIdxList.map(user => user.idx)])];

    const deviceUserRep = new DeviceUserRepository(req.dbConn);
    const prevUserList = await deviceUserRep.findAllUserByDeviceSrn(device.srn);
    await deviceUserRep.delete(device.idx);
    if (userList.length) {
      const success = await deviceUserRep.create(device.idx, userList);
      const currentUserList = await deviceUserRep.findAllUserByDeviceSrn(device.srn);

      if (success) {
        AlarmService.userAlarmGenerate({
          deviceType: device.type_name,
          deviceSrn: device.srn,
          alarmItem: "SETTING",
          extraInfo: {
            user_idx: req.user.id,
            user_name: (await req.user.data).name,
            user_email: (await req.user.data).email,
            target_device_idx: device.idx,
            target_device_address: device.address,
            type_description: '장치설정 수정',
            action: data.trackChanges({
              city: device.city,
              address: device.address,
              lat: parseFloat(device.lat),
              lng: parseFloat(device.lng),
              ...device.extra_json,
              install_dt: device.install_dt,
              user_list: prevUserList,
            }, {
              city: city,
              address: address,
              lat: latitude,
              lng: longitude,
              instrument_type,
              booth_type,
              parent_ae_name,
              protocol_version,
              device_name,
              operation_start_time,
              operation_end_time,
              install_dt: installationDateObj,
              user_list: currentUserList,
            })
          }
        });
        return res.status(200).success(SUCCESS_CODES.CREATE_DEVICE, true);
      }
    }
    else {
      AlarmService.userAlarmGenerate({
        deviceType: device.type_name,
        deviceSrn: device.srn,
        alarmItem: "SETTING",
        extraInfo: {
          user_idx: req.user.id,
          user_name: (await req.user.data).name,
          user_email: (await req.user.data).email,
          target_device_idx: device.idx,
          target_device_address: device.address,
          type_description: '장치설정 수정',
          action: data.trackChanges({
            city: device.city,
            address: device.address,
            lat: parseFloat(device.lat),
            lng: parseFloat(device.lng),
            ...device.extra_json,
            install_dt: device.install_dt,
          }, {
            city: city,
            address: address,
            lat: latitude,
            lng: longitude,
            instrument_type,
            booth_type,
            parent_ae_name,
            protocol_version,
            device_name,
            operation_start_time,
            operation_end_time,
            install_dt: installationDateObj,
          })
        }
      });
      return res.status(200).success(SUCCESS_CODES.CREATE_DEVICE, true);
    }

    throw ERROR_CODES.CREATE_FAILED;
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

const deleteDevice = wrapAsyncDBController(async (req, res) => {
  try {
    const { deviceSrn } = req.params;

    const deviceRep = new DeviceRepository(req.dbConn);
    const device = await deviceRep.findBySrn(deviceSrn);

    if (!device)
      return res.success(SUCCESS_CODES.ALREADY_DELETE_DEVICE, true);

    const deviceSuccess = await deviceRep.deleteDevice(device.idx);

    if (!deviceSuccess)
      throw ERROR_CODES.DELETE_FAILED;

    const deleteAE = await onem2m.deleteResource(deviceSrn);
    if (deleteAE.err && deleteAE.err.status !== 404)
      throw ERROR_CODES.DELETE_FAILED;

    return res.success(SUCCESS_CODES.DELETE_DEVICE, true);
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

module.exports = {
  createDevice,
  getDevice,
  updateDevice,
  deleteDevice,
};