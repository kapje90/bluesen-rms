const logger = require('../../../../logger');

const { wrapAsyncDBController } = require('../../../middleware/asyncWrapper');

const onem2m = require('../../../utils/onem2m');
const dataUtils = require('../../../utils/data');

const AlarmItemsRepository = require('../../../core/repository/alarmItems');
const AlarmItemTypeRepository = require('../../../core/repository/alarmItemType');
const AlarmTypeRepository = require('../../../core/repository/alarmType');
const AlarmLevelRepository = require('../../../core/repository/alarmLevel');

const DeviceRepository = require('../../../core/repository/device');
const AlarmService = require('../../../core/service/alarm');
const DownloadService = require('../../../core/service/download');

const errors = require('../../../utils/response/errors');

const SUCCESS_CODES = {
  FIND_HISTORY: 'CTR_DVCS_ALRH_001',
};

const ERROR_CODES = {
  UNEXPECTED_ERROR: new errors.InternalServerError(
    'ERR_CTR_DVCS_ALRH_001',
    'Unexpected error processing alarm-history requests'
  ),
  ALARM_FIND_FAIL: new errors.BadRequestError(
    'ERR_CTR_DVCS_ALRH_002',
    'Failed to find device alarm history.'
  ),
  ALARM_FIND_FAIL: new errors.BadRequestError(
    'ERR_CTR_DVCS_ALRH_002',
    'Failed to find device alarm history.'
  ),
};

const _keyMappings = {
  'target_device_address': '설치 지역',
  'type_description': '이벤트',
  'action': '내용',
  'value': '데이터',
  'description': '설명',
  'city': '도시 명',
  'address': '상세 주소',
  'lat': '위도',
  'lng': '경도',
  'install_dt': '설치 일자',
  'user_list': '사용자 목록',
  'oldValue': '수정 전',
  'newValue': '수정 후',
  'recog': '경보인식',
  'user_name': '사용자명',
  'recognition_time': '일시',
  'alarm_item': '경보항목',
  'alarm_enable': '경보여부',
  'alarm_type': '경보종류',
  'alarm_level': '경보레벨',
  'alarm_delay': '경보지연',
  'alarm_occ_string': '경보발생시 표시 문자열',
  'alarm_free_string': '경보해제시 표시 문자열',
  'hihi_value': 'HiHi 경계값',
  'high_value': 'high 경계값',
  'low_value': 'low 경계값',
  'lolo_value': 'LoLo 경계값',
  'changes': '변경사항',
};
const _formatJSONForNote = (data) => {
  const translateKey = (key) => _keyMappings[key] || key;

  const formatValue = (value) => {
    if (value === null || value === undefined) return '';

    // 날짜 문자열 처리
    if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(value)) {
      try {
        const date = new Date(value);
        if (!isNaN(date.getTime())) {
          const year = date.getFullYear();
          const month = String(date.getMonth() + 1).padStart(2, '0');
          const day = String(date.getDate()).padStart(2, '0');
          const hours = String(date.getHours()).padStart(2, '0');
          const minutes = String(date.getMinutes()).padStart(2, '0');
          return `${year}.${month}.${day} ${hours}:${minutes}`;
        }
      } catch (e) { }
    }

    return String(value);
  };

  const formatObject = (obj, indent = 0) => {
    if (!obj || typeof obj !== 'object') return formatValue(obj);

    const indentStr = '  '.repeat(indent);
    const lines = [];

    for (const [key, value] of Object.entries(obj)) {
      const translatedKey = translateKey(key);

      if (value !== null && typeof value === 'object') {
        if (Array.isArray(value)) {
          // 배열 처리
          if (value.length === 0) {
            lines.push(`${indentStr}${translatedKey}: []`);
          } else if (typeof value[0] !== 'object') {
            // 기본 타입 배열은 한 줄로 간단히 표시
            lines.push(`${indentStr}${translatedKey}: [${value.map(formatValue).join(', ')}]`);
          } else {
            // 객체 배열은 각각 들여쓰기하여 표시
            lines.push(`${indentStr}${translatedKey}:`);
            value.forEach((item, index) => {
              lines.push(`${indentStr}  [${index + 1}]:`);
              lines.push(formatObject(item, indent + 2));
            });
          }
        } else {
          // 객체 처리
          lines.push(`${indentStr}${translatedKey}:`);
          lines.push(formatObject(value, indent + 1));
        }
      } else {
        // 기본 타입 처리
        lines.push(`${indentStr}${translatedKey}: ${formatValue(value)}`);
      }
    }

    return lines.join('\n');
  };

  return formatObject(data);
};

const findHistory = wrapAsyncDBController(async (req, res) => {
  try {
    const {
      ds, d, m, dt, al, at, as, sm, em, ia, am, p, ps,
      dts, ils, ots, dus, lvs,
      mode = 'api', format = 'xlsx',
    } = req.query;
    const deviceRep = new DeviceRepository(req.dbConn);
    const deviceList = await deviceRep.findListWithTypeNameByUIdx(req.user.id) || [];
    const srnToTypeObj = Object.fromEntries(
      deviceList.filter(value => ds?.includes(value.srn) ?? true).map(value => [
        value.srn,
        {
          srn: value.srn,
          address: value.address,
          type: value.type_name,
          city: value.city,
        }
      ])
    );

    const sort = [];
    if (dts === 'asc' || dts === 'desc') sort.push({ column: 'device_type', direction: dts });
    if (ils === 'asc' || ils === 'desc') sort.push({ column: 'address', direction: ils });
    if (ots === 'asc' || ots === 'desc') sort.push({ column: 'occ_time', direction: ots });
    if (dus === 'asc' || dus === 'desc') sort.push({ column: 'duration_time', direction: dus });
    if (lvs === 'asc' || lvs === 'desc') sort.push({ column: 'alarm_level', direction: lvs });

    const convertData = (data) => {
      return data.filter(value => srnToTypeObj[value.device_srn]).map(value => {
        const device = srnToTypeObj[value.device_srn];
        let alarm_state_description = '';
        let alarm_string = value.occ_string;
        if (value.alarm_state === 0 && value.alarm_type !== 8) {
          alarm_string = value.free_string;
          alarm_state_description = '해제';
        }
        else if (value.recog)
          alarm_state_description = '인식';
        else if (value.alarm_state === 1)
          alarm_state_description = '발생';


        const extra_info = value.extra_info ? JSON.parse(value.extra_info) : "";
        const extra_info_description = extra_info.action
          ? _formatJSONForNote({
            user_name: extra_info.user_name,
            target_device_address: extra_info.target_device_address,
            type_description: extra_info.type_description,
            action: extra_info.action
          })
          : '';

        let origin = value.alarm_origin;
        if (value.alarm_type === 8 && extra_info && extra_info.user_name)
          origin = extra_info.user_name;

        const year = String(value.occ_time.getFullYear()).slice(-2);
        const month = String(value.occ_time.getMonth() + 1).padStart(2, '0');
        const day = String(value.occ_time.getDate()).padStart(2, '0');
        const hours = String(value.occ_time.getHours()).padStart(2, '0');
        const minutes = String(value.occ_time.getMinutes()).padStart(2, '0');
        occ_time_format = `${year}/${month}/${day} ${hours}:${minutes}`;

        return {
          address: device.address,
          city: device.city,
          alarm_string,
          occ_time_format,
          alarm_state_description,
          alarm_origin_description: origin,
          alarm_value_number: parseFloat(value.alarm_value),
          alarm_type_description: AlarmTypeRepository.nameToData[value.alarm_type]?.description ?? '',
          ...value,
          extra_info,
          extra_info_description
        };
      });
    };

    const srnToTypeObjKeys = Object.keys(srnToTypeObj);
    const alarmService = new AlarmService(req.dbConn);

    if (mode === 'download') {
      const downloadService = new DownloadService();

      // 스키마 정의
      const schema = {
        device_type: 'string',
        address: 'string',
        alarm_string: 'string',
        occ_time_format: 'string',
        duration_time: 'string',
        alarm_state_description: 'number',
        alarm_level: 'number',
        alarm_type_description: 'string',
        alarm_value_number: 'number',
        alarm_origin_description: 'string',
      };
      const schemaKeys = Object.keys(schema);
      const alarmLevelColorCols = ['occ_time_format', 'alarm_level', 'alarm_type_description'];

      // 컬럼명 매핑
      const keyToDescription = {
        device_type: '장치타입',
        address: '위치',
        alarm_string: '경보메세지',
        occ_time_format: '발생시간',
        duration_time: '유지시간',
        alarm_state_description: '경보상태',
        alarm_level: '경보레벨',
        alarm_type_description: '경보종류',
        alarm_value_number: '경보값',
        alarm_origin_description: '경보원',
      };

      const dataLoader = async function* () {
        let currentPage = 1;
        const chunkSize = 1000;
        let hasMoreData = true;

        while (hasMoreData) {
          const alarmHistory = await alarmService.findMonitorsByOptions2(
            srnToTypeObjKeys,
            {
              date: d,
              month: m,
              deviceType: dt,
              alarmLevel: al,
              alarmType: at,
              alarmStatus: as,
              startMonth: sm,
              endMonth: em,
              installAddress: ia,
              occString: am,
              page: currentPage,
              pageSize: chunkSize,
              sort,
            }
          );

          if (alarmHistory.data && alarmHistory.data.length > 0) {
            yield convertData(alarmHistory.data);
            currentPage++;
          } else {
            hasMoreData = false;
          }
        }
      };

      switch (format.toLowerCase()) {
        case 'xlsx':
          const columnSettings = {
            'device_type': { width: 8.63, alignment: { horizontal: 'center' } },
            'address': { width: 39.88 },
            'alarm_string': { width: 15.25 },
            'occ_time_format': { width: 14, alignment: { horizontal: 'center' } },
            'duration_time': { width: 8.63, alignment: { horizontal: 'center' } },
            'alarm_state_description': { width: 8.63, alignment: { horizontal: 'center' } },
            'alarm_level': { width: 8.63, alignment: { horizontal: 'center' } },
            'alarm_type_description': { width: 9.38, alignment: { horizontal: 'center' } },
            'alarm_value_number': { width: 6.88 },
            'alarm_origin_description': { width: 13.5 }
          };
          await downloadService.downloadExcelStream({
            dataIterator: dataLoader(),
            schema,
            fileName: '경보이력',
            sheetName: '경보이력',
            comments: {
              fieldMappings: {
                'alarm_type_description': 'extra_info_description'
              }
            },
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
              },
              cell: (cellValue, rowIndex, colIndex, rowData) => {
                if (alarmLevelColorCols.includes(schemaKeys[colIndex - 1])) {
                  const hexColor = AlarmLevelRepository.levelToData[rowData.alarm_level]?.color;
                  if (hexColor)
                    return { font: { color: { argb: dataUtils.hexToARGB(hexColor) } } };
                }
                else if (schemaKeys[colIndex - 1] === 'alarm_state_description') {
                  if (rowData.alarm_state_description === '발생')
                    return { fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: dataUtils.hexToARGB('#FF0000') } } };
                  else if (rowData.alarm_state_description === '인식')
                    return { fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: dataUtils.hexToARGB('#FFC000') } } };
                  else if (rowData.alarm_state_description === '해제')
                    return { fill: { type: 'pattern', pattern: 'solid', fgColor: { argb: dataUtils.hexToARGB('#00B050') } } };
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
            fileName: '경보이력',
            res,
            keyToDescription
          });
          break;
        case 'json':
          await downloadService.downloadJSONStream({
            dataIterator: dataLoader(),
            schema,
            fileName: '경보이력',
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

    const response = await alarmService.findMonitorsByOptions2(
      srnToTypeObjKeys,
      {
        date: d,
        month: m,
        deviceType: dt,
        alarmLevel: al,
        alarmType: at,
        alarmStatus: as,
        startMonth: sm,
        endMonth: em,
        installAddress: ia,
        occString: am,
        page: p,
        pageSize: ps,
        sort,
      }
    );

    response.data = convertData(response.data);

    res.success(SUCCESS_CODES.FIND_HISTORY, response);
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
}, false);

const resetAlarmCount = wrapAsyncDBController(async (req, res) => {
  try {
    const alarmService = new AlarmService(req.dbConn);
    const alarmCount = await alarmService.resetAlarmCount(req.user.id);

    res.success(SUCCESS_CODES.ALARM_COUNT, alarmCount);
  }
  catch (err) {
    if (err instanceof errors.BaseCustomError) {
      throw err;
    }
    logger.error(err);
    throw ERROR_CODES.UNEXPECTED_ERROR;
  }
}, false);

module.exports = {
  findHistory,
  resetAlarmCount
};