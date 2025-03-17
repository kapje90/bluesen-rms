const multer = require('multer');
const ExcelJS = require('exceljs');;

const logger = require('../../../logger');

const { wrapAsyncDBController } = require('../../middleware/asyncWrapper');

const RolesRepository = require('../../core/repository/roles');
const UserRepository = require('../../core/repository/user');
const DeviceRepository = require('../../core/repository/device');
const DeviceTypeRepository = require('../../core/repository/deviceType');
const DeviceUserRepository = require('../../core/repository/deviceUser');

const DownloadService = require('../../core/service/download');

const { parseCity } = require('../../utils/data');
const onem2m = require('../../utils/onem2m');
const bluesen = require('../../utils/bluesen');
const errors = require('../../utils/response/errors');

const SUCCESS_CODES = {
  DEVICES: 'CTR_DVCS_IDX_001',
  CREATE_DEVICES_BY_FILE: 'CTR_DVCS_IDX_002',
};

const ERROR_CODES = {
  UNEXPECTED_ERROR: new errors.InternalServerError(
    'ERR_CTR_DVCS_IDX_001',
    'Unexpected error during devices processing'
  ),
  INVALID_FILE_FORMAT: new errors.BadRequestError(
    'ERR_CTR_DVCS_IDX_002',
    'Invalid file format. Only XLSX and CSV are supported'
  ),
  INVALID_JSON_FORMAT: new errors.BadRequestError(
    'ERR_CTR_DVCS_IDX_003',
    'Invalid JSON format for bulk device registration'
  ),
  MISSING_REQUIRED_FIELDS: new errors.BadRequestError(
    'ERR_CTR_DVCS_IDX_004',
    'Missing required fields for device registration'
  ),
  UNKNOWN_DEVICE_TYPE: new errors.BadRequestError(
    'ERR_CTR_DVCS_IDX_005',
    'Unknown device type'
  ),
  DEVICE_REGISTRATION_FAILED: new errors.BadRequestError(
    'ERR_CTR_DVCS_IDX_006',
    'Device registration failed'
  ),
  UNKONW_CITY: new errors.BadRequestError(
    'ERR_CTR_DVCS_IDX_007',
    'Unknown city information'
  ),
  INVALID_COORDINATES: new errors.BadRequestError(
    'ERR_CTR_DVCS_IDX_008',
    'Invalid coordinates. Latitude must be between -90 and 90, longitude must be between -180 and 180'
  ),
  INVALID_FILE: new errors.BadRequestError(
    'ERR_CTR_DVCS_IDX_009',
    'File upload failed or no file provided'
  ),
  NO_VALID_DEVICE_DATA_FOUND: new errors.BadRequestError(
    'ERR_CTR_DVCS_IDX_010',
    'No valid device data found in the file'
  ),
  MISSING_REQUIRED_HEADERS: (headers) =>
    new errors.BadRequestError(
      'ERR_CTR_DVCS_IDX_011',
      `Missing required headers: ${headers.join(', ')}`
    ),
  INVALID_SERIAL_NUMBER_FORMAT: new errors.BadRequestError(
    'ERR_CTR_DVCS_IDX_012',
    'Invalid serial number format. Expected format: XXX-00-000'
  ),
};

const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: {
    fileSize: 10 * 1024 * 1024 // 10MB
  },
  fileFilter: (req, file, cb) => {
    const allowedMimes = [
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/csv'
    ];

    if (allowedMimes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(ERROR_CODES.INVALID_FILE_FORMAT, false);
    }
  }
}).single('file');

const getDevices = wrapAsyncDBController(async (req, res) => {
  try {
    const {
      p = 1, ps = 10, ds, dt, tu, il,
      sns, dts, ils, rds,
      mode = 'api', format = 'xlsx',
    } = req.query;

    const sort = [];
    if (sns === 'asc' || sns === 'desc') sort.push({ column: 'srn', direction: sns });
    if (dts === 'asc' || dts === 'desc') sort.push({ column: 'type_description', direction: dts });
    if (ils === 'asc' || ils === 'desc') sort.push({ column: 'address', direction: ils });
    if (rds === 'asc' || rds === 'desc') sort.push({ column: 'install_dt', direction: rds });

    const deviceRep = new DeviceRepository(req.dbConn);

    if (mode === 'download') {
      const downloadService = new DownloadService();

      const schema = {
        srn: 'string',
        type_description: 'string',
        address: 'string',
        lat: 'number',
        lng: 'number',
        user_list: 'string',
        install_dt: 'string'
      };

      const keyToDescription = {
        srn: '장치 S/N',
        type_description: '장치타입',
        address: '설치 위치',
        lat: '위도',
        lng: '경도',
        user_list: '담당자',
        install_dt: '등록일자'
      };

      const dataLoader = async function* () {
        let currentPage = 1;
        const chunkSize = 1000;
        let hasMoreData = true;

        while (hasMoreData) {
          const devices = await deviceRep.findListWithTypeNamePaginated(
            {
              srn: ds,
              type: dt,
              uIdx: tu,
              address: il,
            },
            currentPage, chunkSize, sort
          );

          if (devices.items && devices.items.length > 0) {
            const formattedData = devices.items.map(device => {
              const lat = Math.ceil(device.lat * 10000) / 10000;
              const lng = Math.ceil(device.lng * 10000) / 10000;

              return {
                srn: device.srn,
                type_description: device.type_description,
                address: device.address,
                lat: lat,
                lng: lng,
                user_list: device.users.filter(value => value.idx !== RolesRepository.SUPER_ADMIN_IDX)
                  .map(value => value.name).join(', '),
                install_dt: device.install_dt.toLocaleDateString('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit' })
                  .replace(/ /g, '')
              };
            });

            yield formattedData;
            currentPage++;
          } else {
            hasMoreData = false;
          }
        }
      };

      switch (format.toLowerCase()) {
        case 'xlsx':
          const columnSettings = {
            'srn': { width: 11.5, alignment: { horizontal: 'center' } },
            'type_description': { width: 8.63, alignment: { horizontal: 'center' } },
            'address': { width: 40 },
            'lat': { width: 10, alignment: { horizontal: 'center' } },
            'lng': { width: 10, alignment: { horizontal: 'center' } },
            'user_list': { width: 60 },
            'install_dt': { width: 11, alignment: { horizontal: 'center' } }
          };

          await downloadService.downloadExcelStream({
            dataIterator: dataLoader(),
            schema,
            fileName: '장치리스트',
            sheetName: '장치리스트',
            styleCallbacks: {
              column: (columnKey, columnIndex) => {
                const setting = columnSettings[columnKey];
                if (setting) {
                  return {
                    width: setting.width,
                    alignment: setting.alignment
                  };
                }
                return null;
              }
            },
            res,
            keyToDescription
          });
          break;
        case 'csv':
          await downloadService.downloadCSVStream({
            dataIterator: dataLoader(),
            schema,
            fileName: '장치리스트',
            res,
            keyToDescription
          });
          break;
        case 'json':
          await downloadService.downloadJSONStream({
            dataIterator: dataLoader(),
            schema,
            fileName: '장치리스트',
            res,
            keyToDescription,
            pretty: true
          });
          break;
        default:
          throw ERROR_CODES.UNEXPECTED_ERROR;
      }
      return;
    }

    const devices = await deviceRep.findListWithTypeNamePaginated(
      {
        srn: ds,
        type: dt,
        uIdx: tu,
        address: il,
      },
      p, ps, sort
    );

    return res.success(SUCCESS_CODES.DEVICES, devices);
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});


const validateDevice = (device) => {
  // 필수 필드 검증
  const requiredFields = ['serial_number', 'type_name', 'address'];
  for (const field of requiredFields) {
    if (!device[field] || device[field].trim() === '') {
      return {
        error: ERROR_CODES.MISSING_REQUIRED_FIELDS,
        message: `Missing required field: ${field}`
      };
    }
  }

  // 시리얼 번호 형식 검증 추가
  const srnPattern = /^[A-Z]{3}-[0-9]{2}-[0-9]{3}$/; // TODO: 이것도 공통된 상수에서 불러와야함
  if (!srnPattern.test(device.serial_number)) {
    return {
      error: ERROR_CODES.INVALID_SERIAL_NUMBER_FORMAT,
      message: `Invalid serial number format. Expected format: XXX-00-000`
    };
  }

  // 좌표 검증
  const lat = parseFloat(device.latitude);
  const lng = parseFloat(device.longitude);

  if (isNaN(lat) || lat < -90 || lat > 90) {
    return {
      error: ERROR_CODES.INVALID_COORDINATES,
      message: `Invalid latitude value: ${device.latitude}`
    };
  }

  if (isNaN(lng) || lng < -180 || lng > 180) {
    return {
      error: ERROR_CODES.INVALID_COORDINATES,
      message: `Invalid longitude value: ${device.longitude}`
    };
  }

  return null;
};

const processDeviceRegistration = async (devices, req) => {
  const results = {
    success: [],
    failed: []
  };

  const deviceRep = new DeviceRepository(req.dbConn);

  // 유효성 검사 및 장치 데이터 변환
  const validDevices = [];
  const invalidDevices = [];
  for (const device of devices) {
    try {
      // 1. 장치 유효성 검사
      const validationError = validateDevice(device);
      if (validationError) {
        invalidDevices.push({
          serial_number: device.serial_number || 'unknown',
          error: validationError.message
        });
        continue;
      }

      // 2. 장치 타입 검증
      const typeIdx = DeviceTypeRepository.nameToIdx[device.type_name];
      if (!typeIdx) {
        invalidDevices.push({
          serial_number: device.serial_number,
          error: `Unknown device type: ${device.type_name}`
        });
        continue;
      }

      // 3. 도시 정보 파싱
      const parsedCity = parseCity(device.city || device.address);
      if (!parsedCity) {
        invalidDevices.push({
          serial_number: device.serial_number,
          error: 'Unknown city information'
        });
        continue;
      }
      const city = parsedCity.sido;

      // 4. 설치 날짜 처리
      let installationDateObj = device.installation_date
        ? new Date(device.installation_date)
        : new Date();

      if (isNaN(installationDateObj.getTime())) {
        installationDateObj = new Date();
      }

      // 유효한 장치 데이터 추가
      validDevices.push({
        serial_number: device.serial_number,
        type_idx: typeIdx,
        city: city,
        address: device.address,
        latitude: parseFloat(device.latitude),
        longitude: parseFloat(device.longitude),
        install_dt: installationDateObj,
        installation_date: bluesen.dateObjToDateStr(installationDateObj) // OneM2M용
      });

    } catch (err) {
      invalidDevices.push({
        serial_number: device.serial_number || 'unknown',
        error: err.message || 'Unexpected error during validation'
      });
    }
  }

  // 유효하지 않은 장치를 실패 목록에 추가
  results.failed = invalidDevices;

  if (validDevices.length === 0) {
    return results;
  }

  // 5. DB에 장치 정보 일괄 저장 (효율적인 방식)
  try {
    const deviceDatas = validDevices.map(device => ({
      srn: device.serial_number,
      type: device.type_idx,
      city: device.city,
      address: device.address,
      lat: device.latitude,
      lng: device.longitude,
      install_dt: device.install_dt
    }));

    const createSuccess = await deviceRep.createDevices(deviceDatas);

    if (!createSuccess) {
      // DB 저장 실패 시 모든 장치를 실패로 처리
      validDevices.forEach(device => {
        results.failed.push({
          serial_number: device.serial_number,
          error: 'Bulk device registration failed in database'
        });
      });
      return results;
    }

    // 6. OneM2M 작업 (병렬 처리)
    await Promise.all(validDevices.map(async (device) => {
      try {
        // 6.1 OneM2M 서버에 장치 등록
        let deviceAE = await onem2m.core.get(device.serial_number);
        if (deviceAE.err && deviceAE.err.status === 404) {
          const aeID = `C${device.serial_number}`;
          deviceAE = await onem2m.createAE(
            device.serial_number,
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
          throw new Error('Failed to register device to OneM2M server');
        }

        // 6.2 OneM2M 컨테이너 생성
        const cntAndcin = await onem2m.createContentOrLastContainer(device.serial_number, 'Info', {
          serial_number: device.serial_number,
          installation_date: device.installation_date,
          city: device.city,
          address: device.address,
          latitude: device.latitude,
          longitude: device.longitude,
        });

        if (cntAndcin.err) {
          throw new Error('Failed to create OneM2M container');
        }

        // 6.3 장치 타입별 추가 설정
        if (device.type_name?.toLowerCase() === 'ads') {
          const resetSub = await bluesen.ADS.sub.resetSub(`${device.serial_number}`);
          if (!resetSub) {
            throw new Error('Failed to reset subscription');
          }
        }

        // 성공한 장치 추가
        results.success.push({
          serial_number: device.serial_number,
          city: device.city,
          address: device.address
        });

      } catch (err) {
        results.failed.push({
          serial_number: device.serial_number,
          error: err.message || 'OneM2M operation failed'
        });
      }
    }));

  } catch (err) {
    // 모든 장치에 대해 실패 처리
    validDevices.forEach(device => {
      results.failed.push({
        serial_number: device.serial_number,
        error: err.message || 'Unexpected error during bulk registration'
      });
    });
  }

  return results;
};

const parseExcelFile = async (buffer) => {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);

  const worksheet = workbook.worksheets[0];
  if (!worksheet) {
    throw ERROR_CODES.INVALID_FILE_FORMAT;
  }

  // 헤더 행 추출 (첫 번째 행)
  const headers = [];
  worksheet.getRow(1).eachCell((cell) => {
    headers.push(cell.value);
  });

  const fieldMap = {
    '장치 S/N': 'serial_number',
    '장치타입': 'type_name',
    '설치 위치': 'address',
    '위도': 'latitude',
    '경도': 'longitude',
    '등록일자': 'installation_date'
  };

  const requiredHeaders = ['장치 S/N', '장치타입', '설치 위치', '위도', '경도'];
  const missingHeaders = requiredHeaders.filter(header => !headers.includes(header));

  if (missingHeaders.length > 0) {
    throw ERROR_CODES.MISSING_REQUIRED_HEADERS(missingHeaders);
  }

  // 데이터 행 추출 (두 번째 행부터)
  const devices = [];
  const headerIndices = {};

  // 헤더 인덱스 매핑
  headers.forEach((header, index) => {
    headerIndices[header] = index + 1; // ExcelJS는 1부터 시작
  });

  // 데이터 행 처리
  for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber++) {
    const row = worksheet.getRow(rowNumber);

    // 빈 행 건너뛰기
    if (row.cellCount === 0 || !row.getCell(headerIndices['장치 S/N']).value) {
      continue;
    }

    const device = {};
    Object.entries(headerIndices).forEach(([header, colIndex]) => {
      if (fieldMap[header]) {
        const cellValue = row.getCell(colIndex).value;
        device[fieldMap[header]] = cellValue !== null ? String(cellValue) : '';
      }
    });

    devices.push(device);
  }

  return devices;
};


/**
 * 파일에서 장치 데이터 추출
 * @param {Object} file - 업로드된 파일 객체
 */
const parseFile = (file) => {
  const mimeType = file.mimetype;

  if (mimeType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' ||
    mimeType === 'application/vnd.ms-excel') {
    return parseExcelFile(file.buffer);
  } else {
    throw ERROR_CODES.INVALID_FILE_FORMAT;
  }
};

const createDevicesByFile = wrapAsyncDBController(async (req, res) => {
  try {
    // 파일 업로드 처리
    const fileResult = await new Promise((resolve, reject) => {
      upload(req, res, (err) => {
        if (err) {
          reject(ERROR_CODES.INVALID_FILE);
        } else if (!req.file) {
          reject(ERROR_CODES.INVALID_FILE);
        } else {
          resolve(req.file);
        }
      });
    });

    const devices = await parseFile(fileResult);

    if (!devices || devices.length === 0) {
      throw ERROR_CODES.NO_VALID_DEVICE_DATA_FOUND;
    }

    const results = await processDeviceRegistration(devices, req);

    return res.success(
      SUCCESS_CODES.CREATE_DEVICES_BY_FILE,
      {
        total: devices.length,
        success: results.success.length,
        failed: results.failed.length,
        details: results
      }
    );
  } catch (error) {
    if (error instanceof errors.BaseCustomError) {
      throw error;
    }
    logger.error('Error in createDevicesByFile:', error);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
});

module.exports = {
  getDevices,
  createDevicesByFile,
};