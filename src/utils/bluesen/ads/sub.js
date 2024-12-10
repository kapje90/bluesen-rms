const config = require('../../../../config');
const onem2m = require('../../onem2m/core');

const { REQUIRED_SUBSCRIPTION_LIST } = require('./define');
const { createNotiUrl, NET, SUB_NAME } = require('../utils');

const _getCntList = async (deviceSrn) => {
  try {
    const allUrl = await Promise.all(
      REQUIRED_SUBSCRIPTION_LIST.map(async value => {
        const baseUrl = `${deviceSrn}/${value}`;
        const urls = [baseUrl];
        const result = await onem2m.get(baseUrl, {
          fu: 1,
          ty: 3,
        });
        if (result.err) return [];

        result["m2m:uril"].forEach(value => urls.push(value.replace(`${config.onem2m.csebase}/`, '')));
        return urls;
      })
    );

    return allUrl.flat();
  }
  catch (err) {
    console.error(err);
    return [];
  }
};

const deleteSub = async (deviceSrn) => {
  try {
    const cntList = await _getCntList(deviceSrn);
    const subes = cntList.map(value => onem2m.delete(`${value}/${SUB_NAME}`));

    const responses = await Promise.allSettled(subes);
    return responses.every((response) => response.status === "fulfilled" && response.value ? true : false);
  }
  catch (err) {
    console.error(err);
    return false;
  }
};

/**
 * 
 * @param {string} deviceSrn 
 * @returns 
 */
const hasSub = async (deviceSrn) => {
  try {
    const cntList = await _getCntList(deviceSrn);
    const subes = cntList.map(value => onem2m.get(`${value}/${SUB_NAME}`));
    const responses = await Promise.allSettled(subes);
    return responses.every((response) => response.status === "fulfilled" && !response.value.err ? true : false);
  }
  catch (err) {
    console.error(err);
    return false;
  }
};

/**
 * 
 * @param {string} deviceSrn 
 * @returns 
 */
const createSub = async (deviceSrn) => {
  try {
    const cntList = await _getCntList(deviceSrn);
    const subes = cntList
      .map(value => onem2m.create(
        23,
        deviceSrn,
        value.replace(`${deviceSrn}/`, ''),
        {
          rn: SUB_NAME,
          nu: createNotiUrl(),
          net: NET.CREATE_CHILD,
        }
      ));

    const responses = await Promise.allSettled(subes);
    return responses.every((response) => response.status === "fulfilled" && response.value ? true : false);
  }
  catch (err) {
    console.error(err);
    return false;
  }
};

const resetSub = async (deviceSrn) => {
  await deleteSub(deviceSrn);
  return await createSub(deviceSrn);
};

module.exports = {
  createNotiUrl,
  deleteSub,
  resetSub,
  hasSub,
  createSub,
};