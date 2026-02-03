const logger = require('../../../logger');

const DeviceRepository = require('../repository/device');
const { withConnection } = require('../../../config/db');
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

  async getDeviceListWithUtils(uIdx, type_name = undefined) {
    let deviceList = [];
    if (Array.isArray(type_name)) {
      // 여러 타입에 대해 병렬로 조회 후 합침
      const results = await Promise.all(type_name.map(type => this.#device.findListWithTypeNameByUIdx(uIdx, type)));
      deviceList = results.flat();
      // 중복 제거 (필요한 경우)
      deviceList = Array.from(new Map(deviceList.map(item => [item.srn, item])).values());
    } else {
      deviceList = await this.#device.findListWithTypeNameByUIdx(uIdx, type_name) || [];
    }
    const cityList = new Set();
    const srnToTypeObj = Object.fromEntries(
      deviceList.map(value => {
        cityList.add(value.city);
        try {
          value.extra_json = JSON.parse(value.extra_json);
        }
        catch {
          value.extra_json = {};
        }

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
    const devices = await withConnection(async (conn) => {
      const deviceRep = new DeviceRepository(conn);
      return await deviceRep.findAllDeviceSrn();
    });
    for (const device of devices) {
      const sub = bluesen[device.type_name]?.sub;
      const result = await sub.createSub(device.srn);
      logger.info(`${device.type_name} ${device.srn} sync subscriptions result :`, result);
    }
  };

  static async clear() {
    const devices = await withConnection(async (conn) => {
      const deviceRep = new DeviceRepository(conn);
      return await deviceRep.findAllDeviceSrn();
    });
    for (const device of devices) {
      const sub = bluesen[device.type_name]?.sub;
      const result = await sub.deleteSub(device.srn);
      logger.info(`${device.type_name} ${device.srn} subscriptions delete result :`, result);
    }
  };

  static async getBySrn(src) {
    const device = await withConnection(async (conn) => {
      const deviceRep = new DeviceRepository(conn);
      return await deviceRep.findWithTypeNameBySrn(src);
    });

    return device;
  }

  static async update(srn, city, address, lat, lng, install_dt, extra_json) {
    const success = await withConnection(async (conn) => {
      const deviceRep = new DeviceRepository(conn);
      const device = await deviceRep.findBySrn(srn);
      if (!device) return false;

      return await deviceRep.updateDevice(
        device.idx,
        {
          srn,
          type: device.type,
          city,
          address,
          lat,
          lng,
          install_dt,
          extra_json: typeof extra_json === "string" ? extra_json : JSON.stringify(extra_json)
        }
      );
    });

    return success;
  }
}

module.exports = DeviceService;