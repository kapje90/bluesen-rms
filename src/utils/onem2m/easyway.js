const config = require('../../../config/onem2m');
const logger = require('../../../logger');
const onem2m = require('./core');
const { dateUtil } = require('../data');

/**
 * CNT 생성
 * @param {string} newResourceName 
 * @param {Object} [option] 
 * @param {string} [option.api] 
 * @param {boolean} [option.rr] 
 * @param {Array<string>} [option.poa] 
 * @param {string} [origin] 
 * @returns 
 */
const createAE = async (newResourceName, option = {}, origin = undefined) => {
  const aeRecive = await onem2m.create(
    2,
    '',
    '',
    { rn: newResourceName, ...option },
    null,
    origin ? origin : 'C'
  );

  return aeRecive;
};

/**
 * CNT 생성과 동시에 CIN 생성
 * @param {string} baseResource 
 * @param {string} newResourceName 
 * @param {any} content 
 * @param {{et: string}} [cntOptions]
 * @returns {Promise<{err: Object}|{cnt:Object, cin:Object}>}
 */
const createContainerAndContent = async (baseResource, newResourceName, content, cntOptions = {}) => {
  const ae = `${baseResource}/${newResourceName}`;

  // cnt 생성
  let cntRecive = await onem2m.create(
    3,
    baseResource,
    '',
    { ...cntOptions, rn: newResourceName }
  );
  if (cntRecive.err) {
    if (cntRecive.err.status === 409) {
      const cinRecive = await onem2m.get(`${ae}/la`);
      if (cinRecive.err) {
        cntRecive = await onem2m.get(ae);
      }
      else return cntRecive;
    }
    else return cntRecive;
  };
  const cnt = cntRecive['m2m:cnt'] || {};

  // cin 생성
  const cinRecive = await onem2m.create(
    4,
    baseResource,
    newResourceName,
    {
      con: content
    }
  );
  if (cinRecive.err) {
    await onem2m.delete(ae);
    return cinRecive;
  }
  const cin = cinRecive['m2m:cin'] || {};

  return { cnt, cin };
};

/**
 * 
 * @param {string} aeName 
 * @param {string} cntName 
 * @param {string} subscribeName 
 * @param {string} notiUrl 
 */
const createSub = async (aeName, cntName, subscribeName, notiUrl) => {
  const result = await onem2m.create(
    23,
    aeName,
    cntName,
    {
      rn: subscribeName,
      nu: notiUrl,
      net: 3,
    }
  );

  return result
}

/**
 * CNT 생성과 동시에 CIN 생성
 * @param {string} baseResource 
 * @param {string} newResourceName 
 * @param {string} subscribeName 
 * @param {string} notiUrl 
 * @param {any} content 
 * @param {{et: string}} [cntOptions]
 * @returns {Promise<{err: Object}|{cnt:Object, cin:Object}>}
 */
const createContainerAndContentAndSub = async (baseResource, newResourceName, subscribeName, notiUrl, content, cntOptions) => {
  const result = await createContainerAndContent(baseResource, newResourceName, content, cntOptions);
  await createSub(baseResource, newResourceName, subscribeName, notiUrl);

  return result;
};

/**
 * CNT 생성(LBL과 함께)과 동시에 CIN 생성
 * @param {string} baseResource 
 * @param {string} newResourceName 
 * @param {Array<string>} lbl 
 * @param {any} content 
 * @param {{et: string}} [cntOptions]
 * @returns {Promise<{err: Object}|{cnt:Object, cin:Object}>}
 */
const createContainerWithLblAndContent = async (baseResource, newResourceName, lbl, content, cntOptions = {}) => {
  const ae = `${baseResource}/${newResourceName}`;

  // cnt 생성
  let cntCreateRecive = await onem2m.create(
    3,
    baseResource,
    '',
    { ...cntOptions, rn: newResourceName, lbl }
  );
  if (cntCreateRecive.err) {
    if (cntCreateRecive.err.status === 409) {
      cntCreateRecive = await onem2m.get(ae);
    }
    else return cntCreateRecive;
  };

  // cnt lbl 수정
  const cntUpdateRecive = await onem2m.update(ae, { "m2m:cnt": { lbl } });
  if (cntUpdateRecive.err) {
    onem2m.delete(ae);
    return cntUpdateRecive;
  }
  const cnt = cntUpdateRecive['m2m:cnt'] || {};

  // cin 생성
  const cinRecive = await onem2m.create(
    4,
    baseResource,
    newResourceName,
    {
      con: content
    }
  );
  if (cinRecive.err) {
    onem2m.delete(ae);
    return cinRecive;
  }
  const cin = cinRecive['m2m:cin'] || {};

  return { cnt, cin };
};

const createContainerWithLblAndContentAndSub = async (baseResource, newResourceName, lbl, subscribeName, notiUrl, content, cntOptions) => {
  const result = await createContainerWithLblAndContent(baseResource, newResourceName, lbl, content, cntOptions);
  await createSub(baseResource, newResourceName, subscribeName, notiUrl);
  return result;
};

/**
 * CNT 생성
 * @param {string} baseResource 
 * @param {string} newResourceName 
 * @param {{et: string}} [cntOptions] 
 * @returns 
 */
const createContainer = async (baseResource, newResourceName, cntOptions) => {
  const cntRecive = await onem2m.create(
    3,
    baseResource,
    '',
    { ...cntOptions, rn: newResourceName }
  );

  return cntRecive;
};

/**
 * 
 * @param {string} aeResource 
 * @param {string} cntResource 
 * @param {*} con 
 * @returns 
 */
const createContent = async (aeResource, cntResource, con) => {
  const cinRecive = await onem2m.create(
    4,
    aeResource,
    cntResource,
    { con }
  );

  return cinRecive;
};

/**
 * 
 * @param {string} aeResource 
 * @param {string} cntResource 
 * @param {*} con 
 * @returns 
 */
const createContentOrLastContainer = async (aeResource, cntResource, con) => {
  const cinRecive = await createContent(aeResource, cntResource, con);
  if (cinRecive.err && cinRecive.err.status === 404) {
    const list = cntResource.split('/');

    const baseResource = `${aeResource}${list.length > 1 ? '/' : ''}${list.slice(0, list.length - 1).join('/')}`;
    const contanierName = list[list.length - 1];

    const recive = await createContainerAndContent(baseResource, contanierName, con);
    return recive.err ? recive : recive.cin;
  }

  return cinRecive;
};

/**
 * resource의 cr 값을 가져옴(UPDATE, DELETE할 때 필요)
 * @param {string} resourceName 
 * @returns 
 */
const getCreator = async (resourceName) => {
  const resourceRecive = await onem2m.get(resourceName);
  if (resourceRecive.err) return null;

  const cr = (
    resourceRecive["m2m:ae"]?.aei ||
    resourceRecive["m2m:cnt"]?.cr ||
    resourceRecive["m2m:cin"]?.cr ||
    resourceRecive["m2m:sub"]?.cr ||
    resourceRecive["m2m:grp"]?.cr
  );

  return cr;
};

/**
 * resource 삭제
 * @param {string} resourceName 
 * @returns 
 */
const deleteResource = async (resourceName) => {
  let deleteRecive = null;
  const cr = await getCreator(resourceName);
  if (cr && !cr.err)
    deleteRecive = await onem2m.delete(resourceName, {}, undefined, cr);
  else
    deleteRecive = await onem2m.delete(resourceName);

  return deleteRecive;
};

/**
 * 
 * @param {string} baseResource 
 * @param {string} resoureName 
 * @param {Array<string>} mid 
 */
const _createContentGroup = async (baseResource, resoureName, mid) => {
  const grpRecive = await onem2m.create(9, baseResource, '', {
    rn: resoureName,
    mt: 4,
    mnm: mid.length,
    mid,
  });
  return grpRecive;
};

/**
 * 
 * @param {string} baseResource 
 * @param {Array<string>} mid 
 */
const _updateContentGroup = async (baseResource, mid) => {
  const nowAfter2Minute = new Date();
  nowAfter2Minute.setMinutes(nowAfter2Minute.getMinutes() + 2);

  const grpRecive = await onem2m.update(baseResource, {
    "m2m:grp": {
      mnm: mid.length,
      mid,
    }
  });
  return grpRecive;
};

/**
 * 그룹을 생성, 만약 이미 존재한다면 MID를 갱신
 * @param {string} baseResource 
 * @param {string} resoreceName 
 * @param {Array<string>} mid 
 */
const createOrUpdateContentGroup = async (baseResource, resoreceName, mid) => {
  // console.time('createOrUpdateContentGroup')
  const createRecive = await _createContentGroup(baseResource, resoreceName, mid);
  if (createRecive.err) {
    if (createRecive.err.status === 409) {
      const updateRecive = await _updateContentGroup(`${baseResource}/${resoreceName}`, mid);
      // console.timeEnd('createOrUpdateContentGroup')
      return updateRecive;
    }
  }

  // console.timeEnd('createOrUpdateContentGroup')
  return createRecive;
};

/**
 * GRP resource 명을 통해 팬 아웃값을 파싱하여 리턴함
 * @param {string} resoureName 
 * @returns 
 */
const getGroupDataWithContent = async (resoureName) => {
  if (!resoureName.endsWith('/fopt')) resoureName = resoureName + '/fopt';

  const result = [];
  // console.time('getGroupDataWithContent')
  const recive = await onem2m.get(resoureName);
  // console.timeEnd('getGroupDataWithContent')
  if (recive.err) return result;
  const rspList = recive["m2m:agr"]?.["m2m:rsp"] || [];
  for (const rsp of rspList) {
    if (rsp.rsc !== "2000") continue;

    const fr = rsp.fr;
    const frSplit = fr.split('/');
    const cin = rsp.pc["m2m:cin"];

    result.push({
      fr: frSplit,
      rn: frSplit[frSplit.length - 2],
      cin
    });
  }

  return result;
};

/**
 * 어떤 키 값을 통해 원하는 CIN 리스트로 부터 데이터를 한번에 가져옴. 
 * @param {any} someKey 
 * @param {Array<string>} inputMid 
 * @returns 
 */
const getDataByTempGroup = async (someKey, inputMid) => {
  if (!Array.isArray(inputMid) || !inputMid.length) return [];

  const groupName = `${someKey}+${dateUtil.getPreciseISOString()}`;
  const resourceName = `${config.aeRn}/${groupName}`;
  const mid = inputMid.map(value => `${value}/la`);
  const createRecive = await createOrUpdateContentGroup(
    config.aeRn,
    groupName,
    mid
  );

  if (createRecive.err) return createRecive;

  const groupRecive = await getGroupDataWithContent(`${resourceName}/fopt`);
  if (createRecive.err) {
    deleteResource(resourceName).catch(err => logger.error('getDataByTempGroup delete fail1', err));
    return groupRecive;
  }

  deleteResource(resourceName).catch(err => logger.error('getDataByTempGroup delete fail2', err));
  return groupRecive;
};

/**
 * onem2m 시간 문자열 방식을 Date 객체로 파싱
 * @param {string} s 
 * @returns 
 */
const parseDateTime = s => {
  if (typeof s !== 'string') return new Date(0);
  return new Date(s.replace(/^(\d{4})(\d{2})(\d{2})[T]?(\d{2})(\d{2})(\d{2})$/, '$1-$2-$3T$4:$5:$6Z'));
};

/**
 * Date 객체를 onem2m 시간 문자열로 변환
 * @param {Date} d 
 * @returns 
 */
const stringfyDateTime = (d) => d.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}Z$/, '');

/**
 * onem2m.core.get을 사용하여 페이지네이션된 데이터를 모두 가져오는 유틸리티 함수
 * @param {string} path - API 경로
 * @param {Object} params - onem2m.core.get 파라미터
 * @param {Function} processData - (response) => processedData
 * @param {Function} mergeData - (accumulated, newData) => mergedData
 * @returns {Promise<any>}
 */
const fetchAllOnem2mData = async (
  path,
  params = {},
  processData,
  mergeData
) => {
  let allData = [];
  let currentOffset = 0;

  while (true) {
    // offset 파라미터 추가
    const response = await onem2m.get(path, {
      ...params,
      ofst: currentOffset
    });

    // 에러 체크
    if (response.err) {
      return response;
    }

    // 데이터 처리
    const processedData = processData(response);
    allData = mergeData(allData, processedData);

    // 다음 페이지 체크 (기본 2000개 기준)
    const dataCount = Array.isArray(processedData) ? processedData.length : 0;
    if (dataCount < 2000) {
      break;
    }

    currentOffset += 2000;

    // 레이트 리밋 방지를 위한 짧은 대기
    await new Promise(resolve => setTimeout(resolve, 100));
  }

  return allData;
};

module.exports = {
  createAE,
  createSub,
  createContainerAndContent,
  createContainerWithLblAndContent,
  createContainer,
  createContent,
  createContentOrLastContainer,
  getCreator,
  deleteResource,
  getGroupDataWithContent,
  createOrUpdateContentGroup,
  getDataByTempGroup,
  parseDateTime,
  stringfyDateTime,
  createContainerAndContentAndSub,
  createContainerWithLblAndContentAndSub,
  fetchAllOnem2mData
};