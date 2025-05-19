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
  TargetDataType.UCX.DI,
  TargetDataType.UCX.AI, // 탁도, 염소, 이온, 수온, 전기전도 값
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
    if (data.request.tdType === TargetDataType.UCX.INFO_REQUEST)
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

const keyToInfo = {
  ph_val: {
    title: '수소이온(1)',
    unit: 'pH',
  },
  cl_val: {
    title: '잔류염소(1)',
    unit: '㎎/l',
  },
  tu_val: {
    title: '탁도(1)',
    unit: 'NTU',
  },
  ec_val: {
    title: '전기전도도(1)',
    unit: '㎲/㎝',
  },
  watertemp_val: {
    title: '수온(1)',
    unit: '℃',
  },
  color_val: {
    title: '수질계 색도(1)',
    unit: '',
  },
  ph2_val: {
    title: '수소이온(2)',
    unit: 'pH',
  },
  cl2_val: {
    title: '잔류염소(2)',
    unit: '㎎/l',
  },
  tu2_val: {
    title: '탁도(2)',
    unit: 'NTU',
  },
  ec2_val: {
    title: '전기전도도(2)',
    unit: '㎲/㎝',
  },
  watertemp2_val: {
    title: '수온(2)',
    unit: '℃',
  },
  color2_val: {
    title: '색도(2)',
    unit: '',
  },
  sample_water_stts: {
    title: '유량',
    unit: '',
  },
};

/**
   * 
   * @param {Object} data 
   * @param {number} data.ph_val
   * @param {number} data.cl_val
   * @param {number} data.tu_val
   * @param {number} data.ec_val
   * @param {number} data.watertemp_val
   * @param {number} data.color_val
   * @param {number} data.ph2_val
   * @param {number} data.cl2_val
   * @param {number} data.tu2_val
   * @param {number} data.ec2_val
   * @param {number} data.watertemp2_val
   * @param {number} data.color2_val
   * @param {number} data.sample_water_stts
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

  let count = 1;

  const updateValue = (key, value, fixed = 2) => {
    const targetElement = contents.querySelector(`[key="sensor-${count}"]`);
    if (targetElement) {
      const title = targetElement.querySelector('.title')
      const num = targetElement.querySelector('.num')
      const unit = targetElement.querySelector('.unit')

      title.textContent = keyToInfo[key].title;
      num.textContent = isValid(value) && value.toFixed(fixed) || '--';
      unit.textContent = keyToInfo[key].unit;

      count += 1;
    }
  };

  // 계측기, 추후 확정되면 작업 예정
  if (data.ph_val !== undefined)
    updateValue('ph_val', data.ph_val, 3);
  if (data.cl_val !== undefined)
    updateValue('cl_val', data.cl_val, 3);
  if (data.tu_val !== undefined)
    updateValue('tu_val', data.tu_val, 3);
  if (data.ec_val !== undefined)
    updateValue('ec_val', data.ec_val, 2);
  if (data.watertemp_val !== undefined)
    updateValue('watertemp_val', data.watertemp_val, 2);
  if (data.color_val !== undefined)
    updateValue('color_val', data.color_val);
  if (data.ph2_val !== undefined)
    updateValue('ph2_val', data.ph2_val, 3);
  if (data.cl2_val !== undefined)
    updateValue('cl2_val', data.cl2_val, 3);
  if (data.tu2_val !== undefined)
    updateValue('tu2_val', data.tu2_val, 3);
  if (data.ec2_val !== undefined)
    updateValue('ec2_val', data.ec2_val, 2);
  if (data.watertemp2_val !== undefined)
    updateValue('watertemp2_val', data.watertemp2_val, 2);
  if (data.color2_val !== undefined)
    updateValue('color2_val', data.color2_val);

  if (data.sample_water_stts !== undefined) {
    const targetElement = contents.querySelector(`[key="sensor-${count}"]`);
    if (targetElement) {
      const title = targetElement.querySelector('.title')
      const num = targetElement.querySelector('.num')

      title.textContent = keyToInfo[key].title;
      num.classList = 'cnter_text'
      if (data.sample_water_stts) {
        sample_water_stts.textContent = 'Normal Flow';
      }
      else {
        num.textContent = 'Check Flow';
        num.classList.add('orange');
      }

      count += 1;
    }
  }

  document.getElementById('data-refresh-date').textContent =
    parsedDt.toLocaleString('sv').replace(/[-]/g, '.').replace(/[,]/g, '');

  return true;
};

/**
   * 
   * @param {Object} data 
   * @param {boolean} data.tu_cleaning_stts
   * @param {boolean} data.cl_cleaning_stts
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

  // 탁도세정
  updateCleaner(contents, 'tu_cleaning_stts', data.tu_cleaning_stts);
  // 잔류염소세정
  updateCleaner(contents, 'cl_cleaning_stts', data.cl_cleaning_stts);
};

/**
 * 세정시작 버튼
 * @param {"tu_cleaning_open_ctrl"|"cl_cleaning_open_ctrl"} key 
 */
const requestCleaning = (key, okAction, restoreAction) => {
  const deviceSrn = getMobileDeviceSrnByUrl();
  const url = `/api/devices/UCX/${deviceSrn}/DO`;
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
          tdType: TargetDataType.UCX.INFO_REQUEST,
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
  const url = `/api/devices/UCX/${deviceSrn}/refresh`;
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
          tdType: TargetDataType.UCX.INFO_REQUEST,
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

contents.querySelector('[key="tu_cleaning_stts"].state button')
  .addEventListener(
    'click',
    (e) => _createCleaningAction(e.currentTarget, 'tu_cleaning_open_ctrl', 'tu_cleaning_close_ctrl')
  );
contents.querySelector('[key="cl_cleaning_stts"].state button')
  .addEventListener(
    'click',
    (e) => _createCleaningAction(e.currentTarget, 'cl_cleaning_open_ctrl', 'cl_cleaning_close_ctrl')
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
  if (data.event === TargetDataType.UCX.AI) {
    updateAnalogData(data.data, data.dt);
    isLoadedData.ai = true;
  }
  else if (data.event === TargetDataType.UCX.DI) {
    updateDigitalData(data.data, data.dt);
    isLoadedData.di = true;
  }
  else if (data.event && data.event.startsWith(TargetDataType.UCX.INFO_REQUEST)) {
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