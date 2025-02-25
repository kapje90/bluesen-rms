const logger = require('../../../logger');

const DeviceRepository = require('../repository/device');
const { withTransaction } = require('../../../config/db');
const bluesen = require('../../utils/bluesen');

class DeviceService {
  /**
   * @type {import("socket.io").Server}
   */
  static io;

  #conn;
  #device;

  /**
   * 
   * @param {import("mysql2/promise").PoolConnection} conn 
   */
  constructor(conn) {
    this.#conn = conn;
    this.#device = new DeviceRepository(this.#conn);
  }

  async getDeviceListWithUtils(uIdx) {
    const deviceList = await this.#device.findListWithTypeNameByUIdx(uIdx) || [];
    const cityList = new Set();
    const srnToTypeObj = Object.fromEntries(
      deviceList.map(value => {
        cityList.add(value.city);
        return [
          value.srn,
          {
            srn: value.srn,
            address: value.address,
            type: value.type_name,
            typeDescription: value.type_description,
            city: value.city,
          }
        ];
      })
    );

    return { deviceList, srnToTypeObj, cityList };
  }

  /**
   * @param {import("socket.io").Server} io
   */
  static async bind(io) {
    DeviceService.io = io;
  };

  static async init() {
    await withTransaction(async (conn) => {
      const deviceRep = new DeviceRepository(conn);
      const devices = await deviceRep.findAllDeviceSrn();
      for (const device of devices) {
        const sub = bluesen[device.type_name]?.sub;
        const result = await sub.createSub(device.srn);
        logger.info(`${device.type_name} ${device.srn} sync subscriptions result :`, result);
      }
    });
  };

  static async clear() {
    await withTransaction(async (conn) => {
      const deviceRep = new DeviceRepository(conn);
      const devices = await deviceRep.findAllDeviceSrn();
      for (const device of devices) {
        const sub = bluesen[device.type_name]?.sub;
        const result = await sub.deleteSub(device.srn);
        logger.info(`${device.type_name} ${device.srn} subscriptions delete result :`, result);
      }
    });
  };
}

module.exports = DeviceService;