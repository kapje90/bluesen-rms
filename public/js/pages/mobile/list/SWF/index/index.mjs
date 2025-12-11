import "/js/common/firebase.mjs";
import "/js/common/customSelect.mjs";
import {
  socket,
  TargetDataType,
  getMobileDeviceSrnByUrl,
  parseDt,
  getDiDt,
  setDiDt,
  getAiDt,
  setAiDt,
  isValid,
} from "/js/common/socketClient.mjs";
import { openLoading, closeLoading } from "/js/include/mobile/loading-wrap.mjs";
import { authenticatedFetch, getCsrfToken } from '/js/common/authenticatedFetch.mjs';
import { openFailPop } from '/js/include/mobile/fail-pop.mjs';

const contents = document.getElementById('contents');

const srn = getMobileDeviceSrnByUrl();

const tdType = [
  TargetDataType.SWF.DI, // 유량, 탁도, 세정 상태
  TargetDataType.SWF.AI, // 탁도, 염소, 이온, 수온, 전기전도 값
];

const isLoadedData = { ai: false, di: false };
const loadingState = {};

// 장치 구독
socket.on("connect", () => {
  socket.emit("subToDevice", { srn, tdType });
});

// 요청에 대한 응답: 성공
socket.on("success", (data) => {
  if (data.event === 'subToDevice') {
    if (data.request.tdType === TargetDataType.SWF.INFO_REQUEST)
      socket.emit("requestData", { srn, tdType: data.request.tdType, detail: data.request.detail });
    else
      socket.emit("requestData", { srn, tdType });

  }
  console.log('socket response succes', data);
});

// 요청에 대한 응답: 실패
socket.on("error", (data) => {
  console.error("socket response error", data.code);
});

/**
   * 
   * @param {Object} data 
   * @param {number} data.i5_ph_val
   * @param {number} data.i5_cl_val
   * @param {number} data.i5_tu_val
   * @param {number} data.i5_ec_val
   * @param {number} data.i5_water_temp_val
   * @param {number} data.driking_water_quality_result
   * @param {number} data.flowmeter_inst_val
   * @param {number} data.flowmeter_accum_val
   * @param {number} data.evalve_openrate_val
   * @param {number} data.pipe_pressure_val
   * @param {number} data.ctrlbox_temp_val
   * @param {number} data.driving_emission_val
   * @param {string} dt
   */
const updateAnalogData = (data, dt) => {
  const parsedDt = parseDt(dt);
  if (parsedDt <= getAiDt(contents)) return false;
  setAiDt(contents, parsedDt.getTime());

  if (data === null) {
    openFailPop('장치로부터 잘못된 형식의 아날로그 입력을 수신 받아 표시할 수 없는 데이터가 존재합니다.');
    return false;
  }

  const updateValue = (element, key, value, fixed = 2) => {
    const targetElement = element.querySelector(`[key="${key}"].num`);
    if (targetElement) {
      targetElement.textContent = isValid(value) && value.toFixed(fixed) || '--';
    }
  };

  updateValue(contents, 'i5_tu_val', data.i5_tu_val, 3); // 탁도
  updateValue(contents, 'i5_cl_val', data.i5_cl_val, 3); // 잔류염소
  updateValue(contents, 'i5_ph_val', data.i5_ph_val, 3); // 수소이온
  updateValue(contents, 'i5_ec_val', data.i5_ec_val); // 전기전도도
  updateValue(contents, 'i5_water_temp_val', data.i5_water_temp_val); // 수온

  const drikingWaterQualityResultElement = contents.querySelector(`[key=driking_water_quality_result]"`);
  if (drikingWaterQualityResultElement && data.driking_water_quality_result) {
    const titleEle = drikingWaterQualityResultElement.querySelector('div.big_t');
    const descriptionEle = drikingWaterQualityResultElement.querySelector('div.small_t');

    if (data.driking_water_quality_result === 1) {
      titleEle.textContent = "매우좋음";
      descriptionEle.textContent = "정기 점검만 필요, 문제없음";
      drikingWaterQualityResultElement.classList = `water_quality_status status01`;
    }
    else if (data.driking_water_quality_result === 2) {
      titleEle.textContent = "좋음";
      descriptionEle.textContent = "관찰 필요, 추가 모니터링 권장";
      drikingWaterQualityResultElement.classList = `water_quality_status status02`;
    }
    else if (data.driking_water_quality_result === 3) {
      titleEle.textContent = "점검중";
      descriptionEle.textContent = "장치 점검 중, 음용 금지";
      drikingWaterQualityResultElement.classList = `water_quality_status status03`;
    }
    else {
      titleEle.textContent = "나쁨";
      descriptionEle.textContent = "즉시 조치 필요, 음용 금지";
      drikingWaterQualityResultElement.classList = `water_quality_status status03`;
    }
  }

  document.getElementById('data-refresh-date').textContent =
    parsedDt.toLocaleString('sv').replace(/[-]/g, '.').replace(/[,]/g, '');

  return true;
};

/**
   * 
   * @param {Object} data 
   * @param {boolean} data.i5_sample_water_stts
   * @param {boolean} data.i5_tu_cleaning_stts
   * @param {boolean} data.i5_cl_cleaning_stts
   * @param {boolean} data.cl_driving_stts
   * @param {boolean} data.cl_select_stts
   * @param {boolean} data.tu_driving_stts
   * @param {boolean} data.tu_select_stts
   * @param {boolean} data.ph_driving_stts
   * @param {boolean} data.ph_select_stts
   * @param {boolean} data.ec_driving_stts
   * @param {boolean} data.ec_select_stts
   * @param {string} dt
   */
const updateDigitalData = (data, dt) => {
  const parsedDt = parseDt(dt);
  if (parsedDt <= getDiDt(contents)) return false;
  setDiDt(contents, parsedDt.getTime());

  if (data === null) {
    openFailPop('장치로부터 잘못된 형식의 디지털 입력을 수신 받아 표시할 수 없는 데이터가 존재합니다.');
    return false;
  }

  const updateCleaner = (element, key, value) => {
    const targetElement = element.querySelector(`[key="${key}"].state`);
    const button = targetElement.querySelector('button');
    if (targetElement && button && !isLoadedData.di) {
      targetElement.classList.remove('ing');
      button.disabled = false;
      if (value) {
        button.nextCleaning = 'stop';
        button.textContent = '세정중지';
      }
      else {
        button.nextCleaning = 'start';
        button.textContent = '세정시작';
      }
    }
  };

  // 유량
  const i5_sample_water_stts = contents.querySelector('[key="i5_sample_water_stts"].cnter_text');
  if (data.i5_sample_water_stts) {
    if (i5_sample_water_stts) {
      i5_sample_water_stts.textContent = 'Normal Flow';
      i5_sample_water_stts.classList.remove('orange');
    }
  }
  else {
    if (i5_sample_water_stts) {
      i5_sample_water_stts.textContent = 'Check Flow';
      i5_sample_water_stts.classList.add('orange');
    }
  }

  // 탁도세정
  updateCleaner(contents, 'i5_tu_cleaning_stts', data.i5_tu_cleaning_stts);
  // 잔류염소세정
  updateCleaner(contents, 'i5_cl_cleaning_stts', data.i5_cl_cleaning_stts);
};

/**
 * 세정시작 버튼
 * @param {"i5_tu_cleaning_open_ctrl"|"i5_cl_cleaning_open_ctrl"} key 
 */
const requestCleaning = (key, okAction, restoreAction) => {
  const deviceSrn = getMobileDeviceSrnByUrl();
  const url = `/api/devices/SWF/${deviceSrn}/DO`;
  const method = 'POST';
  const body = {};

  body[key] = true;

  authenticatedFetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'X-Csrf-Token': getCsrfToken('csrf_access_token'),
    },
    body: JSON.stringify(body),
  })
    .then(response => {
      return response.json();
    })
    .then(data => {
      if (data.data) {
        loadingState[data.data.request_time] = {
          okAction, restoreAction, timeoutId: setTimeout(() => {
            if (loadingState[data.data.request_time]) {
              const name = restoreAction ? restoreAction() + ' ' : '';
              openFailPop(`수신이 지연되어 ${name}명령의 실행여부를 확인할 수 없습니다.`);
              loadingState[data.data.request_time];
            }
          }, 10000)
        };
        socket.emit("subToDevice", {
          srn,
          tdType: TargetDataType.SWF.INFO_REQUEST,
          detail: `${data.data.request_time}/result`
        });
      }
      else {
        restoreAction && restoreAction();
        if (data.code === 'ERR_SRV_AUTH_018') openFailPop('권한이 없습니다.');
        else openFailPop('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
      }

    })
    .catch(err => {
      console.error(err);
      restoreAction && restoreAction();
      openFailPop('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
    });
};

const requestDatRefresh = (img, okAction, restoreAction) => {
  const deviceSrn = getMobileDeviceSrnByUrl();
  const url = `/api/devices/SWF/${deviceSrn}/refresh`;
  const method = 'POST';

  authenticatedFetch(url, {
    method,
    headers: {
      'X-Csrf-Token': getCsrfToken('csrf_access_token'),
    },
  })
    .then(response => {
      return response.json();
    })
    .then(data => {
      if (data.data) {
        // openFailPop('새 데이터 요청을 성공적으로 전송하였습니다.');
        loadingState[data.data.request_time] = {
          okAction, restoreAction, timeoutId: setTimeout(() => {
            if (loadingState[data.data.request_time]) {
              const name = restoreAction ? restoreAction() + ' ' : '';
              openFailPop(`수신이 지연되어 ${name}명령의 실행여부를 확인할 수 없습니다.`);
              loadingState[data.data.request_time];
            }
          }, 10000)
        };
        socket.emit("subToDevice", {
          srn,
          tdType: TargetDataType.SWF.INFO_REQUEST,
          detail: `${data.data.request_time}/result`
        });
      }
      else {
        restoreAction && restoreAction();
        if (data.code === 'ERR_SRV_AUTH_018') openFailPop('권한이 없습니다.');
        else openFailPop('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
      }
    })
    .catch(err => {
      console.error(err);
      restoreAction && restoreAction();
      openFailPop('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
    });
};

const _createCleaningAction = async (element, startKey, stopKey) => {
  if (!await openFailPop('제어명령을 실행하시겠습니까?', true)) return;
  const parent = element.closest('div.state');
  const titleEle = parent.previousElementSibling;
  parent.classList.add('ing');
  element.disabled = true;
  if (element.nextCleaning === 'start') {
    console.log('세정 시작!', startKey);
    requestCleaning(
      startKey,
      () => {
        parent.classList.remove('ing');
        element.disabled = false;
        element.nextCleaning = 'stop';
        element.textContent = '세정종료';
        return `"${titleEle.textContent}-세정시작"`;
      },
      () => {
        parent.classList.remove('ing');
        element.disabled = false;
        return `"${titleEle.textContent}-세정종료"`;
      }
    );
  }
  else if (element.nextCleaning === 'stop') {
    console.log('세정 종료!', stopKey);
    requestCleaning(
      stopKey,
      () => {
        parent.classList.remove('ing');
        element.disabled = false;
        element.nextCleaning = 'start';
        element.textContent = '세정시작';
        return `"${titleEle.textContent}-세정종료"`;
      },
      () => {
        parent.classList.remove('ing');
        element.disabled = false;
        return `"${titleEle.textContent}-세정시작"`;
      }
    );
  }
};

contents.querySelector('[key="i5_tu_cleaning_stts"].state button')
  .addEventListener(
    'click',
    (e) => _createCleaningAction(e.currentTarget, 'i5_tu_cleaning_open_ctrl', 'i5_tu_cleaning_close_ctrl')
  );
contents.querySelector('[key="i5_cl_cleaning_stts"].state button')
  .addEventListener(
    'click',
    (e) => _createCleaningAction(e.currentTarget, 'i5_cl_cleaning_open_ctrl', 'i5_cl_cleaning_close_ctrl')
  );
document.getElementById('data-refresh-btn').addEventListener('click', (e) => {
  const element = e.currentTarget;
  const img = element.querySelector('img');
  element.disabled = true;
  img.style.animation = '';
  requestDatRefresh(
    img,
    () => {
      element.disabled = false;
      img.style.animation = 'none';
      // return '"새로고침"';
    },
    () => {
      element.disabled = false;
      img.style.animation = 'none';
      return '"새로고침"';
    }
  );
});

// 구독된 장치에서 새로운 데이터 수신
socket.on("deviceData", (data) => {
  if (data.event === TargetDataType.SWF.AI) {
    updateAnalogData(data.data, data.dt);
    isLoadedData.ai = true;
  }
  else if (data.event === TargetDataType.SWF.DI) {
    updateDigitalData(data.data, data.dt);
    isLoadedData.di = true;
  }
  else if (data.event && data.event.startsWith(TargetDataType.SWF.INFO_REQUEST)) {
    if (!data.event.endsWith('/result')) return;

    const requestTime = data.event.split('/')[2];
    const actions = loadingState[requestTime];
    if (actions) {
      if (actions.timeoutId) clearTimeout(actions.timeoutId);
      if (data.data === 'success') {
        const actionName = actions.okAction();
        actionName && openFailPop(actionName + ' 명령을 올바르게 실행하였습니다.');
      }
      else {
        const actionName = actions.restoreAction();
        openFailPop(actionName + ' 요청 처리 중 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.');
      }
    }
  }
  else {
    if (!data.localEvent)
      console.error('Receipt of device data in an unexpected format :', data);
  }
});