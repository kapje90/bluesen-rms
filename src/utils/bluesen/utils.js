const config = require('../../../config');
const logger = require('../../../logger');

/**
 *
 * @param {string} sur 
 * @returns {{aeId: string, cnt: string, prn: string}}
 */
const parseAeAndCntFromSur = (sur) => {
  const parts = sur.split('/');
  const cntPath = parts.slice(2, -1);
  const cnt = cntPath.join('/');

  return {
    aeId: parts[1],
    prn: cntPath.length > 0 ? cntPath[cntPath.length - 1] : null,
    cnt
  };
};

/**
 * 
 * @param {string} topic
 * @param {Object} message
 */
const parseNotification = (topic, message) => {
  const result = {
    rqi: message.rqi,
    ri: null,
    aeId: null,
    sur: null,
    net: null,
    cnt: null,
    prn: null,
    rn: null,
    lbl: null,
    con: null,
    st: null,
    ct: null,
    lt: null,
    resourceType: null,
  };
  try {
    const notiContent = message.pc['m2m:sgn'];
    const sur = notiContent.sur;
    const { aeId, cnt, prn } = parseAeAndCntFromSur(sur);

    const nev = notiContent.nev;
    const net = nev.net;

    result.aeId = aeId;
    result.sur = sur;
    result.net = net;
    result.cnt = cnt;
    result.prn = prn;

    if (nev.rep) {
      if (nev.rep['m2m:cnt']) {
        const cntContent = nev.rep['m2m:cnt'];
        result.ri = cntContent.ri;
        result.rn = cntContent.rn;
        result.lbl = cntContent.lbl ?? null;
        result.ct = cntContent.ct;
        result.lt = cntContent.lt;
        result.st = cntContent.st;
        result.resourceType = 'cnt';
      }
      else if (nev.rep['m2m:cin']) {
        const cinContent = nev.rep['m2m:cin'];
        result.ri = cinContent.ri;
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

    result.error = error.message;
    return result;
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