const SessionRepository = require('../repository/session');
const errors = require('../../utils/response/errors');

/**
 * @typedef CustomUserAgentInfo
 * @type {import("express-useragent").Details & {ip:string}}
 */

const ERROR_CODES = {
  NOT_FOUND_SESSION: new errors.BadRequestError(
    "ERR_SRV_FCM_001",
    "Unable to update settings because session not found"
  ),
  ALEADY_REGIST: new errors.BadRequestError(
    "ERR_SRV_FCM_002",
    "The token is already registered in the current session."
  ),
  HASTY_UPDATE: new errors.BadRequestError(
    "ERR_SRV_FCM_003",
    "No Token Registered Please register first."
  ),
  UNEXPETED_NITI_ERROR: new errors.InternalServerError(
    "ERR_SRV_FCM_004",
    "Unexpected error"
  )
};

class FCMService {
  #conn;
  #session;

  /**
   * @param {import("mysql2/promise").PoolConnection} conn 
   */
  constructor(conn) {
    this.#conn = conn;
    this.#session = new SessionRepository(this.#conn);
  }

  /**
   * 
   * @param {string} id 
   * @returns 
   */
  async tokenInfo(id) {
    const tokenInfo = await this.#session.findOnlyFCMById(id);
    if (!tokenInfo) throw ERROR_CODES.NOT_FOUND_SESSION;
    return {
      activation: Boolean(tokenInfo.fcm_activation),
      has_token: tokenInfo.fcm_token ? true : false
    };
  }


  /**
   * 
   * @param {string} id 
   * @param {string} token 
   * @param {CustomUserAgentInfo} info 
   */
  async initRegistToken(id, token, info) {
    const tokenInfo = await this.#session.findOnlyFCMById(id);
    if (!tokenInfo) throw ERROR_CODES.NOT_FOUND_SESSION;
    if (tokenInfo.fcm_token)
      throw ERROR_CODES.ALEADY_REGIST;

    const success = await this.#session.registFCMToken(id, token, JSON.stringify(info));
    return success;
  }

  /**
   * 
   * @param {string} id 
   * @param {string} token 
   * @param {CustomUserAgentInfo} info 
   */
  async registToken(id, token, info) {
    const tokenInfo = await this.#session.findOnlyFCMById(id);
    if (!tokenInfo) throw ERROR_CODES.NOT_FOUND_SESSION;
    if (tokenInfo.fcm_token === token)
      return true;
      
    const success = await this.#session.registFCMToken(id, token, JSON.stringify(info));
    return success;
  }

  /**
   * 
   * @param {string} id 
   * @param {CustomUserAgentInfo} info 
   * @param {string} [token] 
   * @param {boolean} [onoff] 
   */
  async updateFCMInfo(id, info, token = undefined, onoff = undefined) {
    const tokenInfo = await this.#session.findOnlyFCMById(id);
    if (!tokenInfo) throw ERROR_CODES.NOT_FOUND_SESSION;
    if (token && !tokenInfo.fcm_token)
      throw ERROR_CODES.HASTY_UPDATE;

    const updateToken = token !== undefined ? token : tokenInfo.fcm_token;
    const updateOnoff = onoff !== undefined ? onoff : tokenInfo.fcm_activation;

    const success = await this.#session.updateFCM(id, updateToken, updateOnoff, JSON.stringify(info));
    return success;
  }
}

module.exports = FCMService;