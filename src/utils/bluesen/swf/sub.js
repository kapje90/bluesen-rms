const config = require('../../../../config');
const logger = require('../../../../logger');
const onem2m = require('../../onem2m/core');

const { REQUIRED_SUBSCRIPTION_LIST } = require('./define');
const { createNotiUrl, NET, SUB_NAME } = require('../utils');

const _getCntList = async (deviceSrn) => {
  try {
    const requests = REQUIRED_SUBSCRIPTION_LIST.map(async value => {
      const baseUrl = `${deviceSrn}/${value}`;
      const urls = [baseUrl];
      if (value === "Info") return urls;
      const result = await onem2m.get(baseUrl, {
        fu: 1,
        ty: 3,
      });
      if (result.err) return [];

      result["m2m:uril"].forEach(value => urls.push(value.replace(`${config.onem2m.csebase}/`, '')));
      return urls;
    });
    const aeRequest = async () => {
      const baseUrl = `${deviceSrn}`;
      const urls = [baseUrl + "/"];
      const result = await onem2m.get(baseUrl);
      if (result.err) return [];

      return urls;
    };
    requests.push(aeRequest());

    const allUrl = await Promise.all(requests);

    return allUrl.flat();
  }
  catch (err) {
    logger.error(err);
    return [];
  }
};

const _getCntWithoutSubList = async (deviceSrn) => {
  try {
    const allUrl = await Promise.all(
      REQUIRED_SUBSCRIPTION_LIST.map(async value => {
        const baseUrl = `${deviceSrn}/${value}`;
        const urls = [baseUrl];
        if (value === "Info") return urls;

        const cntResult = await onem2m.get(baseUrl, {
          fu: 1,
          ty: 3,
        });
        if (cntResult.err) return [];
        const cntsWithoutSub = await Promise.all(
          cntResult["m2m:uril"].map(async cntUrl => {
            try {
              const subResult = await onem2m.get(cntUrl, {
                fu: 1,
                ty: 23,
              });

              if (subResult.err || !subResult["m2m:uril"] || subResult["m2m:uril"].length === 0) {
                return cntUrl.replace(`${config.onem2m.csebase}/`, '');
              }

              const hasSubscription = await Promise.all(
                subResult["m2m:uril"].map(async subUrl => {
                  const subDetail = await onem2m.get(subUrl);
                  return subDetail?.["m2m:sub"]?.rn === SUB_NAME;
                })
              );

              if (!hasSubscription.includes(true)) {
                return cntUrl.replace(`${config.onem2m.csebase}/`, '');
              }

              return null;
            } catch (err) {
              logger.error(`Error checking subscription for ${cntUrl}:`, err);
              return null;
            }
          })
        );

        return [baseUrl, ...cntsWithoutSub.filter(url => url !== null)];
      })
    );

    return allUrl.flat();
  }
  catch (err) {
    logger.error('Error in _getCntList:', err);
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
    logger.error(err);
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
    logger.error(err);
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
    logger.error(err);
    return false;
  }
};

const resetSub = async (deviceSrn) => {
  await deleteSub(deviceSrn);
  return await createSub(deviceSrn);
};

const syncSub = async (deviceSrn) => {
  try {
    const cntList = await _getCntWithoutSubList(deviceSrn);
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
    logger.error(err);
    return false;
  }
};

module.exports = {
  createNotiUrl,
  deleteSub,
  resetSub,
  hasSub,
  createSub,
  syncSub
};