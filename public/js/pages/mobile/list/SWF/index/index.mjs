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
if (!contents) {
  console.error('contents 요소를 찾을 수 없습니다. DOM이 로드되기 전에 스크립트가 실행되었을 수 있습니다.');
}

const srn = getMobileDeviceSrnByUrl();
console.log('SWF 모바일 초기화:', { contents, srn });

const tdType = [
  TargetDataType.SWF.DI, // 유량, 탁도, 세정 상태
  TargetDataType.SWF.AI, // 탁도, 염소, 이온, 수온, 전기전도 값
];

const isLoadedData = { ai: false, di: false };
const loadingState = {};
let isRefreshMode = false; // 새로고침 모드 플래그
let refreshModeTimer = null; // 새로고침 모드 타이머

// localStorage 키 생성 함수
const getCleaningStateKey = (key) => `swf_cleaning_state_${srn}_${key}`;

// 클라이언트 측 세정 상태 추적 (사용자가 명령을 내린 상태를 유지)
// localStorage에서 복원
const clientCleaningState = {
  i5_tu_cleaning_stts: (() => {
    const saved = localStorage.getItem(getCleaningStateKey('i5_tu_cleaning_stts'));
    return saved !== null ? saved === 'true' : null;
  })(),
  i5_cl_cleaning_stts: (() => {
    const saved = localStorage.getItem(getCleaningStateKey('i5_cl_cleaning_stts'));
    return saved !== null ? saved === 'true' : null;
  })()
};

console.log('[모바일 SWF] 클라이언트 세정 상태 복원:', {
  i5_tu_cleaning_stts: clientCleaningState.i5_tu_cleaning_stts,
  i5_cl_cleaning_stts: clientCleaningState.i5_cl_cleaning_stts
});

// 장치 구독
socket.on("connect", () => {
  socket.emit("subToDevice", { srn, tdType });
});

// 요청에 대한 응답: 성공
socket.on("success", (data) => {
  if (data.event === 'subToDevice') {
    console.log('subToDevice 성공, requestData 요청:', { 
      srn, 
      requestTdType: data.request.tdType,
      originalTdType: tdType 
    });
    if (data.request.tdType === TargetDataType.SWF.INFO_REQUEST)
      socket.emit("requestData", { srn, tdType: data.request.tdType, detail: data.request.detail });
    else {
      // 데스크탑 버전과 동일하게 원래 tdType 사용
      console.log('requestData 요청:', { srn, tdType });
      socket.emit("requestData", { srn, tdType });
    }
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
  console.log('updateAnalogData 호출:', { data, dt, contents });
  const parsedDt = parseDt(dt);
  // 새로고침 모드일 때는 시간 조건 무시
  if (!isRefreshMode && parsedDt <= getAiDt(contents)) {
    console.log('이전 데이터보다 오래된 데이터이므로 무시:', { parsedDt, currentDt: getAiDt(contents), isRefreshMode });
    return false;
  }
  
  if (isRefreshMode) {
    console.log('[모바일 SWF] 새로고침 모드 - 시간 조건 무시하고 업데이트:', {
      parsedDt: parsedDt.getTime(),
      currentDt: getAiDt(contents)
    });
  }
  
  setAiDt(contents, parsedDt.getTime());

  if (data === null) {
    openFailPop('장치로부터 잘못된 형식의 아날로그 입력을 수신 받아 표시할 수 없는 데이터가 존재합니다.');
    return false;
  }

  // 디버깅: 데이터 수신 확인
  if (!data || Object.keys(data).length === 0) {
    console.warn('SWF AI 데이터가 비어있습니다:', data);
    return false;
  }
  
  // 디버깅: 수신된 데이터 로그
  console.log('SWF AI 데이터 수신:', {
    timestamp: dt,
    dataKeys: Object.keys(data),
    sampleData: {
      i5_tu_val: data.i5_tu_val,
      i5_cl_val: data.i5_cl_val,
      i5_ph_val: data.i5_ph_val,
      i5_ec_val: data.i5_ec_val,
      i5_watertemp_val: data.i5_watertemp_val,
      i5_water_temp_val: data.i5_water_temp_val,
      driking_water_quality_result: data.driking_water_quality_result
    }
  });

  const updateValue = (element, key, value, fixed = 2) => {
    const targetElement = element.querySelector(`[key="${key}"].num`);
    if (targetElement) {
      targetElement.textContent = isValid(value) && value.toFixed(fixed) || '--';
    } else {
      console.warn(`요소를 찾을 수 없습니다: [key="${key}"].num`);
    }
  };

  updateValue(contents, 'i5_tu_val', data.i5_tu_val, 3); // 탁도
  updateValue(contents, 'i5_cl_val', data.i5_cl_val, 3); // 잔류염소
  updateValue(contents, 'i5_ph_val', data.i5_ph_val, 3); // 수소이온
  updateValue(contents, 'i5_ec_val', data.i5_ec_val); // 전기전도도
  
  // SWF 장치의 수온 필드명: i5_watertemp_val (언더스코어 위치 주의)
  // 필드명 매핑: i5_watertemp_val -> i5_water_temp_val
  const waterTempVal = data.i5_watertemp_val !== undefined ? data.i5_watertemp_val : data.i5_water_temp_val;
  updateValue(contents, 'i5_water_temp_val', waterTempVal, 2); // 수온

  // 수질 음용 적합성 판정 (데스크탑 버전과 동일한 로직)
  const drikingWaterQualityResultElement = contents.querySelector(`[key="driking_water_quality_result"]`);
  console.log('수질 음용 적합성 판정 요소 찾기:', {
    element: drikingWaterQualityResultElement,
    value: data.driking_water_quality_result,
    hasValue: !!data.driking_water_quality_result
  });
  
  if (drikingWaterQualityResultElement && data.driking_water_quality_result) {
    const titleEle = drikingWaterQualityResultElement.querySelector('div.big_t');
    const descriptionEle = drikingWaterQualityResultElement.querySelector('div.small_t');
    
    console.log('수질 음용 적합성 판정 업데이트:', {
      value: data.driking_water_quality_result,
      titleEle: titleEle,
      descriptionEle: descriptionEle
    });

    if (titleEle && descriptionEle) {
      // 기존 status 클래스만 제거 (water_quality_status는 유지)
      drikingWaterQualityResultElement.classList.remove('status01', 'status02', 'status03');
      
      if (data.driking_water_quality_result === 1) {
        titleEle.textContent = "매우좋음";
        descriptionEle.textContent = "정기 점검만 필요, 문제없음";
        drikingWaterQualityResultElement.classList.add('status01');
      }
      else if (data.driking_water_quality_result === 2) {
        titleEle.textContent = "좋음";
        descriptionEle.textContent = "관찰 필요, 추가 모니터링 권장";
        drikingWaterQualityResultElement.classList.add('status02');
      }
      else if (data.driking_water_quality_result === 3) {
        titleEle.textContent = "점검중";
        descriptionEle.textContent = "장치 점검 중, 음용 금지";
        drikingWaterQualityResultElement.classList.add('status03');
      }
      else {
        // 사양서에 정의되지 않은 값 (0 또는 기타)인 경우 기본값으로 처리
        titleEle.textContent = "--";
        descriptionEle.textContent = "데이터 없음";
        drikingWaterQualityResultElement.classList.add('status03');
      }
    } else {
      console.warn('titleEle 또는 descriptionEle을 찾을 수 없습니다:', { titleEle, descriptionEle });
    }
  } else if (drikingWaterQualityResultElement && !data.driking_water_quality_result) {
    console.warn('수질 음용 적합성 판정 값이 없습니다:', data.driking_water_quality_result);
  } else if (!drikingWaterQualityResultElement) {
    console.warn('수질 음용 적합성 판정 요소를 찾을 수 없습니다');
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
  const currentDiDt = getDiDt(contents);
  
  // 새로고침 모드이거나 초기 로드 시(currentDiDt가 0이거나 없을 때)는 시간 조건 무시
  const shouldSkipTimeCheck = isRefreshMode || !currentDiDt || currentDiDt === 0;
  
  // updateCleaner 함수를 먼저 정의 (시간 조건 스킵 시에도 사용)
  const updateCleaner = (element, key, value, stopText) => {
    const targetElement = element.querySelector(`[key="${key}"].state`);
    const button = targetElement.querySelector('button');
    
    // 클라이언트 상태가 설정되어 있으면 우선 사용 (사용자가 명령을 내린 상태 유지)
    const clientState = clientCleaningState[key];
    const finalValue = clientState !== null ? clientState : (value === true || value === 1 || value === '1');
    
    console.log('[모바일 SWF] updateCleaner 호출:', {
      key,
      deviceValue: value,
      clientState: clientState,
      finalValue: finalValue,
      valueType: typeof value,
      stopText,
      hasTargetElement: !!targetElement,
      hasButton: !!button
    });
    
    if (targetElement && button) {
      targetElement.classList.remove('ing');
      button.disabled = false;
      // 클라이언트 상태를 우선 사용하여 버튼 텍스트 업데이트
      if (finalValue) {
        button.nextCleaning = 'stop';
        button.textContent = stopText || '세정종료';
        console.log('[모바일 SWF] updateCleaner: 세정 중 상태로 업데이트', {
          key,
          textContent: button.textContent,
          nextCleaning: button.nextCleaning,
          usingClientState: clientState !== null
        });
      }
      else {
        button.nextCleaning = 'start';
        button.textContent = '세정시작';
        console.log('[모바일 SWF] updateCleaner: 세정 시작 상태로 업데이트', {
          key,
          textContent: button.textContent,
          nextCleaning: button.nextCleaning,
          usingClientState: clientState !== null
        });
      }
    } else {
      console.warn('[모바일 SWF] updateCleaner: 요소를 찾을 수 없음', {
        key,
        hasTargetElement: !!targetElement,
        hasButton: !!button
      });
    }
  };

  // 시간 조건 체크: 같은 시간이거나 더 오래된 데이터는 스킵 (단, 초기 로드나 새로고침 모드는 제외)
  if (!shouldSkipTimeCheck && parsedDt.getTime() <= currentDiDt) {
    console.log('[모바일 SWF] updateDigitalData: 시간 조건으로 스킵', { 
      isRefreshMode, 
      parsedDt: parsedDt.getTime(), 
      currentDt: currentDiDt,
      shouldSkipTimeCheck,
      timeDiff: parsedDt.getTime() - currentDiDt
    });
    // 시간 조건으로 스킵하더라도, 세정 상태는 업데이트해야 함 (버튼 상태 유지를 위해)
    // 단, 데이터가 유효한 경우에만
    if (data && (data.i5_tu_cleaning_stts !== undefined || data.i5_cl_cleaning_stts !== undefined)) {
      console.log('[모바일 SWF] updateDigitalData: 시간 조건으로 스킵했지만 세정 상태는 업데이트', {
        i5_tu_cleaning_stts: data.i5_tu_cleaning_stts,
        i5_cl_cleaning_stts: data.i5_cl_cleaning_stts,
        tuType: typeof data.i5_tu_cleaning_stts,
        clType: typeof data.i5_cl_cleaning_stts
      });
      if (data.i5_tu_cleaning_stts !== undefined) {
        updateCleaner(contents, 'i5_tu_cleaning_stts', data.i5_tu_cleaning_stts, '세정종료');
      }
      if (data.i5_cl_cleaning_stts !== undefined) {
        updateCleaner(contents, 'i5_cl_cleaning_stts', data.i5_cl_cleaning_stts, '세정종료');
      }
    } else {
      console.log('[모바일 SWF] updateDigitalData: 시간 조건으로 스킵, 세정 상태 데이터 없음', {
        hasData: !!data,
        hasTuCleaning: data?.i5_tu_cleaning_stts !== undefined,
        hasClCleaning: data?.i5_cl_cleaning_stts !== undefined
      });
    }
    return false;
  }
  
  if (shouldSkipTimeCheck) {
    console.log('[모바일 SWF] updateDigitalData: 시간 조건 무시하고 업데이트 (새로고침 모드 또는 초기 로드)', {
      isRefreshMode,
      isInitialLoad: !currentDiDt || currentDiDt === 0,
      parsedDt: parsedDt.getTime(),
      currentDt: currentDiDt
    });
  }
  setDiDt(contents, parsedDt.getTime());

  if (data === null) {
    openFailPop('장치로부터 잘못된 형식의 디지털 입력을 수신 받아 표시할 수 없는 데이터가 존재합니다.');
    return false;
  }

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

  // 탁도세정: 세정시작, 세정종료
  console.log('[모바일 SWF] updateDigitalData: 세정 상태 확인', {
    i5_tu_cleaning_stts: data.i5_tu_cleaning_stts,
    i5_cl_cleaning_stts: data.i5_cl_cleaning_stts,
    tuType: typeof data.i5_tu_cleaning_stts,
    clType: typeof data.i5_cl_cleaning_stts
  });
  updateCleaner(contents, 'i5_tu_cleaning_stts', data.i5_tu_cleaning_stts, '세정종료');
  // 잔류염소세정: 세정시작, 세정종료
  updateCleaner(contents, 'i5_cl_cleaning_stts', data.i5_cl_cleaning_stts, '세정종료');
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
    // 탁도세정인지 잔류염소 세정인지 확인
    const isTurbidityCleaning = startKey === 'i5_tu_cleaning_open_ctrl';
    const stopText = isTurbidityCleaning ? '세정종료' : '세정종료';
    
    requestCleaning(
      startKey,
      () => {
        parent.classList.remove('ing');
        element.disabled = false;
        element.nextCleaning = 'stop';
        element.textContent = stopText;
        // 클라이언트 상태 업데이트: 세정 시작됨
        const stateKey = startKey === 'i5_tu_cleaning_open_ctrl' ? 'i5_tu_cleaning_stts' : 'i5_cl_cleaning_stts';
        clientCleaningState[stateKey] = true;
        // localStorage에 저장
        localStorage.setItem(getCleaningStateKey(stateKey), 'true');
        console.log('[모바일 SWF] 세정 시작: 클라이언트 상태 업데이트 및 저장', {
          stateKey,
          state: clientCleaningState[stateKey],
          saved: localStorage.getItem(getCleaningStateKey(stateKey))
        });
        openFailPop(`"${titleEle.textContent}-세정시작" 명령을 올바르게 실행하였습니다.`);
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
        // 클라이언트 상태 업데이트: 세정 종료됨
        const stateKey = stopKey === 'i5_tu_cleaning_close_ctrl' ? 'i5_tu_cleaning_stts' : 'i5_cl_cleaning_stts';
        clientCleaningState[stateKey] = false;
        // localStorage에 저장
        localStorage.setItem(getCleaningStateKey(stateKey), 'false');
        console.log('[모바일 SWF] 세정 종료: 클라이언트 상태 업데이트 및 저장', {
          stateKey,
          state: clientCleaningState[stateKey],
          saved: localStorage.getItem(getCleaningStateKey(stateKey))
        });
        openFailPop(`"${titleEle.textContent}-세정종료" 명령을 올바르게 실행하였습니다.`);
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
  console.log('deviceData 이벤트 수신:', {
    event: data.event,
    hasData: !!data.data,
    dt: data.dt,
    dataKeys: data.data ? Object.keys(data.data) : []
  });
  
  if (data.event === TargetDataType.SWF.AI) {
    console.log('SWF.AI 이벤트 처리 시작');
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
      
      // 서버가 'success' 문자열 또는 요청 정보 객체를 보낼 수 있음
      // 객체를 받은 경우도 성공으로 처리 (request_time, request_type 등이 있으면 성공)
      const isSuccess = data.data === 'success' || 
                        (typeof data.data === 'object' && data.data !== null && 
                         (data.data.request_time || data.data.request_type !== undefined));
      
      console.log('[모바일 SWF] Info/Request/result 처리:', {
        event: data.event,
        requestTime,
        dataType: typeof data.data,
        dataValue: data.data,
        isSuccess,
        hasActions: !!actions
      });
      
      if (isSuccess) {
        // 새로고침의 경우, 실제 디바이스 데이터를 다시 요청
        // request_type이 숫자 2 또는 문자열 "2"일 수 있으므로 둘 다 체크
        const requestType = data.data?.request_type;
        const isRequestType2 = requestType === 2 || requestType === '2' || Number(requestType) === 2;
        const shouldRequestData = data.event.includes('/result') && isRequestType2;
        
        console.log('[모바일 SWF] 새로고침 후 데이터 재요청 조건 체크:', {
          event: data.event,
          hasResult: data.event.includes('/result'),
          requestType: requestType,
          requestTypeType: typeof requestType,
          isRequestType2: isRequestType2,
          shouldRequestData: shouldRequestData,
          dataData: data.data
        });
        
        if (shouldRequestData) {
          console.log('[모바일 SWF] 새로고침 성공, 디바이스 데이터 재요청 (3초 대기 후)');
          
          // 이전 타이머가 있으면 클리어
          if (refreshModeTimer) {
            clearTimeout(refreshModeTimer);
            console.log('[모바일 SWF] 이전 새로고침 모드 타이머 클리어');
          }
          
          // 새로고침 모드 활성화 (시간 조건 무시)
          isRefreshMode = true;
          console.log('[모바일 SWF] 새로고침 모드 활성화');
          
          // 디바이스가 최신 데이터를 OneM2M에 업로드하는 시간을 기다림 (3초)
          setTimeout(() => {
            console.log('[모바일 SWF] 디바이스 데이터 재요청 시작');
            // 디바이스 데이터 재요청
            socket.emit("requestData", { 
              srn, 
              tdType: [
                TargetDataType.SWF.DI,
                TargetDataType.SWF.AI
              ]
            });
            console.log('[모바일 SWF] requestData 이벤트 전송 완료:', {
              srn,
              tdType: [
                TargetDataType.SWF.DI,
                TargetDataType.SWF.AI
              ]
            });
            
            // 데이터 수신 대기 후 okAction 호출 (추가 2초 대기)
            setTimeout(() => {
              actions.okAction();
              openFailPop('"새로고침" 명령을 올바르게 실행하였습니다.');
              console.log('[모바일 SWF] 새로고침 완료 - okAction 호출 및 성공 메시지 표시');
            }, 2000);
          }, 3000); // 3초 대기
          
          // 8초 후 새로고침 모드 비활성화 (3초 대기 + 5초 여유)
          refreshModeTimer = setTimeout(() => {
            isRefreshMode = false;
            refreshModeTimer = null;
            console.log('[모바일 SWF] 새로고침 모드 비활성화');
          }, 8000);
        } else {
          // 새로고침이 아닌 경우(세정 등) 최소 대기 시간 후 okAction 호출
          // 디바이스가 명령을 받고 처리하는 시간을 고려하여 1-2초 대기
          const requestType = data.data?.request_type;
          const isCleaningCommand = requestType === 0 || requestType === '0' || Number(requestType) === 0;
          
          console.log('[모바일 SWF] 세정 명령 처리:', {
            requestType: requestType,
            isCleaningCommand: isCleaningCommand,
            willDelay: isCleaningCommand
          });
          
          if (isCleaningCommand) {
            // 세정 명령의 경우 3초 대기 후 성공 메시지 표시
            setTimeout(() => {
              actions.okAction();
              console.log('[모바일 SWF] 세정 명령 완료 - okAction 호출 (3초 대기 후)');
            }, 3000);
          } else {
            // 다른 명령의 경우 즉시 okAction 호출
            actions.okAction();
          }
        }
      } else {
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