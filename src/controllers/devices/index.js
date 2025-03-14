
const { wrapAsyncDBController } = require('../../middleware/asyncWrapper');

const RolesRepository = require('../../core/repository/roles');
const DeviceRepository = require('../../core/repository/device');

const DownloadService = require('../../core/service/download');

const errors = require('../../utils/response/errors');

const SUCCESS_CODES = {
  DEVICES: 'CTR_DVCS_IDX_001',
};

const ERROR_CODES = {
  UNEXPECTED_ERROR: new errors.InternalServerError(
    'ERR_CTR_DVCS_IDX_001',
    'Unexpected error during ADS devices processing'
  ),
};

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

module.exports = {
  ADS: require('./ADS'),
  history: require('./history'),
  getDevices,
};