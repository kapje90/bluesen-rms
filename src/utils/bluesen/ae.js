const config = require('../../../config/onem2m');
const logger = require('../../../logger');
const onem2m = require('../onem2m');

const createBluesenAE = async () => {
  try {
    const recive = await onem2m.core.create(2, '', '', {
      rn: config.aeRn,
      api: config.api
    });
    if (recive.err) return false;

    return true;
  }
  catch (err) {
    logger.error(err);
    return false;
  }
};

const deleteBluesenAE = async () => {
  try {
    const recive = await onem2m.deleteResource(config.aeRn);
    return recive;
  }
  catch (err) {
    logger.error(err);
    return false;
  }
};

const hasBluesenAE = async () => {
  try {
    const recive = await onem2m.core.get(config.aeRn);
    if (recive.err) return false;
    return true;
  }
  catch (err) {
    logger.error(err);
    return false;
  }
};

const resetBluesenAE = async () => {
  await deleteBluesenAE();
  return await createBluesenAE();
};

const _BLUESEN_CNT_LIST = [];

const createBluesenCNT = async () => {
  try {
    const subes = _BLUESEN_CNT_LIST
      .map(value => onem2m.createContainer(config.aeRn, value));

    const responses = await Promise.allSettled(subes);
    return responses.every((response) => response.status === "fulfilled" && response.value ? true : false);
  }
  catch (err) {
    logger.error(err);
    return false;
  }
};

const deleteBluesenCNT = async () => {
  try {
    const subes = _BLUESEN_CNT_LIST.map(value => onem2m.deleteResource(`${config.aeRn}/${value}}`));

    const responses = await Promise.allSettled(subes);
    return responses.every((response) => response.status === "fulfilled" && response.value ? true : false);
  }
  catch (err) {
    logger.error(err);
    return false;
  }
};

const hasBluesenCNT = async () => {
  try {
    const subes = _BLUESEN_CNT_LIST.map(value => onem2m.core.get(`${config.aeRn}/${value}`));
    const responses = await Promise.allSettled(subes);
    return responses.every((response) => response.status === "fulfilled" && !response.value.err ? true : false);
  }
  catch (err) {
    logger.error(err);
    return false;
  }
};

const resetBluesenCNT = async () => {
  await deleteBluesenCNT();
  return await createBluesenCNT();
}

module.exports = {
  createBluesenAE,
  deleteBluesenAE,
  hasBluesenAE,
  resetBluesenAE,
  createBluesenCNT,
  deleteBluesenCNT,
  hasBluesenCNT,
  resetBluesenCNT,
};