import "/js/common/firebase.mjs";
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
  TargetDataType.ADS.DI, // 유량, 탁도, 세정 상태
  TargetDataType.ADS.AI, // 탁도, 염소, 이온, 수온, 전기전도 값
];

let currentLoadingTarget = {};

// 장치 구독
socket.on("connect", () => {
  socket.emit("subToDevice", { srn, tdType });
});

// 요청에 대한 응답: 성공
socket.on("success", (data) => {
  if (data.event === 'subToDevice') {
    if (data.request.tdType === TargetDataType.ADS.INFO_REQUEST)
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
    if (value) {
      if (targetElement) {
        targetElement.classList.add('ing');
        button.disabled = true;
        button.textContent = '세정 중';
      }
    }
    else {
      if (targetElement) {
        targetElement.classList.remove('ing');
        button.disabled = false;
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
const requestCleaning = (key) => {
  const deviceSrn = getMobileDeviceSrnByUrl();
  const url = `/api/devices/ADS/${deviceSrn}/DO`;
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
        currentLoadingTarget.request_time = data.data.request_time;
        socket.emit("subToDevice", {
          srn,
          tdType: TargetDataType.ADS.INFO_REQUEST,
          detail: `${data.data.request_time}/result`
        });
      }
      else {
        closeLoading();
        if (data.code === 'ERR_SRV_AUTH_018') openFailPop('권한이 없습니다.');
        else openFailPop('실패하였습니다. 잠시 후 다시 시도해주세요.');
      }

    })
    .catch(err => {
      console.error(err);
      closeLoading();
      openFailPop('실패하였습니다. 잠시 후 다시 시도해주세요.');
    });
};

const requestDatRefresh = (img) => {
  if (!img.style.animation) return;

  const deviceSrn = getMobileDeviceSrnByUrl();
  const url = `/api/devices/ADS/${deviceSrn}/refresh`;
  const method = 'POST';

  img.style.animation = ``;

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
        currentLoadingTarget.img = img;
        currentLoadingTarget.request_time = data.data.request_time;
        socket.emit("subToDevice", {
          srn,
          tdType: TargetDataType.ADS.INFO_REQUEST,
          detail: `${data.data.request_time}/result`
        });
      }
      else {
        if (data.code === 'ERR_SRV_AUTH_018') openFailPop('권한이 없습니다.');
        else openFailPop('실패하였습니다. 잠시 후 다시 시도해주세요.');
      }
    })
    .catch(err => {
      openFailPop('실패하였습니다. 잠시 후 다시 시도해주세요.');
    });
};

contents.querySelector('[key="i5_tu_cleaning_stts"].state')
  .addEventListener('click', () => {
    console.log('세정 시작!', 'i5_tu_cleaning_open_ctrl');
    openLoading('요청을 전송 중 입니다.', '닫기');
    requestCleaning('i5_tu_cleaning_open_ctrl');
  });
contents.querySelector('[key="i5_cl_cleaning_stts"].state')
  .addEventListener('click', () => {
    console.log('세정 시작!', 'i5_cl_cleaning_open_ctrl');
    openLoading('요청을 전송 중 입니다.', '닫기');
    requestCleaning('i5_cl_cleaning_open_ctrl');
  });
document.getElementById('data-refresh-btn').addEventListener('click', (e) => {
  console.log('신규 장치 데이터 요청');
  const img = e.currentTarget.querySelector('img');
  requestDatRefresh(img);
});

// 구독된 장치에서 새로운 데이터 수신
socket.on("deviceData", (data) => {
  if (data.event === TargetDataType.ADS.AI) {
    updateAnalogData(data.data, data.dt);
  }
  else if (data.event === TargetDataType.ADS.DI) {
    updateDigitalData(data.data, data.dt);
  }
  else if (data.event && data.event.startsWith(TargetDataType.ADS.INFO_REQUEST)) {
    if (!data.event.endsWith('/result')) return;

    const requestTime = data.event.split('/')[2];
    if (currentLoadingTarget.request_time === requestTime) {
      if (currentLoadingTarget.img) {
        currentLoadingTarget.img.style.animation = 'none';
        currentLoadingTarget.img = undefined;
      }
      closeLoading();
      if (data.data !== 'success') {
        openFailPop('요청 처리가 실패하였습니다. 잠시 후 다시 시도해 주세요.');
      }
    }
  }
  else {
    if (!data.localEvent)
      console.error('Receipt of device data in an unexpected format :', data);
  }
});