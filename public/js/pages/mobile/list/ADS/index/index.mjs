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

/** 마지막 수신 데이터(DI 또는 AI) 시각 - 데스크톱과 동일 기준으로 표시용 */
let lastReceivedDataDt = 0;

const tdType = [
  TargetDataType.ADS.DI, // 유량, 탁도, 세정 상태
  TargetDataType.ADS.AI, // 탁도, 염소, 이온, 수온, 전기전도 값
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

  updateLastReceivedTimeDisplay(parsedDt);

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

  updateLastReceivedTimeDisplay(parsedDt);
};

/**
 * 마지막 수신 데이터(DI 또는 AI) 시각으로 하단 시간 표시 갱신.
 * DI/AI 중 더 최신 dt일 때만 갱신하여 데스크톱과 동일 기준 유지.
 * @param {Date} parsedDt
 */
function updateLastReceivedTimeDisplay(parsedDt) {
  const t = parsedDt.getTime();
  if (t <= lastReceivedDataDt) return;
  lastReceivedDataDt = t;
  const el = document.getElementById('data-refresh-date');
  if (el) el.textContent = parsedDt.toLocaleString('sv').replace(/[-]/g, '.').replace(/[,]/g, '');
}

/**
 * 세정시작 버튼
 * @param {"i5_tu_cleaning_open_ctrl"|"i5_cl_cleaning_open_ctrl"} key 
 */
const requestCleaning = (key, okAction, restoreAction) => {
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
          tdType: TargetDataType.ADS.INFO_REQUEST,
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
  const url = `/api/devices/ADS/${deviceSrn}/refresh`;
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
        const requestTime = data.data.request_time;
        loadingState[requestTime] = {
          okAction, 
          restoreAction, 
          receivedData: [], // 수신한 데이터 이력 저장
          startTime: Date.now(), // 요청 시작 시간
          timeoutId: setTimeout(() => {
            if (loadingState[requestTime]) {
              const name = restoreAction ? restoreAction() + ' ' : '';
              const state = loadingState[requestTime];
              const elapsedTime = Date.now() - state.startTime;
              const receivedCount = state.receivedData.length;
              
              // 타임아웃 원인 분석
              let reason = '';
              if (receivedCount === 0) {
                reason = '\n\n원인: 장비로부터 응답을 전혀 받지 못했습니다.\n- 장비가 네트워크에 연결되어 있지 않을 수 있습니다.\n- OneM2M 서버와의 통신에 문제가 있을 수 있습니다.';
              } else {
                const lastData = state.receivedData[state.receivedData.length - 1];
                const hasOnlyRequestInfo = lastData && typeof lastData.data === 'object' && 
                  lastData.data.requester && lastData.data.request_time && lastData.data.request_type &&
                  Object.keys(lastData.data).length === 3;
                
                if (hasOnlyRequestInfo) {
                  reason = '\n\n원인: 장비가 요청을 받았지만 응답을 보내지 않았습니다.\n- 장비가 명령을 처리하는 중일 수 있습니다.\n- 장비의 result 컨테이너가 생성되지 않았을 수 있습니다.';
                } else {
                  reason = '\n\n원인: 장비 응답을 받았지만 성공/실패 여부를 확인할 수 없습니다.';
                }
                reason += `\n\n수신한 데이터 (${receivedCount}건):\n${JSON.stringify(state.receivedData.map(d => ({ event: d.event, data: d.data })), null, 2).substring(0, 500)}`;
              }
              
              reason += `\n\n경과 시간: ${(elapsedTime / 1000).toFixed(1)}초`;
              reason += `\n장비 SRN: ${srn}`;
              
              console.error('[모바일 ADS] 타임아웃 발생', {
                requestTime,
                elapsedTime,
                receivedCount,
                receivedData: state.receivedData,
                srn
              });
              
              openFailPop(`수신이 지연되어 ${name}명령의 실행여부를 확인할 수 없습니다.${reason}`);
              delete loadingState[requestTime];
            }
          }, 10000)
        };
        socket.emit("subToDevice", {
          srn,
          tdType: TargetDataType.ADS.INFO_REQUEST,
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
  if(!await openFailPop('제어명령을 실행하시겠습니까?', true)) return;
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
      return '"새로고침"';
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
  if (data.event === TargetDataType.ADS.AI) {
    updateAnalogData(data.data, data.dt);
    isLoadedData.ai = true;
  }
  else if (data.event === TargetDataType.ADS.DI) {
    updateDigitalData(data.data, data.dt);
    isLoadedData.di = true;
  }
  else if (data.event && data.event.startsWith(TargetDataType.ADS.INFO_REQUEST)) {
    if (!data.event.endsWith('/result')) return;

    const requestTime = data.event.split('/')[2];
    const actions = loadingState[requestTime];
    if (actions) {
      // 수신한 데이터 기록 (타임아웃 원인 분석용)
      if (actions.receivedData) {
        actions.receivedData.push({
          timestamp: Date.now(),
          event: data.event,
          data: data.data,
          dataType: typeof data.data
        });
      }
      
      // 실제 장비 응답만 성공으로 처리
      // 장비 응답 형식: 'success' 문자열, 'fail' 문자열, 또는 { result: 'success'/'fail' } 객체
      let isSuccess = false;
      let isFail = false;
      let failReason = null;
      let isRequestInfoOnly = false;
      
      if (typeof data.data === 'string') {
        // 문자열 응답: 'success' 또는 'fail'
        isSuccess = data.data === 'success';
        isFail = data.data === 'fail';
        if (isFail) {
          failReason = '장비에서 명령 실행 실패 응답을 받았습니다.';
        }
      } else if (typeof data.data === 'object' && data.data !== null) {
        // 객체 응답: 실제 결과 필드 확인
        const result = data.data.result || data.data.status;
        
        // 요청 정보 객체인지 확인 (requester, request_time, request_type만 있는 경우)
        const hasRequester = data.data.requester !== undefined;
        const hasRequestTime = data.data.request_time !== undefined;
        const hasRequestType = data.data.request_type !== undefined;
        const isRequestInfo = hasRequester && hasRequestTime && hasRequestType;
        const hasOnlyRequestFields = Object.keys(data.data).length === 3 && isRequestInfo;
        
        if (result === 'success') {
          // 실제 장비 응답: result 또는 status가 'success'
          isSuccess = true;
        } else if (result === 'fail' || result === 'failed') {
          // 실제 장비 응답: result 또는 status가 'fail'
          isFail = true;
          failReason = data.data.reason || data.data.message || '장비에서 명령 실행 실패 응답을 받았습니다.';
        } else if (hasOnlyRequestFields) {
          // 요청 정보 객체만 있는 경우: 실제 장비 응답이 아님
          // 장비가 아직 응답하지 않았거나 result 컨테이너가 생성되지 않음
          // 타임아웃까지 기다리기 위해 타임아웃을 클리어하지 않고 반환
          console.log('[모바일 ADS] 요청 정보 객체 수신, 장비 응답 대기 중...', {
            event: data.event,
            requestTime,
            dataValue: data.data
          });
          // 타임아웃을 클리어하지 않고 그대로 유지하여 타임아웃 핸들러가 실행되도록 함
          isRequestInfoOnly = true;
        } else {
          // 알 수 없는 객체 형식
          isFail = true;
          failReason = '장비 응답 형식이 올바르지 않습니다.';
        }
      } else {
        // 그 외의 경우는 실패로 처리
        isFail = true;
        failReason = '장비 응답 형식이 올바르지 않습니다.';
      }
      
      // 요청 정보 객체만 있는 경우 타임아웃을 유지하고 반환
      if (isRequestInfoOnly) {
        return;
      }
      
      // 실제 장비 응답이 있는 경우에만 타임아웃 클리어
      if (actions.timeoutId) clearTimeout(actions.timeoutId);
      
      console.log('[모바일 ADS] 장비 응답 확인:', {
        event: data.event,
        requestTime,
        dataType: typeof data.data,
        dataValue: data.data,
        isSuccess,
        isFail,
        failReason
      });
      
      if (isSuccess) {
        // 새로고침의 경우, 실제 디바이스 데이터를 다시 요청
        // request_type이 숫자 2 또는 문자열 "2"일 수 있으므로 둘 다 체크
        const requestType = data.data?.request_type;
        const isRequestType2 = requestType === 2 || requestType === '2' || Number(requestType) === 2;
        const shouldRequestData = data.event.includes('/result') && isRequestType2;
        
        if (shouldRequestData) {
          console.log('[모바일 ADS] 새로고침 성공, 디바이스 데이터 재요청 (3초 대기 후)');
          
          // 디바이스가 최신 데이터를 OneM2M에 업로드하는 시간을 기다림 (3초)
          setTimeout(() => {
            console.log('[모바일 ADS] 디바이스 데이터 재요청 시작');
            // AI, DI 데이터를 다시 요청
            socket.emit("requestData", { srn, tdType: TargetDataType.ADS.AI });
            socket.emit("requestData", { srn, tdType: TargetDataType.ADS.DI });
            console.log('[모바일 ADS] requestData 이벤트 전송 완료');
            
            // 데이터 수신 대기 후 okAction 호출 (추가 2초 대기)
            setTimeout(() => {
              const actionName = actions.okAction();
              actionName && openFailPop(actionName + ' 명령을 올바르게 실행하였습니다.');
              console.log('[모바일 ADS] 새로고침 완료 - okAction 호출');
            }, 2000);
          }, 3000); // 3초 대기
        }
        else {
          // 새로고침이 아닌 경우 즉시 okAction 호출
          const actionName = actions.okAction();
          actionName && openFailPop(actionName + ' 명령을 올바르게 실행하였습니다.');
        }
      }
      else if (isFail) {
        // 장비 응답 실패
        const actionName = actions.restoreAction();
        const errorMessage = failReason || (actionName + ' 요청 처리 중 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.');
        openFailPop(errorMessage);
      }
      else {
        // 알 수 없는 응답 형식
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