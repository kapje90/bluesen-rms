const config = require('../../../config');
const logger = require('../../../logger');

/**
 *
 * @param {string} sur 
 * @returns {{aeId: string, cnt: string}}
 */
const parseAeAndCntFromSur = (sur) => {
  const parts = sur.split('/');
  const cnt = parts.slice(2, -1).join('/');

  return {
    aeId: parts[1],
    cnt: cnt
  };
};

/**
 * 
 * @param {string} topic
 * @param {Object} message
 */
const parseNotification = (topic, message) => {
  try {
    const notiContent = message.pc['m2m:sgn'];
    const sur = notiContent.sur;
    const { aeId, cnt } = parseAeAndCntFromSur(sur);

    const nev = notiContent.nev;
    const net = nev.net;

    const result = {
      rqi: message.rqi,
      aeId,
      sur,
      net,
      cnt,
      rn: null,
      lbl: null,
      con: null,
      st: null,
      ct: null,
      lt: null,
      resourceType: null,
    };

    if (nev.rep) {
      if (nev.rep['m2m:cnt']) {
        const cntContent = nev.rep['m2m:cnt'];
        result.rn = cntContent.rn;
        result.lbl = cntContent.lbl ?? null;
        result.ct = cntContent.ct;
        result.lt = cntContent.lt;
        result.st = cntContent.st;
        result.resourceType = 'cnt';
      }
      else if (nev.rep['m2m:cin']) {
        const cinContent = nev.rep['m2m:cin'];
        result.rn = cinContent.rn;
        result.con = cinContent.con;
        result.st = cinContent.st;
        result.ct = cinContent.ct;
        result.lt = cinContent.lt;
        result.resourceType = 'cin';
      }
    }

    return result;

  } catch (error) {
    logger.error('Error parsing notification:', {
      errorMessage: error.message,
      errorStack: error.stack,
      topic,
      messageStructure: message ? Object.keys(message) : null
    });

    return {
      rqi: message.rqi,
      aeId: null,
      sur: null,
      net: null,
      cnt: null,
      rn: null,
      lbl: null,
      con: null,
      st: null,
      ct: null,
      lt: null,
      resourceType: null,
      error: error.message
    };
  }
};


const createNotiUrl = () => {
  const ip = config.onem2m.mqtt.host;
  const port = config.onem2m.mqtt.port;
  const protocol = config.onem2m.mqtt.protocol;
  return `${protocol}://${ip}:${port}/${config.onem2m.aeRn}`;
};

const NET = Object.freeze({
  UPDATE: 1,
  DELETE: 2,
  CREATE_CHILD: 3,
  DELETE_CHILD: 4,
  SELF: [1, 2],
  CHILD: [3, 4],
  FAMILY: [1, 2, 3, 4],
});

const SUB_NAME = `${config.onem2m.aeRn}_sub`;

module.exports = {
  parseNotification,
  createNotiUrl,
  NET,
  SUB_NAME,
};