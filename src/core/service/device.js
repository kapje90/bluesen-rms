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
            city: value.city,
          }
        ];
      })
    );

    return { deviceList, srnToTypeObj, cityList };
  }

  /**
   * @param {import("socket.io").Server} io
   * @param {boolean} [checkSub]
   */
  static async init(io, checkSub = true) {
    DeviceService.io = io;

    if (checkSub) {
      await withTransaction(async (conn) => {
        const deviceRep = new DeviceRepository(conn);
        const devices = await deviceRep.findAllDeviceSrn();
        for (const device of devices) {
          const sub = bluesen[device.type_name]?.sub;
          // const result = await sub.resetSub(device.srn);
          // console.log(`${device.type_name} ${device.srn} reset subscriptions result :`, result);
          const hasSub = await sub?.hasSub(device.srn);
          if (hasSub === true) {
            console.log(`${device.type_name} ${device.srn} already subscribed`);
          }
          else if (hasSub === false) {
            const result = await sub.resetSub(device.srn);
            console.log(`${device.type_name} ${device.srn} reset subscriptions result :`, result);
          }
          else {
            console.log(`${device.type_name} ${device.srn} unsubscribed`);
          }
        }
      });
    }
  };
}

module.exports = DeviceService;