import "/js/common/firebase.mjs";
import { CustomSelect } from "/js/common/customSelect.mjs";
import { authenticatedFetch, getCsrfToken } from '/js/common/authenticatedFetch.mjs';
import {
  socket,
  TargetDataType,
  getDesktopDeviceSrnByUrl,
  parseDt,
  getAiDt,
  setAiDt,
  getAoDt,
  setAoDt,
  getDiDt,
  setDiDt,
  getInfoDt,
  setInfoDt,
  isValid,
} from "/js/common/socketClient.mjs";

const dashboardView = document.querySelector('.page_name.dashboard_view');

if (!dashboardView) {
  console.error('[SWF 상세페이지] dashboardView 요소를 찾을 수 없습니다! 페이지가 제대로 로드되었는지 확인하세요.');
}

const srn = getDesktopDeviceSrnByUrl();

if (!srn) {
  console.error('[SWF 상세페이지] SRN을 URL에서 추출할 수 없습니다!');
}

let currentRemoteID = 0;
const startRemoteBtnDisabled = (btn, isShow) => {
  btn.classList.add('btn_loading');
  document.querySelector('.data_control:has(.in_control.type01)').classList.add('loading_status');
  document.querySelector('.in_control.type01').classList.add('disabled');
  const contZone = document.querySelector('.in_control.type01 .cont_zone');
  contZone.classList.add('cont_loading');
  contZone.style.display = 'block';
  isShow && (contZone.style.opacity = 1);
};
const endRemoteBtnDisabled = (id) => {
  if (id === currentRemoteID) {
    document.querySelector('.data_control:has(.in_control.type01)').classList.remove('loading_status');
    document.querySelector('.in_control.type01').classList.remove('disabled');
    document.querySelector('.in_control.type01 .cont_zone').classList.remove('cont_loading');
    document.querySelector('.in_control.type01 .cont_zone').style = '';

    document.querySelector('.in_control.type01')
      .querySelectorAll('button')
      .forEach(e => {
        e.classList.remove('btn_loading');
      });
  }
};

const tdType = [
  TargetDataType.SWF.DI,
  TargetDataType.SWF.AI,
  TargetDataType.SWF.AO,
  TargetDataType.SWF.DO,
  TargetDataType.SWF.INFO,
];

const isLoadedData = { ai: false, di: false, ao: false, do: false, info: false };
const loadingState = {};
let isRefreshMode = false; // 새로고침 모드 플래그
let refreshModeTimer = null; // 새로고침 모드 타이머

const PIPE_HEATER_HTML = `<img src="/images/desktop/icon_orange_up.svg" alt="" title="히터 작동 중" aria-label="히터 작동 중">`;
const PIPE_FAN_HTML = `<img src="/images/desktop/icon_blue_down.svg" alt="" title="팬 작동 중" aria-label="팬 작동 중">`;
const PIPE_NONE_HTML = `<img src="/images/desktop/icon_gray_mid.svg" alt="" title="팬/히터 작동 안함" aria-label="팬/히터 작동 안함">`;

const SETTING_LAYER_POPOUP_TEMPLATE = document.getElementById('setting-layer-popup-template').cloneNode(true);

const AI_CACHE = {};
const AO_CACHE = {};
const DI_CACHE = {};
const DO_CACHE = {};
const INFO_CACHE = {};

// 디버깅을 위해 전역으로 노출
if (typeof window !== 'undefined') {
  window.SWF_DEBUG = {
    DI_CACHE,
    AI_CACHE,
    AO_CACHE,
    DO_CACHE,
    INFO_CACHE,
    srn,
    getTuCleaningStatus: () => DI_CACHE.i5_tu_cleaning_stts,
    getClCleaningStatus: () => DI_CACHE.i5_cl_cleaning_stts,
  };
}


let operationCheckTimer = null;
const checkOperationTime = () => {
  if (operationCheckTimer) clearInterval(operationCheckTimer);

  const operationStateELe = dashboardView?.querySelector(`[key="operation_state"]`);
  if (!operationStateELe) {
    console.warn('[checkOperationTime] operation_state 요소를 찾을 수 없습니다.');
    return;
  }

  operationCheckTimer = setInterval(
    () => {
      let isOn = false;
      if (INFO_CACHE.operation_start_time && INFO_CACHE.operation_end_time) {
        const now = new Date();
        const currentMinutes = now.getHours() * 60 + now.getMinutes();

        const startTime = INFO_CACHE.operation_start_time;
        const endTime = INFO_CACHE.operation_end_time;

        // 문자열 형식 확인 (예: "0900" 또는 "09:00")
        let startHour, startMin, endHour, endMin;

        if (typeof startTime === 'string' && startTime.length === 4) {
          startHour = parseInt(startTime.substring(0, 2));
          startMin = parseInt(startTime.substring(2, 4));
        } else if (typeof startTime === 'string' && startTime.includes(':')) {
          const [h, m] = startTime.split(':');
          startHour = parseInt(h);
          startMin = parseInt(m);
        } else {
          console.warn('[checkOperationTime] operation_start_time 형식 오류:', startTime);
          return;
        }

        if (typeof endTime === 'string' && endTime.length === 4) {
          endHour = parseInt(endTime.substring(0, 2));
          endMin = parseInt(endTime.substring(2, 4));
        } else if (typeof endTime === 'string' && endTime.includes(':')) {
          const [h, m] = endTime.split(':');
          endHour = parseInt(h);
          endMin = parseInt(m);
        } else {
          console.warn('[checkOperationTime] operation_end_time 형식 오류:', endTime);
          return;
        }

        const startMinutes = startHour * 60 + startMin;
        const endMinutes = endHour * 60 + endMin;

        // 시간 범위 체크 (자정을 넘어가는 경우 처리)
        if (startMinutes < endMinutes) {
          // 같은 날 내 범위 (예: 09:00 ~ 18:00)
          if (currentMinutes >= startMinutes && currentMinutes < endMinutes) {
            isOn = true;
          }
        } else {
          // 자정을 넘어가는 범위 (예: 22:00 ~ 06:00)
          if (currentMinutes >= startMinutes || currentMinutes < endMinutes) {
            isOn = true;
          }
        }
      }

      // 이미지 요소 찾기
      const imgElement = operationStateELe.querySelector('dd i img');

      if (isOn) {
        operationStateELe.classList.add('on');
        // ON 상태일 때 흰색 이미지 사용
        if (imgElement) {
          imgElement.src = '/images/mobile/operation_g_02_white.svg';
        }
      } else {
        operationStateELe.classList.remove('on');
        // OFF 상태일 때 기본 이미지 사용
        if (imgElement) {
          imgElement.src = '/images/mobile/operation_g_02.svg';
        }
      }
    },
    1000 // 1초마다 체크
  );
};

let chartState;

const chartToolTipStatus = {
  onLableClick: false,
  date: new Date(),
};

const getDateBefore2Hour = () => {
  const now = new Date();
  const twoPreviousHours = new Date(now.getTime() - (2 * 60 * 60 * 1000));
  return twoPreviousHours;
};

// 화면에 실제로 값이 표시되고 있는지 확인하는 함수
const hasDisplayedValues = () => {
  if (!dashboardView) return false;

  // 주요 필드 중 하나라도 값이 표시되고 있으면 true
  const keyFields = ['i5_ph_val', 'i5_cl_val', 'i5_tu_val', 'i5_ec_val', 'i5_water_temp_val'];
  for (const key of keyFields) {
    const element = dashboardView.querySelector(`[key="${key}"]`);
    if (element) {
      const text = element.textContent.trim();
      // '--'가 아니고 비어있지 않으면 값이 표시되고 있는 것으로 판단
      if (text && text !== '--' && text !== '' && !isNaN(parseFloat(text))) {
        return true;
      }
    }
  }
  return false;
};

const checkLongtimeAgo = () => {
  if (!dashboardView) {
    console.warn('[checkLongtimeAgo] dashboardView가 없습니다.');
    return;
  }

  const aiDt = getAiDt(dashboardView);
  const diDt = getDiDt(dashboardView);
  const before2Hour = getDateBefore2Hour();
  const before3Days = new Date(Date.now() - (3 * 24 * 60 * 60 * 1000)).getTime();

  // SWF 장치의 경우: 화면에 값이 표시되고 있으면 통신 정상으로 판단
  const hasValues = hasDisplayedValues();
  let isConnected = true;

  if (hasValues) {
    // 화면에 값이 표시되고 있으면 통신 정상 (aiDt가 0이어도)
    isConnected = true;
  } else if (aiDt === 0 && diDt === 0) {
    // 데이터가 한 번도 수신되지 않고 화면에도 값이 없음
    isConnected = false;
  } else if (aiDt > 0 && aiDt < before3Days && diDt > 0 && diDt < before3Days) {
    // 3일 이상 오래된 데이터이고 화면에도 값이 없음
    isConnected = false;
  } else if (aiDt > 0 && aiDt >= before3Days) {
    // 데이터가 최근 3일 이내에 수신되었으면 통신 정상
    isConnected = true;
  } else if (aiDt < before2Hour && diDt < before2Hour) {
    // 기존 로직: 2시간 이전 데이터면 통신 끊김
    isConnected = false;
  }

  // 디버깅 로그
  console.log('[checkLongtimeAgo] SWF 상세페이지:', {
    srn,
    aiDt,
    diDt,
    before2Hour,
    before3Days,
    isConnected,
    hasDisplayedValues: hasValues,
    aiDtTime: aiDt > 0 ? new Date(aiDt).toLocaleString() : '없음',
    diDtTime: diDt > 0 ? new Date(diDt).toLocaleString() : '없음'
  });

  // 통신 상태 아이콘 업데이트
  const i5CommElement = dashboardView.querySelector(`[key="i5_comm_stts"].line`);
  const plcCommElement = dashboardView.querySelector(`[key="plc_comm_stts"].line`);

  if (i5CommElement) {
    if (isConnected) {
      i5CommElement.classList.remove('problem');
    } else {
      i5CommElement.classList.add('problem');
    }
  } else {
    console.warn('[checkLongtimeAgo] i5_comm_stts 요소를 찾을 수 없습니다.');
  }

  if (plcCommElement) {
    if (isConnected) {
      plcCommElement.classList.remove('problem');
    } else {
      plcCommElement.classList.add('problem');
    }
  } else {
    console.warn('[checkLongtimeAgo] plc_comm_stts 요소를 찾을 수 없습니다.');
  }

  console.log('[checkLongtimeAgo] 통신 상태 아이콘 업데이트 완료:', {
    isConnected,
    i5CommHasProblem: i5CommElement?.classList.contains('problem'),
    plcCommHasProblem: plcCommElement?.classList.contains('problem')
  });
};

// 장치 구독
socket.on("connect", () => {
  console.log('[SWF 상세페이지] Socket 연결됨:', { srn, tdType });
  socket.emit("subToDevice", { srn, tdType });
});

// 요청에 대한 응답: 성공
socket.on("success", (data) => {
  if (data.event === 'subToDevice') {
    console.log('[SWF 상세페이지] 구독 성공, 데이터 요청:', {
      srn,
      tdType,
      tdTypeLength: tdType.length,
      hasInfo: tdType.includes(TargetDataType.SWF.INFO),
      requestTdType: data.request?.tdType,
      requestDetail: data.request?.detail
    });

    // INFO_REQUEST 타입인 경우 detail을 포함하여 requestData 요청
    if (data.request.tdType === TargetDataType.SWF.INFO_REQUEST) {
      socket.emit("requestData", {
        srn,
        tdType: data.request.tdType,
        detail: data.request.detail
      });
      console.log('[SWF 상세페이지] requestData 요청 완료 (INFO_REQUEST):', {
        srn,
        tdType: data.request.tdType,
        detail: data.request.detail
      });
    } else {
      socket.emit("requestData", { srn, tdType });
      console.log('[SWF 상세페이지] requestData 요청 완료:', { srn, tdType });
    }
  }
  console.log('socket response succes', data);
});

// 요청에 대한 응답: 실패
socket.on("error", (data) => {
  console.error("socket response error", data);
  if (data?.event === 'subToDevice' || data?.event === 'requestData') {
    console.error('[SWF 상세페이지] 구독/요청 실패:', {
      event: data.event,
      code: data.code || data.err?.code,
      msg: data.msg || data.err?.msg,
      err: data.err,
      request: data.request,
      fullError: data,
      srn,
      tdType
    });
  }
});

socket.io.on("reconnect", (attempt) => {
  if (DI_CACHE.i5_comm_stts === true)
    dashboardView.querySelector(`[key="i5_comm_stts"].line`).classList.remove('problem');
  if (DI_CACHE.plc_comm_stts === true)
    dashboardView.querySelector(`[key="plc_comm_stts"].line`).classList.remove('problem');
});

socket.io.on("reconnect_failed", () => {
  dashboardView.querySelector(`[key="i5_comm_stts"].line`).classList.add('problem');
  dashboardView.querySelector(`[key="plc_comm_stts"].line`).classList.add('problem');
});

socket.on("disconnect", (reason) => {
  dashboardView.querySelector(`[key="i5_comm_stts"].line`).classList.add('problem');
  dashboardView.querySelector(`[key="plc_comm_stts"].line`).classList.add('problem');
});

// 초기 로드 시 통신 상태 확인 및 운영 시간 확인
const initializeCommunicationStatus = () => {
  console.log('[SWF 상세페이지] 초기 통신 상태 확인 시작');
  setTimeout(() => {
    checkLongtimeAgo();
    // 운영 시간 확인 (Info 데이터가 이미 수신된 경우)
    if (INFO_CACHE.operation_start_time && INFO_CACHE.operation_end_time) {
      console.log('[SWF 상세페이지] 초기 운영 시간 확인:', {
        operation_start_time: INFO_CACHE.operation_start_time,
        operation_end_time: INFO_CACHE.operation_end_time
      });
      checkOperationTime();
    } else {
      console.log('[SWF 상세페이지] Info 데이터가 아직 수신되지 않았습니다. Info 데이터 수신 후 운영 시간이 표시됩니다.');
    }
    console.log('[SWF 상세페이지] 초기 통신 상태 확인 완료');
  }, 500);
};

// DOMContentLoaded 또는 이미 로드된 경우 즉시 실행
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeCommunicationStatus);
} else {
  initializeCommunicationStatus();
}

// 주기적으로 통신 상태 확인 (10분마다)
const checkTimer = setInterval(
  () => {
    checkLongtimeAgo();
    console.log('장치 통신상태 확인 완료');
  },
  10 * 60 * 1000 // 10분
);

/**
 * 
 * @param {Object} data 
 * @param {string} dt 
 * @returns 
 */
const updateAnalogData = (data, dt) => {
  if (!dashboardView) {
    console.error('[SWF 상세페이지] updateAnalogData: dashboardView가 없습니다!');
    return false;
  }

  const parsedDt = parseDt(dt);
  if (!parsedDt) {
    console.error('[SWF 상세페이지] updateAnalogData: dt 파싱 실패:', dt);
    return false;
  }

  const currentAiDt = getAiDt(dashboardView);

  // 디버깅: 시간 비교 상세 로그
  console.log('[updateAnalogData] 시간 비교:', {
    parsedDt: parsedDt.getTime(),
    parsedDtString: parsedDt.toISOString(),
    currentAiDt,
    currentAiDtString: currentAiDt > 0 ? new Date(currentAiDt).toISOString() : '없음',
    willSkip: parsedDt <= currentAiDt,
    diffMs: parsedDt.getTime() - currentAiDt,
    dt
  });

  // 새로고침 모드일 때는 시간 조건 무시
  if (!isRefreshMode && parsedDt <= currentAiDt) {
    console.log('[SWF 상세페이지] updateAnalogData: 시간 조건으로 스킵:', {
      parsedDt: parsedDt.getTime(),
      currentAiDt,
      dt,
      isRefreshMode
    });
    return false;
  }

  if (isRefreshMode) {
    console.log('[SWF 상세페이지] updateAnalogData: 새로고침 모드 - 시간 조건 무시하고 업데이트:', {
      parsedDt: parsedDt.getTime(),
      currentAiDt,
      dt
    });
  }

  setAiDt(dashboardView, parsedDt.getTime());

  // 디버깅: aiDt 업데이트 확인
  console.log('[updateAnalogData] aiDt 업데이트:', {
    oldAiDt: currentAiDt,
    newAiDt: parsedDt.getTime(),
    updated: parsedDt.getTime() !== currentAiDt
  });

  if (data === null) {
    alert('장치로부터 잘못된 형식의 아날로그 입력을 수신 받아 표시할 수 없는 데이터가 존재합니다.');
    return false;
  }

  // 디버깅: 데이터 수신 확인
  const allDataKeys = data ? Object.keys(data) : [];
  console.log('[updateAnalogData] 데이터 확인:', {
    hasData: !!data,
    dataType: typeof data,
    dataKeys: allDataKeys,
    dataLength: allDataKeys.length,
    fullData: data, // 전체 데이터 출력
    driking_water_quality_result: data?.driking_water_quality_result, // 수질 음용 적합성 판정 필드 확인
    sampleValues: data ? {
      i5_tu_val: data.i5_tu_val,
      i5_cl_val: data.i5_cl_val,
      i5_ph_val: data.i5_ph_val,
      i5_ec_val: data.i5_ec_val,
      i5_watertemp_val: data.i5_watertemp_val,
      ph_val: data.ph_val,  // UCX 형식 확인
      cl_val: data.cl_val,  // UCX 형식 확인
      tu_val: data.tu_val,  // UCX 형식 확인
      ec_val: data.ec_val,  // UCX 형식 확인
      watertemp_val: data.watertemp_val,  // UCX 형식 확인
      driking_water_quality_result: data.driking_water_quality_result  // 수질 음용 적합성 판정
    } : null
  });

  if (!data || Object.keys(data).length === 0) {
    console.warn('[updateAnalogData] SWF AI 데이터가 비어있습니다:', data);
    return false;
  }

  // 디버깅: 수신된 데이터 로그 (개발 환경에서만)
  if (window.location.hostname === 'localhost' || window.location.hostname.includes('dev')) {
    console.log('SWF AI 데이터 수신:', {
      timestamp: dt,
      dataKeys: Object.keys(data),
      sampleData: {
        i5_tu_val: data.i5_tu_val,
        i5_cl_val: data.i5_cl_val,
        i5_ph_val: data.i5_ph_val,
        i5_ec_val: data.i5_ec_val,
        i5_watertemp_val: data.i5_watertemp_val,
        virus_inactivation_rate: data.virus_inactivation_rate,
        daily_user_count: data.daily_user_count,
        total_user_count: data.total_user_count
      }
    });
  }

  // 이용자 수 데이터가 없는 경우 경고 및 디버깅 정보
  if (data.daily_user_count === undefined && data.total_user_count === undefined) {
    console.warn('이용자 수 데이터가 파싱되지 않았습니다.', {
      daily_user_count: data.daily_user_count,
      total_user_count: data.total_user_count,
      availableFields: Object.keys(data).filter(k => k.includes('user') || k.includes('count')),
      allDataKeys: Object.keys(data)
    });
  }

  const formatters = new Map();
  const getFormatter = (decimals) => {
    if (!formatters.has(decimals)) {
      formatters.set(decimals, new Intl.NumberFormat('ko-KR', {
        maximumFractionDigits: decimals,
        minimumFractionDigits: decimals
      }));
    }
    return formatters.get(decimals);
  };

  const updateValue = (key, value, fixed = 2) => {
    let foundCount = 0;
    let updatedCount = 0;

    for (const mainElement of [dashboardView, SETTING_LAYER_POPOUP_TEMPLATE]) {
      if (!mainElement) continue;

      const targetElements = mainElement.querySelectorAll(`[key="${key}"].num, [key="${key}"].val`);
      foundCount += targetElements.length;

      for (const targetElement of targetElements) {
        if (isValid(value)) {
          const roundedValue = Number(value.toFixed(fixed));
          const formattedValue = getFormatter(fixed).format(roundedValue);
          targetElement.textContent = formattedValue;
          updatedCount++;
        } else {
          targetElement.textContent = '--';
        }
      }
    }

    // 디버깅: updateValue 호출 로그 (중요한 필드만)
    if (['i5_tu_val', 'i5_cl_val', 'i5_ph_val', 'i5_ec_val', 'i5_water_temp_val', 'daily_user_count', 'total_user_count'].includes(key)) {
      console.log(`[updateValue] ${key}:`, {
        value,
        isValid: isValid(value),
        foundElements: foundCount,
        updatedElements: updatedCount,
        displayValue: isValid(value) ? getFormatter(fixed).format(Number(value.toFixed(fixed))) : '--'
      });
    }
  };

  // SWF 장치: UCX 형식 필드명을 SWF 형식으로 매핑
  // 서버에서 UCX 형식(ph_val, cl_val 등)으로 데이터를 보낼 수 있으므로 두 형식 모두 확인
  if (data.ph_val !== undefined)               // pH (UCX 형식)
    updateValue('i5_ph_val', data.ph_val, 3);
  else if (data.i5_ph_val !== undefined)       // pH (SWF 형식)
    updateValue('i5_ph_val', data.i5_ph_val, 3);

  if (data.cl_val !== undefined)               // 잔류염소 (UCX 형식)
    updateValue('i5_cl_val', data.cl_val, 3);
  else if (data.i5_cl_val !== undefined)      // 잔류염소 (SWF 형식)
    updateValue('i5_cl_val', data.i5_cl_val, 3);

  if (data.tu_val !== undefined)               // 탁도 (UCX 형식)
    updateValue('i5_tu_val', data.tu_val, 3);
  else if (data.i5_tu_val !== undefined)       // 탁도 (SWF 형식)
    updateValue('i5_tu_val', data.i5_tu_val, 3);

  if (data.ec_val !== undefined)               // 전기전도도 (UCX 형식)
    updateValue('i5_ec_val', data.ec_val);
  else if (data.i5_ec_val !== undefined)       // 전기전도도 (SWF 형식)
    updateValue('i5_ec_val', data.i5_ec_val);

  // SWF 장치의 수온 필드명: i5_watertemp_val (언더스코어 위치 주의)
  // 필드명 매핑: i5_watertemp_val -> i5_water_temp_val
  // UCX 형식도 확인
  let waterTempVal;
  if (data.watertemp_val !== undefined)        // 수온 (UCX 형식)
    waterTempVal = data.watertemp_val;
  else if (data.i5_watertemp_val !== undefined)  // 수온 (SWF 형식)
    waterTempVal = data.i5_watertemp_val;
  else if (data.i5_water_temp_val !== undefined)  // 수온 (ADS 호환)
    waterTempVal = data.i5_water_temp_val;
  updateValue('i5_water_temp_val', waterTempVal, 2); // 수온
  updateValue('flowmeter_inst_val', data.flowmeter_inst_val, 1);    // 순시유량
  updateValue('flowmeter_accum_val', data.flowmeter_accum_val, 0);  // 적산유량
  updateValue('evalve_openrate_val', data.evalve_openrate_val, 0);  // 개도율
  updateValue('pipe_pressure_val', data.pipe_pressure_val, 1);      // 관압
  updateValue('ctrlbox_temp_val', data.ctrlbox_temp_val, 2);        // 온도
  updateValue('driving_emission_val', data.driving_emission_val, 2);// 배출량
  updateValue('cl_1hour_avr_val', data.cl_1hour_avr_val, 3);        // 잔류염소 1시간 평균값
  updateValue('cl_1hour_avr_th_val', data.cl_1hour_avr_th_val, 3);  // 잔류염소 1시간 평균기준값
  updateValue('tu_1hour_avr_val', data.tu_1hour_avr_val, 3);        // 탁도 1시간 평균값
  updateValue('tu_1hour_avr_th_val', data.tu_1hour_avr_th_val, 3);  // 탁도 1시간 평균기준값
  updateValue('ph_1hour_avr_val', data.ph_1hour_avr_val, 3);        // PH 1시간 평균값
  updateValue('ph_1hour_avr_lo_val', data.ph_1hour_avr_lo_val, 3);  // PH 1시간 평균기준LO값
  updateValue('ph_1hour_avr_hi_val', data.ph_1hour_avr_hi_val, 3);  // PH 1시간 평균기준HI값
  updateValue('ec_1hour_avr_val', data.ec_1hour_avr_val, 1);        // 전기전도도 1시간 평균값
  updateValue('ec_1hour_avr_lo_val', data.ec_1hour_avr_lo_val, 1);  // 전기전도도 1시간 평균기준LO값
  updateValue('ec_1hour_avr_hi_val', data.ec_1hour_avr_hi_val, 1);  // 전기전도도 1시간 평균기준HI값
  // 식중독 지수 표시: food_poison_index (숫자 값, 0-100)를 차트에 표시
  updateValue('food_poison_index', data.food_poison_index, 2);

  // 식중독 지수 게이지에 값 표시
  try {
    const foodPoisonGaugeEle = dashboardView.querySelector(`[key="food_poison_index"]`);
    if (foodPoisonGaugeEle) {
      const gaugeValEle = foodPoisonGaugeEle.querySelector('div.val');
      if (gaugeValEle) {
        if (data.food_poison_index !== undefined && typeof data.food_poison_index === 'number' && !isNaN(data.food_poison_index)) {
          // food_poison_index 값 표시 (소수점 2자리)
          gaugeValEle.textContent = getFormatter(2).format(Number(data.food_poison_index.toFixed(2)));
        } else {
          gaugeValEle.textContent = '--';
        }
      }
    }
  } catch (error) {
    console.error('식중독 지수 게이지 업데이트 오류:', error);
  }

  updateValue('virus_inactivation_rate', data.virus_inactivation_rate, 1);  // 소독능 판정 (차트용, virus_inactivation_rate 사용)
  updateValue('daily_cold_water_amount', data.daily_cold_water_amount, 2);  // 냉수 음용량
  updateValue('total_cold_water_amount', data.total_cold_water_amount, 1);  // 총 냉수 음용량
  updateValue('daily_hot_water_amount', data.daily_hot_water_amount, 2);  // 온수 음용량
  updateValue('total_hot_water_amount', data.total_hot_water_amount, 1);  // 총 온수 음용량
  updateValue('daily_saved_carbon_amount', data.daily_saved_carbon_amount, 1);  // 일일 절감 탄소량
  updateValue('total_saved_carbon_amount', data.total_saved_carbon_amount, 1);  // 총 절감 탄소량

  // 절감 탄소량 필드 업데이트 (class="left" 사용)
  const savedCarbonElement = dashboardView.querySelector(`[key="total_saved_carbon_amount"].left`);
  if (savedCarbonElement) {
    if (isValid(data.total_saved_carbon_amount)) {
      const formatter = getFormatter(1);
      const roundedValue = Number(data.total_saved_carbon_amount.toFixed(1));
      savedCarbonElement.textContent = formatter.format(roundedValue);
    } else {
      savedCarbonElement.textContent = '--';
    }
  }

  // 이용자 수 필드 업데이트
  // 실제 장치 데이터에 이용자 수 필드가 포함되지 않을 수 있으므로, 기본값 0으로 표시
  const dailyUserCount = (data.daily_user_count !== undefined && data.daily_user_count !== null)
    ? data.daily_user_count
    : 0;
  const totalUserCount = (data.total_user_count !== undefined && data.total_user_count !== null)
    ? data.total_user_count
    : 0;

  // updateValue 함수로 업데이트 (0도 유효한 값으로 처리)
  updateValue('daily_user_count', dailyUserCount, 0);  // 일일 이용자 수
  updateValue('total_user_count', totalUserCount, 0);  // 총 이용자 수

  // 이용자 수 필드 직접 업데이트 (그래프 선택 영역의 .val 요소) - 강제로 0 표시
  const userCountElement = dashboardView.querySelector(`label[key="daily_user_count"] .val`);
  if (userCountElement) {
    // 항상 숫자로 변환하여 표시 (undefined나 null이어도 0으로 표시)
    const formatter = getFormatter(0);
    const displayValue = (typeof dailyUserCount === 'number' && !isNaN(dailyUserCount))
      ? dailyUserCount
      : 0;
    userCountElement.textContent = formatter.format(displayValue);
  }

  // 추가: 다른 위치에 이용자 수가 표시되는 경우를 대비하여 모든 daily_user_count 요소 업데이트
  const allUserCountElements = dashboardView.querySelectorAll(`[key="daily_user_count"] .val, [key="daily_user_count"] .num`);
  allUserCountElements.forEach(element => {
    const formatter = getFormatter(0);
    const displayValue = (typeof dailyUserCount === 'number' && !isNaN(dailyUserCount))
      ? dailyUserCount
      : 0;
    element.textContent = formatter.format(displayValue);
  });

  // 소독능 판정 게이지에 값 표시 (게이지는 key="virus_inactivation_rate" 요소 사용)
  try {
    const disinfectionGaugeEle = dashboardView.querySelector(`[key="virus_inactivation_rate"]`);
    if (disinfectionGaugeEle) {
      const gaugeValEle = disinfectionGaugeEle.querySelector('div.val');
      const gaugeDirectEle = disinfectionGaugeEle.querySelector('img.direct');

      // virus_inactivation_rate 값 표시 (우선순위 높음)
      if (gaugeValEle) {
        if (data.virus_inactivation_rate !== undefined && typeof data.virus_inactivation_rate === 'number' && !isNaN(data.virus_inactivation_rate)) {
          // virus_inactivation_rate 값 표시 (소수점 1자리)
          gaugeValEle.textContent = getFormatter(1).format(Number(data.virus_inactivation_rate.toFixed(1)));

          // virus_inactivation_rate 값에 따라 게이지 방향 설정 (만족/불만족)
          // 값이 1보다 크면 만족, 1보다 작으면 불만족
          if (gaugeDirectEle) {
            // 에러 핸들러 제거 (무한 루프 방지)
            gaugeDirectEle.onerror = null;

            if (data.virus_inactivation_rate >= 1) {
              gaugeDirectEle.className = 'direct type01';
              gaugeDirectEle.src = '/images/mobile/blue_direct.svg';
            } else {
              gaugeDirectEle.className = 'direct type02';
              gaugeDirectEle.src = '/images/mobile/red_direct.svg';
            }
          }
        }
        // disinfection_ct 값 표시 (virus_inactivation_rate가 없을 때만, 하위 호환성)
        else if (data.disinfection_ct !== undefined && typeof data.disinfection_ct === 'number' && !isNaN(data.disinfection_ct)) {
          // disinfection_ct 값 표시 (정수로 표시)
          const disinfectionValue = Math.round(data.disinfection_ct);
          gaugeValEle.textContent = disinfectionValue.toString();

          // disinfection_ct 값에 따라 게이지 방향 설정 (만족/불만족)
          if (gaugeDirectEle) {
            // 에러 핸들러 제거 (무한 루프 방지)
            gaugeDirectEle.onerror = null;

            if (data.disinfection_ct >= 12) {
              gaugeDirectEle.className = 'direct type01';
              gaugeDirectEle.src = '/images/mobile/blue_direct.svg';
            } else {
              gaugeDirectEle.className = 'direct type02';
              gaugeDirectEle.src = '/images/mobile/red_direct.svg';
            }
          }
        } else {
          gaugeValEle.textContent = '--';
        }
      }
    }
  } catch (error) {
    console.error('소독능 판정 게이지 업데이트 오류:', error);
  }

  // 수질 음용 적합성 판정 표시
  const drikingWaterQualityResultElement = dashboardView.querySelector(`[key="driking_water_quality_result"]`);
  if (drikingWaterQualityResultElement) {
    const titleEle = drikingWaterQualityResultElement.querySelector('div.big_t');
    const descriptionEle = drikingWaterQualityResultElement.querySelector('div.small_t');

    // titleEle과 descriptionEle이 존재하는지 확인
    if (titleEle && descriptionEle) {
      // data.driking_water_quality_result 값 확인 (다양한 필드명 시도)
      // 1. SWF 형식: driking_water_quality_result
      // 2. UCX 형식: water_quality_result (가능성)
      // 3. 기타 변형: drinking_water_quality_result (오타 가능성)
      let qualityResult = data.driking_water_quality_result;

      // UCX 형식 필드명도 확인
      if (qualityResult === undefined || qualityResult === null) {
        qualityResult = data.water_quality_result;
      }
      if (qualityResult === undefined || qualityResult === null) {
        qualityResult = data.drinking_water_quality_result;
      }

      // 숫자로 변환 시도 (문자열인 경우 대비)
      if (qualityResult !== undefined && qualityResult !== null) {
        qualityResult = Number(qualityResult);
        if (isNaN(qualityResult)) {
          qualityResult = undefined;
        }
      }

      // UCX 형식 데이터인지 확인 (ph_val, cl_val 등이 있으면 UCX 형식)
      const isUCXFormat = data.ph_val !== undefined || data.cl_val !== undefined || data.tu_val !== undefined;

      // UCX 형식 데이터이고 qualityResult가 없으면 계산
      if (isUCXFormat && (qualityResult === undefined || qualityResult === null)) {
        // UCX 형식 데이터로부터 수질 음용 적합성 판정 계산
        const ph = data.ph_val;
        const cl = data.cl_val;
        const tu = data.tu_val;

        if (ph !== undefined && cl !== undefined && tu !== undefined) {
          // 판정 기준: pH 6.5~8.5, 잔류염소 0.1~4.0, 탁도 0~1.0
          const phOk = ph >= 6.5 && ph <= 8.5;
          const clOk = cl >= 0.1 && cl <= 4.0;
          const tuOk = tu >= 0 && tu <= 1.0;

          if (phOk && clOk && tuOk) {
            qualityResult = 1; // 매우좋음
          } else if (phOk || clOk || tuOk) {
            qualityResult = 2; // 좋음
          } else {
            qualityResult = 3; // 점검중
          }

          // 계산된 값을 data 객체에도 추가 (다른 로직에서 사용할 수 있도록)
          data.driking_water_quality_result = qualityResult;

          console.log('[수질 음용 적합성 판정] UCX 형식 데이터로부터 계산:', {
            ph,
            cl,
            tu,
            calculatedValue: qualityResult
          });
        } else {
          // 데이터가 부족하면 점검중
          qualityResult = 3;
          console.warn('[수질 음용 적합성 판정] UCX 형식 데이터 수신 - 필수 값 부족, 점검중으로 설정');
        }
      }

      // 디버깅: 실제 데이터 확인 (전체 키 확인)
      const allKeys = Object.keys(data);
      const qualityRelatedKeys = allKeys.filter(k => {
        const lower = k.toLowerCase();
        return lower.includes('quality') || lower.includes('water') || lower.includes('driking') || lower.includes('drinking');
      });

      console.log('[수질 음용 적합성 판정] 데이터 확인:', {
        driking_water_quality_result: data.driking_water_quality_result,
        water_quality_result: data.water_quality_result,
        drinking_water_quality_result: data.drinking_water_quality_result,
        qualityResult,
        isUCXFormat,
        allDataKeys: allKeys, // 전체 키 출력
        qualityRelatedKeys
      });

      if (qualityResult === 1) {
        titleEle.textContent = "매우좋음";
        descriptionEle.textContent = "정기 점검만 필요, 문제없음";
        drikingWaterQualityResultElement.className = `water_quality_status status01`;
      }
      else if (qualityResult === 2) {
        titleEle.textContent = "좋음";
        descriptionEle.textContent = "관찰 필요, 추가 모니터링 권장";
        drikingWaterQualityResultElement.className = `water_quality_status status02`;
      }
      else if (qualityResult === 3) {
        titleEle.textContent = "점검중";
        descriptionEle.textContent = "장치 점검 중, 음용 금지";
        drikingWaterQualityResultElement.className = `water_quality_status status03`;
      }
      else {
        // 값이 없거나 정의되지 않은 값 (undefined, null, 0 또는 기타)인 경우 기본값으로 처리
        titleEle.textContent = "--";
        descriptionEle.textContent = "데이터 수신 대기중";
        drikingWaterQualityResultElement.className = `water_quality_status status03`;
      }

      // 디버깅 로그
      console.log('[수질 음용 적합성 판정] 업데이트:', {
        qualityResult,
        titleText: titleEle.textContent,
        descriptionText: descriptionEle.textContent,
        className: drikingWaterQualityResultElement.className
      });
    } else {
      console.warn('[수질 음용 적합성 판정] 요소를 찾을 수 없음:', {
        hasTitleEle: !!titleEle,
        hasDescriptionEle: !!descriptionEle
      });
    }
  } else {
    console.warn('[수질 음용 적합성 판정] 메인 요소를 찾을 수 없음: [key="driking_water_quality_result"]');
  }

  // 식중독 지수 등급 표시 (food_poison_level)
  // 0: 관심, 1: 경고, 2: 주의, 3: 위험
  const foodPoisonLevelEle = dashboardView.querySelector(`img[key="food_poison_level"]`);
  if (foodPoisonLevelEle && data.food_poison_level !== undefined && data.food_poison_level !== null) {
    const level = Math.floor(data.food_poison_level);
    if (level === 0) {
      // 관심
      foodPoisonLevelEle.className = 'direct type01';
      foodPoisonLevelEle.src = '/images/mobile/blue_direct.svg';
    }
    else if (level === 1) {
      // 경고
      foodPoisonLevelEle.className = 'direct type03';
      foodPoisonLevelEle.src = '/images/mobile/orange_direct.svg';
    }
    else if (level === 2) {
      // 주의
      foodPoisonLevelEle.className = 'direct type02';
      foodPoisonLevelEle.src = '/images/mobile/green_direct.svg';
    }
    else if (level === 3) {
      // 위험
      foodPoisonLevelEle.className = 'direct type04';
      foodPoisonLevelEle.src = '/images/mobile/red_direct.svg';
    }
    else {
      // 정의되지 않은 값
      foodPoisonLevelEle.className = 'direct type01';
      foodPoisonLevelEle.src = '/images/mobile/blue_direct.svg';
    }
  }

  if (addDataToChart({ data, lt: parsedDt.toISOString() }, true)) {
    if (chartState && chartState.isRealtime) {
      if (chartState.currentRange.limitRange.end < parseDt)
        chartState.currentRange.limitRange.end = parsedDt;
      renormalizeAllData();
      myChart.update();
      btnLabelUpdate();
      updateDataRangeText(chartState.currentRange.start, chartState.currentRange.limitRange.end);
    }
  }

  checkLongtimeAgo();

  Object.assign(AI_CACHE, data);
  return true;
};

/**
 * 세정시작 버튼
 * @param {"i5_tu_cleaning_open_ctrl"|"i5_cl_cleaning_open_ctrl"} key 
 */
const requestCleaning = (key, okAction, restoreAction) => {
  const url = `/api/devices/SWF/${srn}/DO`;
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
      // closeLoading();
      return response.json();
    })
    .then(data => {
      if (data.data) {
        loadingState[data.data.request_time] = {
          okAction, restoreAction, timeoutId: setTimeout(() => {
            if (loadingState[data.data.request_time]) {
              const name = restoreAction ? restoreAction() + ' ' : '';
              alert(`${name}작업이 너무 오래 걸려서 로딩을 중단했습니다.`);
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
        if (data.code === 'ERR_SRV_AUTH_018') alert('작업을 수행할 수 있는 권한이 할당되지 않았습니다. 관리자에게 문의해 주십시오.');
        else if (data.code === 'ERR_CTR_DVCS_OUT_004') alert('작업을 수행할 수 있는 권한이 할당되지 않았습니다. 관리자에게 문의해 주십시오.');
        else alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
      }

    })
    .catch(err => {
      console.error(err);
      restoreAction && restoreAction();
      alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
    });
};

const requestDatRefresh = (img, okAction, restoreAction) => {
  const url = `/api/devices/SWF/${srn}/refresh`;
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
        loadingState[data.data.request_time] = {
          okAction, restoreAction, timeoutId: setTimeout(() => {
            if (loadingState[data.data.request_time]) {
              const name = restoreAction ? restoreAction() + ' ' : '';
              alert(`${name}작업이 너무 오래 걸려서 로딩을 중단했습니다.`);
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
        if (data.code === 'ERR_SRV_AUTH_018') alert('권한이 없습니다.');
        else alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
      }
    })
    .catch(err => {
      console.error(err);
      restoreAction && restoreAction();
      alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
    });
};

const _createCleaningAction = async (element, startKey, stopKey) => {
  if (!confirm('제어명령을 실행하시겠습니까?', true)) return;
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
        element.title = `${titleEle.textContent} 종료하기`;
        element.setAttribute('aria-label', `${titleEle.textContent} 종료 실행 버튼`);
        alert(`"${titleEle.textContent}-세정시작" 명령을 올바르게 실행하였습니다.`);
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
        element.title = `${titleEle.textContent} 시작하기`;
        element.setAttribute('aria-label', `${titleEle.textContent} 시작 실행 버튼`);
        alert(`"${titleEle.textContent}-세정종료" 명령을 올바르게 실행하였습니다.`);
      },
      () => {
        parent.classList.remove('ing');
        element.disabled = false;
        return `"${titleEle.textContent}-세정시작"`;
      }
    );
  }
};

dashboardView.querySelector('[key="i5_tu_cleaning_stts"].state button')
  .addEventListener(
    'click',
    (e) => _createCleaningAction(e.currentTarget, 'i5_tu_cleaning_open_ctrl', 'i5_tu_cleaning_close_ctrl')

  );
dashboardView.querySelector('[key="i5_cl_cleaning_stts"].state button')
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
      alert('"새로고침" 명령을 올바르게 실행하였습니다.');
    },
    () => {
      element.disabled = false;
      img.style.animation = 'none';
      return '"새로고침"';
    }
  );
});

/**
 * 
 * @param {Object} data 
 * @param {string} dt 
 * @returns 
 */
const updateAnalogOutputData = (data, dt) => {
  const parsedDt = parseDt(dt);
  if (parsedDt <= getAoDt(dashboardView)) return false;
  setAoDt(dashboardView, parsedDt.getTime());

  if (data === null) {
    alert('장치로부터 잘못된 형식의 아날로그 출력을 수신 받아 표시할 수 없는 데이터가 존재합니다.');
    return false;
  }

  if (!isLoadedData.ao) {
    const manual_openrate_set = dashboardView.querySelector('input[key="manual_openrate_set"]');
    if (manual_openrate_set) {
      manual_openrate_set.value = data.manual_openrate_set;
    }
  }

  const updateValue = (key, value, fixed = 1) => {
    const targetElement = dashboardView.querySelector(`[key="${key}"].val`);
    if (targetElement) {
      targetElement.value = isValid(value) && value.toFixed(fixed) || '';
    }
  };

  updateValue('ctrlbox_fan_temp_set', data.ctrlbox_fan_temp_set);       // 제어반 팬 온도 설정
  updateValue('ctrlbox_heater_temp_set', data.ctrlbox_heater_temp_set); // 제어반 히터 온도 설정

  const updatePopupValue = (key, value, fixed = 3) => {
    const targetElement = SETTING_LAYER_POPOUP_TEMPLATE.querySelector(`[key=${key}]`);
    if (targetElement && isValid(value)) {
      targetElement.value = value.toFixed(fixed);
    }
  };

  updatePopupValue('cl_th_set', data.cl_th_set);
  updatePopupValue('cl_avr_set', data.cl_avr_set, 1);
  updatePopupValue('cl_delaytime_set', data.cl_delaytime_set, 0);
  updatePopupValue('tu_th_set', data.tu_th_set);
  updatePopupValue('tu_surcharge_set', data.tu_surcharge_set);
  updatePopupValue('tu_delaytime_set', data.tu_delaytime_set, 0);
  updatePopupValue('ph_loth_set', data.ph_loth_set);
  updatePopupValue('ph_hith_set', data.ph_hith_set);
  updatePopupValue('ph_discount_set', data.ph_discount_set);
  updatePopupValue('ph_surcharge_set', data.ph_surcharge_set);
  updatePopupValue('ph_delaytime_set', data.ph_delaytime_set, 0);
  updatePopupValue('ec_loth_set', data.ec_loth_set, 1);
  updatePopupValue('ec_hith_set', data.ec_hith_set, 1);
  updatePopupValue('ec_discount_set', data.ec_discount_set, 1);
  updatePopupValue('ec_surcharge_set', data.ec_surcharge_set, 1);
  updatePopupValue('ec_delaytime_set', data.ec_delaytime_set, 0);
  updatePopupValue('time_driving_hh_set', data.time_driving_hh_set, 0);
  updatePopupValue('time_driving_mm_set', data.time_driving_mm_set, 0);
  updatePopupValue('time_driving_duration_set', data.time_driving_duration_set, 0);

  // New cleaning setting values
  updatePopupValue('cl_cleaning_high', data.cl_cleaning_high);
  updatePopupValue('cl_cleaning_low', data.cl_cleaning_low);
  updatePopupValue('tu_cleaning_high', data.tu_cleaning_high);
  updatePopupValue('tu_cleaning_low', data.tu_cleaning_low);

  // Added cleaning settings (Cycle, Duration, Delay)
  updatePopupValue('tu_cleaning_interval', data.tu_cleaning_interval, 0);
  updatePopupValue('cl_cleaning_interval', data.cl_cleaning_interval, 0);
  updatePopupValue('tu_cleaning_period', data.tu_cleaning_period, 0);
  updatePopupValue('cl_cleaning_period', data.cl_cleaning_period, 0);
  updatePopupValue('tu_cleaning_delay', data.tu_cleaning_delay, 0);
  updatePopupValue('cl_cleaning_delay', data.cl_cleaning_delay, 0);
  updatePopupValue('ph_cleaning_high', data.ph_cleaning_high);
  updatePopupValue('ph_cleaning_low', data.ph_cleaning_low);
  updatePopupValue('ec_cleaning_high', data.ec_cleaning_high, 1);
  updatePopupValue('ec_cleaning_low', data.ec_cleaning_low, 1);
  updatePopupValue('em_closing_time_set', data.em_closing_time_set, 0);
  updatePopupValue('ctrlbox_lotemp_set', data.ctrlbox_lotemp_set, 2);
  updatePopupValue('ctrlbox_lotemp_duration_set', data.ctrlbox_lotemp_duration_set, 0);
  updatePopupValue('ctrlbox_lotemp_openrate_set', data.ctrlbox_lotemp_openrate_set, 2);
  updatePopupValue('pipe_depth_set', data.pipe_depth_set, 1);
  updatePopupValue('step1_pipe_len_set', data.step1_pipe_len_set, 1);
  updatePopupValue('step2_pipe_len_set', data.step2_pipe_len_set, 1);
  updatePopupValue('step3_pipe_len_set', data.step3_pipe_len_set, 1);
  updatePopupValue('step4_pipe_len_set', data.step4_pipe_len_set, 1);
  updatePopupValue('step5_pipe_len_set', data.step5_pipe_len_set, 1);
  updatePopupValue('step1_openrate_set', data.step1_openrate_set, 2);
  updatePopupValue('step2_openrate_set', data.step2_openrate_set, 2);
  updatePopupValue('step3_openrate_set', data.step3_openrate_set, 2);
  updatePopupValue('step4_openrate_set', data.step4_openrate_set, 2);
  updatePopupValue('step5_openrate_set', data.step5_openrate_set, 2);

  Object.assign(AO_CACHE, data);
  return true;
};

/**
 * 
 * @param {Object} data 
 * @param {string} dt 
 * @returns 
 */
const updateDigitalData = (data, dt) => {
  if (!dashboardView) {
    console.error('[SWF 상세페이지] updateDigitalData: dashboardView가 없습니다!');
    return false;
  }

  console.log('[updateDigitalData] 함수 호출:', {
    dt,
    hasData: !!data,
    i5_tu_cleaning_stts: data?.i5_tu_cleaning_stts,
    i5_cl_cleaning_stts: data?.i5_cl_cleaning_stts,
    allKeys: data ? Object.keys(data) : []
  });

  const parsedDt = parseDt(dt);
  const currentDiDt = getDiDt(dashboardView);
  console.log('[updateDigitalData] 시간 비교:', {
    parsedDt: parsedDt.getTime(),
    currentDiDt,
    willSkip: parsedDt <= currentDiDt
  });

  // 새로고침 모드일 때는 시간 조건 무시
  if (!isRefreshMode && parsedDt <= currentDiDt) {
    console.log('[updateDigitalData] 시간 조건으로 인해 스킵됨', { isRefreshMode, parsedDt: parsedDt.getTime(), currentDiDt });
    return false;
  }

  if (isRefreshMode) {
    console.log('[updateDigitalData] 새로고침 모드 - 시간 조건 무시하고 업데이트:', {
      parsedDt: parsedDt.getTime(),
      currentDiDt
    });
  }
  setDiDt(dashboardView, parsedDt.getTime());

  if (data === null) {
    console.error('[updateDigitalData] data가 null입니다.');
    alert('장치로부터 잘못된 형식의 아날로그 입력을 수신 받아 표시할 수 없는 데이터가 존재합니다.');
    return false;
  }

  const updateCleaner = (key, value) => {
    console.log('[updateCleaner] 호출:', {
      key,
      value,
      valueType: typeof value,
      valueCoerced: !!value,
      isNumber: typeof value === 'number',
      isBoolean: typeof value === 'boolean'
    });

    for (const mainElement of [dashboardView, SETTING_LAYER_POPOUP_TEMPLATE]) {
      const targetElements = mainElement.querySelectorAll(`[key="${key}"].state`);
      console.log('[updateCleaner] 요소 찾기:', {
        key,
        mainElement: mainElement === dashboardView ? 'dashboardView' : 'SETTING_LAYER_POPOUP_TEMPLATE',
        foundElements: targetElements.length
      });

      for (const targetElement of targetElements) {
        const titleEle = targetElement.previousElementSibling;
        const button = targetElement.querySelector('button');

        console.log('[updateCleaner] 요소 상세:', {
          key,
          hasTitleEle: !!titleEle,
          hasButton: !!button,
          titleText: titleEle?.textContent,
          currentButtonText: button?.textContent
        });

        if (titleEle && button) {
          targetElement.classList.remove('ing');
          button.disabled = false;

          const newText = value ? '세정중지' : '세정시작';
          const newNextCleaning = value ? 'stop' : 'start';

          console.log('[updateCleaner] 버튼 업데이트:', {
            key,
            value,
            oldText: button.textContent,
            newText,
            newNextCleaning
          });

          if (value) {
            button.nextCleaning = 'stop';
            button.textContent = '세정중지';
            button.title = `${titleEle.textContent} 종료하기`;
            button.setAttribute('aria-label', `${titleEle.textContent} 종료 실행 버튼`);
          }
          else {
            button.nextCleaning = 'start';
            button.textContent = '세정시작';
            button.title = `${titleEle.textContent} 시작하기`;
            button.setAttribute('aria-label', `${titleEle.textContent} 시작 실행 버튼`);
          }

          console.log('[updateCleaner] 버튼 업데이트 완료:', {
            key,
            finalText: button.textContent,
            finalNextCleaning: button.nextCleaning
          });
        } else {
          console.warn('[updateCleaner] 요소를 찾을 수 없음:', {
            key,
            hasTitleEle: !!titleEle,
            hasButton: !!button
          });
        }
      }
    }
  };

  // 파이프 팬 동작
  const targetElement = dashboardView.querySelector(`i[key="heater_fan_driving_stts"]`);
  if (targetElement) {
    if (data.fan_driving_stts)
      targetElement.innerHTML = PIPE_FAN_HTML;
    else if (data.heater_driving_stts)
      targetElement.innerHTML = PIPE_HEATER_HTML;
    else targetElement.innerHTML = PIPE_NONE_HTML;
  }

  // 유량: i5_sample_water_stts (0: check Flow, 1: Normal Flow)
  const i5_sample_water_stts = dashboardView.querySelector('[key="i5_sample_water_stts"].cnter_text');
  if (i5_sample_water_stts) {
    // 값이 undefined가 아닌 경우에만 처리
    if (data.i5_sample_water_stts !== undefined && data.i5_sample_water_stts !== null) {
      // 0 또는 false: Check Flow, 1 또는 true: Normal Flow
      if (data.i5_sample_water_stts === 1 || data.i5_sample_water_stts === true) {
        i5_sample_water_stts.textContent = 'Normal Flow';
        i5_sample_water_stts.classList.remove('orange');
      } else {
        // 0 또는 false
        i5_sample_water_stts.textContent = 'Check Flow';
        i5_sample_water_stts.classList.add('orange');
      }
    } else {
      // 데이터가 없는 경우 기본값 표시
      i5_sample_water_stts.textContent = '--';
      i5_sample_water_stts.classList.remove('orange');
    }
  }

  // 탁도세정
  console.log('[updateDigitalData] 탁도세정 값 업데이트 시작:', {
    i5_tu_cleaning_stts: data.i5_tu_cleaning_stts,
    type: typeof data.i5_tu_cleaning_stts
  });
  updateCleaner('i5_tu_cleaning_stts', data.i5_tu_cleaning_stts);
  console.log('[updateDigitalData] 탁도세정 값 업데이트 완료');

  // 잔류염소세정
  console.log('[updateDigitalData] 잔류염소세정 값 업데이트 시작:', {
    i5_cl_cleaning_stts: data.i5_cl_cleaning_stts,
    type: typeof data.i5_cl_cleaning_stts
  });
  updateCleaner('i5_cl_cleaning_stts', data.i5_cl_cleaning_stts);
  console.log('[updateDigitalData] 잔류염소세정 값 업데이트 완료');

  // const updateCommStts = (key, value) => {
  //   for (const mainElement of [dashboardView, SETTING_LAYER_POPOUP_TEMPLATE]) {
  //     const targetElements = mainElement.querySelectorAll(`[key="${key}"].line`);
  //     for (const targetElement of targetElements) {
  //       if (value) targetElement.classList.remove('problem');
  //       else targetElement.classList.add('problem');
  //     }
  //   }
  // };

  // updateCommStts('plc_comm_stts', data.plc_comm_stts);  // 현장장비 통신상태
  // updateCommStts('i5_comm_stts', data.i5_comm_stts);    // 수질계측기 통신상태
  // 연결상태 시간 갱신
  const refreshTimeStr = parsedDt.toLocaleString('sv').replace(/[-]/g, '.').replace(/[,]/g, '');
  const refreshTimeStrSplit = refreshTimeStr.split(' ');
  dashboardView.querySelector('[key="di-update-date"]').textContent = refreshTimeStrSplit[0];
  dashboardView.querySelector('[key="di-update-time"]').textContent = refreshTimeStrSplit[1];

  checkLongtimeAgo();

  // 전동밸브 운전 상태
  if (!isLoadedData.di) {
    if (data.booth_door_auto_stts) {
      onAutomaticRemoteController();
    }
    else if (data.booth_door_manual_stts) {
      onManualRemoteController(data.booth_door_lock_stts);
    }
  }

  // 측정상태 항목
  const updateValue1 = (key, value, state) => {
    for (const mainElement of [dashboardView, SETTING_LAYER_POPOUP_TEMPLATE]) {
      const targetElement = mainElement.querySelector(`li[key="${key}"]`);
      if (targetElement) {
        if (value) targetElement.classList.add(state);
        else targetElement.classList.remove(state);
      }
    }
  };

  updateValue1('cl_driving_stts', data.cl_driving_stts, 'active');
  updateValue1('tu_driving_stts', data.tu_driving_stts, 'active');
  updateValue1('ph_driving_stts', data.ph_driving_stts, 'active');
  updateValue1('ec_driving_stts', data.ec_driving_stts, 'active');
  updateValue1('cl_driving_stts', data.cl_select_stts, 'on');
  updateValue1('tu_driving_stts', data.tu_select_stts, 'on');
  updateValue1('ph_driving_stts', data.ph_select_stts, 'on');
  updateValue1('ec_driving_stts', data.ec_select_stts, 'on');

  const updateCheckedInput = (key, value) => {
    for (const mainElement of [dashboardView, SETTING_LAYER_POPOUP_TEMPLATE]) {
      const targetElement = mainElement.querySelector(`input[key="${key}"]`);
      if (targetElement) {
        targetElement.checked = value;
      }
    }
  };

  updateCheckedInput('em_closure_sel_stts', data.em_closure_sel_stts); // 비상닫힘 선택 상태
  updateCheckedInput('time_driving_sel_stts', data.time_driving_sel_stts); // 시간운전 선택 상태

  if (addDataToChart({ data, lt: parsedDt.toISOString() }, true)) {
    if (chartState && chartState.isRealtime) {
      if (chartState.currentRange.limitRange.end < parseDt)
        chartState.currentRange.limitRange.end = parsedDt;
      renormalizeAllData();
      myChart.update();
      btnLabelUpdate();
      updateDataRangeText(chartState.currentRange.start, chartState.currentRange.limitRange.end);
    }
  }

  // 캐쉬 갱신
  Object.assign(DI_CACHE, data);
  return true;
};

/**
 * 디지털 출력 데이터 업데이트
 * @param {Object} data 
 * @param {string} dt 
 * @returns 
 */
const updateDigitalOutputData = (data, dt) => {
  if (data === null) {
    console.warn('DO 데이터가 null입니다.');
    return false;
  }

  // DO 데이터는 주로 제어 상태를 나타내므로, 필요시 UI 업데이트 로직을 여기에 추가
  // 현재는 캐시에만 저장
  Object.assign(DO_CACHE, data);
  return true;
};

/**
   * 
   * @param {Object} data 
   * @param {number} data.operation_start_time
   * @param {number} data.operation_end_time
   * @param {string} dt
   */
const updateInfoData = (data, dt) => {
  if (!dashboardView) {
    console.error('[updateInfoData] dashboardView가 없습니다.');
    return false;
  }

  const parsedDt = parseDt(dt);
  if (parsedDt <= getInfoDt(dashboardView)) return false;
  setInfoDt(dashboardView, parsedDt.getTime());

  if (data === null) {
    openFailPop('장치로부터 잘못된 형식의 디지털 입력을 수신 받아 표시할 수 없는 데이터가 존재합니다.');
    return false;
  }

  console.log('[updateInfoData] Info 데이터 수신:', {
    operation_start_time: data.operation_start_time,
    operation_end_time: data.operation_end_time,
    dataKeys: Object.keys(data)
  });

  const updateTime = (key, value) => {
    const targetElement = dashboardView.querySelector(`span[key="${key}"]`);
    if (targetElement) {
      if (typeof value === 'string' && value.length === 4) {
        const formattedTime = `${value[0]}${value[1]}:${value[2]}${value[3]}`;
        targetElement.textContent = formattedTime;
        console.log(`[updateInfoData] ${key} 업데이트:`, formattedTime);
      } else if (typeof value === 'string' && value.includes(':')) {
        // 이미 "HH:MM" 형식인 경우
        targetElement.textContent = value;
        console.log(`[updateInfoData] ${key} 업데이트 (이미 포맷됨):`, value);
      } else {
        targetElement.textContent = '--:--';
        console.warn(`[updateInfoData] ${key} 값 형식 오류:`, value);
      }
    } else {
      console.warn(`[updateInfoData] ${key} 요소를 찾을 수 없습니다.`);
    }

    const hhTargetElement = SETTING_LAYER_POPOUP_TEMPLATE.querySelector(`input[key="${key}_hh"]`);
    if (hhTargetElement) {
      if (typeof value === 'string' && value.length === 4) {
        hhTargetElement.value = Number(`${value[0]}${value[1]}`);
      } else if (typeof value === 'string' && value.includes(':')) {
        const [h] = value.split(':');
        hhTargetElement.value = Number(h);
      } else {
        hhTargetElement.value = '';
      }
    }

    const mmTargetElement = SETTING_LAYER_POPOUP_TEMPLATE.querySelector(`input[key="${key}_mm"]`);
    if (mmTargetElement) {
      if (typeof value === 'string' && value.length === 4) {
        mmTargetElement.value = Number(`${value[2]}${value[3]}`);
      } else if (typeof value === 'string' && value.includes(':')) {
        const [, m] = value.split(':');
        mmTargetElement.value = Number(m);
      } else {
        mmTargetElement.value = '';
      }
    }
  };

  updateTime(`operation_start_time`, data.operation_start_time);
  updateTime(`operation_end_time`, data.operation_end_time);


  // operation_wait_time, data_transfer_time 업데이트 (값이 유효할 때만)
  const updateEtcInput = (key, value) => {
    if (value === undefined || value === null || value === '') return;

    // 팝업이 열려있거나 템플릿의 input 값 업데이트
    const targetElement = SETTING_LAYER_POPOUP_TEMPLATE.querySelector(`input[key="${key}"]`);
    if (targetElement) {
      targetElement.value = value;
    }
  };

  // 소켓 데이터에 필드가 없거나 비어있으면 캐시를 덮어쓰지 않도록 제거
  if (data.operation_wait_time === undefined || data.operation_wait_time === null || data.operation_wait_time === '') {
    delete data.operation_wait_time;
  } else {
    updateEtcInput('operation_wait_time', data.operation_wait_time);
  }

  if (data.data_transfer_time === undefined || data.data_transfer_time === null || data.data_transfer_time === '') {
    delete data.data_transfer_time;
  } else {
    updateEtcInput('data_transfer_time', data.data_transfer_time);
  }

  Object.assign(INFO_CACHE, data);

  checkOperationTime();
  return true;
};

const requestFanTemperature = (key, name, value, okAction, restoreAction) => {
  const url = `/api/devices/SWF/${srn}/AO`;
  const method = 'POST';
  const body = {};
  body[key] = value;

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
        // okAction && okAction();
        loadingState[data.data.request_time] = {
          name, okAction, restoreAction, timeoutId: setTimeout(() => {
            if (loadingState[data.data.request_time]) {
              restoreAction && restoreAction();
              alert(`수신이 지연되어 ${name}명령의 실행여부를 확인할 수 없습니다.`);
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
        if (data.code === 'ERR_SRV_AUTH_018') alert('작업을 수행할 수 있는 권한이 할당되지 않았습니다. 관리자에게 문의해 주십시오.');
        else if (data.code === 'ERR_CTR_DVCS_OUT_004') alert('작업을 수행할 수 있는 권한이 할당되지 않았습니다. 관리자에게 문의해 주십시오.');
        else alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
      }
    })
    .catch(err => {
      console.error(err);
      restoreAction && restoreAction();
      alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
    });
};

for (const key of ['ctrlbox_fan_temp_set', 'ctrlbox_heater_temp_set']) {
  const targetElement = dashboardView.querySelector(`[key="${key}"].val`);
  if (targetElement) {
    targetElement.addEventListener('change', (e) => {
      if (targetElement.reportValidity()) {
        let name = '';
        if (key === 'ctrlbox_heater_temp_set') name = '"제어반 히터 온도 설정" ';
        else if (key === 'ctrlbox_fan_temp_set') name = '"제어반 팬 온도 설정" ';

        targetElement.parentElement?.classList.add('disabled');
        requestFanTemperature(
          key,
          name,
          targetElement.value,
          () => {
            targetElement.parentElement?.classList.remove('disabled');
            alert(`${name}이 성공하였습니다.`);
          },
          () => {
            targetElement.parentElement?.classList.remove('disabled');
            targetElement.value = isValid(AO_CACHE[key]) && AO_CACHE[key].toFixed(1) || '';
            return name;
          },
        );
      }
    });
  }
}

const remoteControlAutomaticBtn = document.getElementById('remote-control-automatic-btn');
const remoteControlManualBtn = document.getElementById('remote-control-manual-btn');
const remoteControlAutomatic = document.getElementById('remote-control-automatic');
const remoteControlManual = document.getElementById('remote-control-manual');
const remoteControlManualOpen = document.getElementById('remote-control-manual-open');
const remoteControlManualStop = document.getElementById('remote-control-manual-stop');
const remoteControlManualClose = document.getElementById('remote-control-manual-close');
const deviceRemoteRebootBtn = document.getElementById('device-remote-reboot-btn');
const resetRemoteController = () => {
  remoteControlAutomaticBtn.classList.remove('active');
  remoteControlManualBtn.classList.remove('active');

  remoteControlAutomatic.style.display = 'none';
  remoteControlManual.style.display = 'none';

  resetManualRemoteController();
};

const onAutomaticRemoteController = () => {
  resetRemoteController();
  remoteControlAutomaticBtn.classList.add('active');
  remoteControlAutomatic.style.display = 'flex';
};

const onManualRemoteController = (close) => {
  resetRemoteController();
  resetManualRemoteController();
  remoteControlManualBtn.classList.add('active');
  remoteControlManual.style.display = 'block';

  if (close) {
    remoteControlManualClose.classList.add('active');
  }
  else {
    remoteControlManualOpen.classList.add('active');
  }
};
const resetManualRemoteController = () => {
  remoteControlManualOpen.classList.remove('active');
  remoteControlManualStop.classList.remove('active');
  remoteControlManualClose.classList.remove('active');
};

remoteControlAutomaticBtn.addEventListener("click", async (e) => {
  e.preventDefault();
  if (remoteControlAutomaticBtn.classList.contains('active')) return;
  if (!confirm('제어명령을 실행하시겠습니까?')) return;

  const loadingId = ++currentRemoteID;
  startRemoteBtnDisabled(remoteControlAutomaticBtn);
  const okAction = () => {
    onAutomaticRemoteController();
    endRemoteBtnDisabled(loadingId);
    alert('"자동제어" 명령을 올바르게 실행하였습니다.');
  };
  requestValve('booth_door_auto_ctrl', okAction, () => endRemoteBtnDisabled(loadingId));
});
remoteControlManualBtn.addEventListener("click", async (e) => {
  e.preventDefault();
  if (remoteControlManualBtn.classList.contains('active')) return;
  if (!confirm('제어명령을 실행하시겠습니까?')) return;

  const loadingId = ++currentRemoteID;
  startRemoteBtnDisabled(remoteControlManualBtn);
  const okAction = () => {
    const isClose = DI_CACHE.evalve_fclose_stts || DI_CACHE.evalve_closing_stts;
    const isOpen = DI_CACHE.evalve_fopen_stts || DI_CACHE.evalve_opening_stts;
    const isStop = DI_CACHE.evalve_stop_stts;
    onManualRemoteController(isStop, isClose, isOpen);
    endRemoteBtnDisabled(loadingId);
    alert('"수동제어" 명령을 올바르게 실행하였습니다.');
  };
  requestValve('booth_door_manual_ctrl', okAction, () => endRemoteBtnDisabled(loadingId));
});
remoteControlManualClose.addEventListener('click', async (e) => {
  if (remoteControlManualClose.classList.contains('active')) return;
  if (!confirm('제어명령을 실행하시겠습니까?')) return;

  const loadingId = ++currentRemoteID;
  startRemoteBtnDisabled(remoteControlManualClose, true);
  const okAction = () => {
    resetManualRemoteController();
    remoteControlManualClose.classList.add('active');
    endRemoteBtnDisabled(loadingId);
    alert('"닫힘제어" 명령을 올바르게 실행하였습니다.');
  };
  requestValve('booth_door_lock_ctrl', okAction, () => endRemoteBtnDisabled(loadingId));
});
remoteControlManualOpen.addEventListener('click', async (e) => {
  if (remoteControlManualOpen.classList.contains('active')) return;
  if (!confirm('제어명령을 실행하시겠습니까?')) return;

  const loadingId = ++currentRemoteID;
  startRemoteBtnDisabled(remoteControlManualOpen, true);
  const okAction = () => {
    resetManualRemoteController();
    remoteControlManualOpen.classList.add('active');
    endRemoteBtnDisabled(loadingId);
    alert('"열림제어" 명령을 올바르게 실행하였습니다.');
  };
  requestValve('booth_door_unlock_ctrl', okAction, () => endRemoteBtnDisabled(loadingId));
});

deviceRemoteRebootBtn && deviceRemoteRebootBtn.addEventListener('click', async (e) => {
  e.preventDefault();
  const animation = `refresh 2s linear infinite`;
  const img = deviceRemoteRebootBtn.querySelector('img');
  if (img.style.animation) return;
  if (!confirm('제어명령을 실행하시겠습니까?')) return;

  img.style.animation = animation;
  const restoreAction = () => { img.style.animation = ''; };
  const okAction = () => {
    restoreAction();
    alert('"장치재부팅" 명령을 올바르게 실행하였습니다.');
  };
  requestDeviceReboot(
    okAction,
    restoreAction
  );
});

const requestValve = (key, okAction, restoreAction) => {
  const url = `/api/devices/SWF/${srn}/DO`;
  const method = 'POST';
  const body = {};
  body[key] = true;

  let name = '"제어"';
  if (key === 'booth_door_auto_ctrl') name = '"부스문열림 자동 제어';
  else if (key === 'booth_door_manual_ctrl') name = '"부스문열림 수동 제어';
  else if (key === 'booth_door_lock_ctrl') name = '"부스문열림 잠금 제어';
  else if (key === 'booth_door_unlock_ctrl') name = '"부스문열림 잠금 해제 ';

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
        // okAction && okAction();
        loadingState[data.data.request_time] = {
          name, okAction, restoreAction, timeoutId: setTimeout(() => {
            if (loadingState[data.data.request_time]) {
              restoreAction && restoreAction();
              alert(`수신이 지연되어 ${name}명령의 실행여부를 확인할 수 없습니다.`);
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
        if (data.code === 'ERR_SRV_AUTH_018') alert('작업을 수행할 수 있는 권한이 할당되지 않았습니다. 관리자에게 문의해 주십시오.');
        else if (data.code === 'ERR_CTR_DVCS_OUT_004') alert('작업을 수행할 수 있는 권한이 할당되지 않았습니다. 관리자에게 문의해 주십시오.');
        else alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
      }
    })
    .catch(err => {
      console.error(err);
      restoreAction && restoreAction();
      alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
    });
};

const requestValveSetting = (value, okAction, restoreAction) => {
  // openLoading('요청을 전송 중 입니다.', '닫기');
  const url = `/api/devices/SWF/${srn}/AO`;
  const method = 'POST';
  const body = {
    manual_openrate_set: value
  };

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
        // okAction && okAction();
        loadingState[data.data.request_time] = {
          name: '"개도운전설정값" ', okAction, restoreAction, timeoutId: setTimeout(() => {
            if (loadingState[data.data.request_time]) {
              restoreAction && restoreAction();
              alert(`수신이 지연되어 "개도운전설정값" 명령의 실행여부를 확인할 수 없습니다.`);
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
        if (data.code === 'ERR_SRV_AUTH_018') alert('작업을 수행할 수 있는 권한이 할당되지 않았습니다. 관리자에게 문의해 주십시오.');
        else if (data.code === 'ERR_CTR_DVCS_OUT_004') alert('작업을 수행할 수 있는 권한이 할당되지 않았습니다. 관리자에게 문의해 주십시오.');
        else alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
      }
    })
    .catch(err => {
      console.error(err);
      restoreAction && restoreAction();
      alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
    });
};

const requestDeviceReboot = (okAction, restoreAction) => {
  const url = `/api/devices/SWF/${srn}/rebooting`;
  const method = 'POST';

  authenticatedFetch(url, {
    method,
    headers: {
      'X-Csrf-Token': getCsrfToken('csrf_access_token'),
    }
  })
    .then(response => {
      return response.json();
    })
    .then(data => {
      if (data.data) {
        loadingState[data.data.request_time] = {
          name: '"장치재부팅" ', okAction, restoreAction, timeoutId: setTimeout(() => {
            if (loadingState[data.data.request_time]) {
              restoreAction && restoreAction();
              alert(`수신이 지연되어 "장치재부팅" 명령의 실행여부를 확인할 수 없습니다.`);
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
        if (data.code === 'ERR_SRV_AUTH_018') alert('권한이 없습니다.');
        else alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
      }
    })
    .catch(err => {
      console.error(err);
      alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
    });
};

// 구독된 장치에서 새로운 데이터 수신
socket.on("deviceData", (data) => {
  console.log('[SWF 상세페이지] deviceData 이벤트 수신:', {
    event: data.event,
    srn: data.srn,
    hasData: !!data.data,
    dt: data.dt,
    expectedEvents: [
      TargetDataType.SWF.AI,
      TargetDataType.SWF.AO,
      TargetDataType.SWF.DI,
      TargetDataType.SWF.DO,
      TargetDataType.SWF.INFO
    ]
  });

  if (data.event === TargetDataType.SWF.AI) {
    const dataKeys = data.data ? Object.keys(data.data) : [];
    console.log('[SWF 상세페이지] AI 데이터 수신:', {
      data: data.data,
      dt: data.dt,
      dataKeys: dataKeys,
      dataLength: dataKeys.length,
      hasData: !!data.data && dataKeys.length > 0,
      // 중요 필드 확인
      virus_inactivation_rate: data.data?.virus_inactivation_rate,
      food_poison_index: data.data?.food_poison_index,
      food_poison_level: data.data?.food_poison_level,
      total_saved_carbon_amount: data.data?.total_saved_carbon_amount,
      disinfection_ct: data.data?.disinfection_ct,
      // 전체 데이터 확인
      fullDataString: data.data ? JSON.stringify(data.data).substring(0, 500) : 'null'
    });

    const updateResult = updateAnalogData(data.data, data.dt);
    console.log('[SWF 상세페이지] AI 업데이트 결과:', {
      srn: data.srn,
      isUpdate: updateResult,
      dt: data.dt
    });

    isLoadedData.ai = true;
  }
  else if (data.event === TargetDataType.SWF.AO) {
    console.log('[SWF 상세페이지] AO 데이터 수신:', { data: data.data, dt: data.dt });
    updateAnalogOutputData(data.data, data.dt);
    isLoadedData.ao = true;
  }
  else if (data.event === TargetDataType.SWF.DI) {
    console.log('[SWF.DI] 이벤트 수신:', {
      event: data.event,
      hasData: !!data.data,
      dt: data.dt,
      i5_tu_cleaning_stts: data.data?.i5_tu_cleaning_stts,
      i5_cl_cleaning_stts: data.data?.i5_cl_cleaning_stts,
      allKeys: data.data ? Object.keys(data.data) : []
    });
    updateDigitalData(data.data, data.dt);
    isLoadedData.di = true;
  }
  else if (data.event === TargetDataType.SWF.DO) {
    console.log('[SWF 상세페이지] DO 데이터 수신:', { data: data.data, dt: data.dt });
    updateDigitalOutputData(data.data, data.dt);
    isLoadedData.do = true;
  }
  else if (data.event === TargetDataType.SWF.INFO) {
    console.log('[SWF 상세페이지] INFO 데이터 수신:', {
      data: data.data,
      dt: data.dt,
      hasData: !!data.data,
      dataKeys: data.data ? Object.keys(data.data) : [],
      operation_start_time: data.data?.operation_start_time,
      operation_end_time: data.data?.operation_end_time,
      fullData: data.data
    });
    updateInfoData(data.data, data.dt);
    isLoadedData.info = true;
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

      console.log('[SWF 상세페이지] Info/Request/result 처리:', {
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

        console.log('[SWF 상세페이지] 새로고침 후 데이터 재요청 조건 체크:', {
          event: data.event,
          hasResult: data.event.includes('/result'),
          requestType: requestType,
          requestTypeType: typeof requestType,
          isRequestType2: isRequestType2,
          shouldRequestData: shouldRequestData,
          dataData: data.data
        });

        if (shouldRequestData) {
          console.log('[SWF 상세페이지] 새로고침 성공, 디바이스 데이터 재요청 (3초 대기 후)');

          // 이전 타이머가 있으면 클리어
          if (refreshModeTimer) {
            clearTimeout(refreshModeTimer);
            console.log('[SWF 상세페이지] 이전 새로고침 모드 타이머 클리어');
          }

          // 새로고침 모드 활성화 (시간 조건 무시)
          isRefreshMode = true;
          console.log('[SWF 상세페이지] 새로고침 모드 활성화');

          // 디바이스가 최신 데이터를 OneM2M에 업로드하는 시간을 기다림 (3초)
          setTimeout(() => {
            console.log('[SWF 상세페이지] 디바이스 데이터 재요청 시작');
            // 디바이스 데이터 재요청
            socket.emit("requestData", {
              srn,
              tdType: [
                TargetDataType.SWF.DI,
                TargetDataType.SWF.AI,
                TargetDataType.SWF.AO,
                TargetDataType.SWF.DO,
                TargetDataType.SWF.INFO
              ]
            });
            console.log('[SWF 상세페이지] requestData 이벤트 전송 완료:', {
              srn,
              tdType: [
                TargetDataType.SWF.DI,
                TargetDataType.SWF.AI,
                TargetDataType.SWF.AO,
                TargetDataType.SWF.DO,
                TargetDataType.SWF.INFO
              ]
            });

            // 데이터 수신 대기 후 okAction 호출 (추가 2초 대기)
            setTimeout(() => {
              actions.okAction();
              console.log('[SWF 상세페이지] 새로고침 완료 - okAction 호출');
            }, 2000);
          }, 3000); // 3초 대기

          // 8초 후 새로고침 모드 비활성화 (3초 대기 + 5초 여유)
          refreshModeTimer = setTimeout(() => {
            isRefreshMode = false;
            refreshModeTimer = null;
            console.log('[SWF 상세페이지] 새로고침 모드 비활성화');
          }, 8000);
        } else {
          // 새로고침이 아닌 경우: 저장 요청 시 보낸 값으로 캐시 갱신 후 okAction 호출
          if (actions.aoBody && typeof actions.aoBody === 'object') {
            Object.assign(AO_CACHE, actions.aoBody);
            console.log('[SWF 상세페이지] AO 저장 결과 수신 - AO_CACHE 갱신:', actions.aoBody);
          }
          if (actions.doBody && typeof actions.doBody === 'object') {
            Object.assign(DO_CACHE, actions.doBody);
            console.log('[SWF 상세페이지] DO 저장 결과 수신 - DO_CACHE 갱신:', actions.doBody);
          }
          if (actions.infoBody && typeof actions.infoBody === 'object') {
            Object.assign(INFO_CACHE, actions.infoBody);
            console.log('[SWF 상세페이지] INFO 저장 결과 수신 - INFO_CACHE 갱신:', actions.infoBody);
          }
          actions.okAction();
        }
      } else {
        const actionName = actions.restoreAction();
        alert(actionName + ' 요청 처리 중 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.');
      }
    }
  }
  else {
    if (!data.localEvent) {
      // 예상하지 못한 데이터 형식에 대한 상세 로깅
      const eventType = typeof data.event;
      const eventValue = data.event;

      // data.event가 객체인 경우 문자열로 변환 시도
      if (eventType === 'object' && data.event !== null) {
        console.warn('Received device data with object event type:', {
          event: data.event,
          eventString: JSON.stringify(data.event),
          dataKeys: Object.keys(data),
          fullData: data
        });
      } else {
        console.warn('Received device data in an unexpected format:', {
          eventType: eventType,
          eventValue: eventValue,
          expectedEvents: [
            TargetDataType.SWF.AI,
            TargetDataType.SWF.AO,
            TargetDataType.SWF.DI,
            TargetDataType.SWF.DO,
            TargetDataType.SWF.INFO,
            TargetDataType.SWF.INFO_REQUEST
          ],
          dataKeys: Object.keys(data)
        });
      }
    }
  }
});




















// 설정 팝업 부분


const isInt = (n) => n % 1 === 0;

const findChangedValues = (originalObj, comparedObj) => {
  const changes = {};

  for (const key in originalObj) {
    if (key in comparedObj && originalObj[key] !== comparedObj[key]) {
      changes[key] = comparedObj[key];
    }
  }

  return changes;
};

/**
 * 
 * @param {"AO"|"DO"|"INFO"} type 
 * @param {{}} body 
 */
const outputRequest = (
  type,
  body,
  okAction = () => alert('저장하였습니다.'),
  restoreAction = () => '설정 저장'
) => {
  // openLoading('요청을 전송 중 입니다.', '닫기');
  const url = `/api/devices/SWF/${srn}/${type}`;
  const method = 'POST';

  return authenticatedFetch(url, {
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
        const stateEntry = {
          okAction,
          restoreAction,
          timeoutId: setTimeout(() => {
            if (loadingState[data.data.request_time]) {
              const name = restoreAction ? restoreAction() : '';
              alert(`수신이 지연되어 ${name}명령의 실행여부를 확인할 수 없습니다.`);
            }
          }, 10000),
        };
        // AO 저장 시 전송한 값을 나중에 결과 수신 시 AO_CACHE에 반영하기 위해 보관
        if (type === 'AO' && body && typeof body === 'object') {
          stateEntry.aoBody = { ...body };
        }
        if (type === 'DO' && body && typeof body === 'object') {
          stateEntry.doBody = { ...body };
        }
        if (type === 'INFO' && body && typeof body === 'object') {
          stateEntry.infoBody = { ...body };
        }
        loadingState[data.data.request_time] = stateEntry;
        // 저장 요청 수락 직후 캐시 낙관적 갱신 (결과 수신 전에도 화면에 반영되도록)
        if (type === 'AO' && body && typeof body === 'object') {
          Object.assign(AO_CACHE, body);
          console.log('[SWF 상세페이지] AO 저장 요청 수락 - AO_CACHE 낙관적 갱신');
        }
        if (type === 'DO' && body && typeof body === 'object') {
          Object.assign(DO_CACHE, body);
        }
        if (type === 'INFO' && body && typeof body === 'object') {
          Object.assign(INFO_CACHE, body);
        }
        socket.emit("subToDevice", {
          srn,
          tdType: TargetDataType.SWF.INFO_REQUEST,
          detail: `${data.data.request_time}/result`
        });
      } else {
        restoreAction && restoreAction();

        let errorMsg = data.msg || data.message || '일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.';

        // Joi validation error details
        if (data.msg && typeof data.msg === 'object') {
          console.error('[outputRequest] Validation Error:', data.msg);
          // Try to create a readable message from Joi error object
          if (data.msg.body) {
            errorMsg = "입력값이 올바르지 않습니다:\n" + data.msg.body.map(e => `${e.path.join('.')}: ${e.message}`).join('\n');
          } else {
            errorMsg = JSON.stringify(data.msg);
          }
        }

        if (data.code === 'ERR_SRV_AUTH_018') alert('권한이 없습니다.');
        else alert(errorMsg);
      }
    })
    .catch(err => {
      restoreAction && restoreAction();
      console.error(err);
      alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
    });
};

const parsePopupDataForOperSetting = (popup) => {
  const tab = popup.querySelector('.tab_con.con01');
  const DO = {};
  const AO = {};
  const INFO = {};

  const item1 = tab.querySelector('.item.item01');
  item1.querySelectorAll('li[key]')
    .forEach(e => {
      const key = e.getAttribute('key');
      AO[key] = e.classList.contains('on') ? 1 : 0;
    });

  const item2 = tab.querySelector('.item.item02');
  item2.querySelectorAll('input[key][type="number"]').forEach(e => {
    AO[e.getAttribute('key')] = Number(e.value);
  });

  // const item3 = tab.querySelector('.item.item03');
  // AO.time_driving_hh_set = Number(item3.querySelector('input[key="time_driving_hh_set"]').value);
  // AO.time_driving_mm_set = Number(item3.querySelector('input[key="time_driving_mm_set"]').value);
  // AO.time_driving_duration_set = Number(item3.querySelector('input[key="time_driving_duration_set"]').value);
  // DO.time_drving_enable_ctrl = item3.querySelector('input[key="time_driving_sel_stts"]').checked;

  return {
    DO,
    AO,
    INFO
  };
};

const adjustPopupOperationEvent = (popup) => {
  console.log('[adjustPopupOperationEvent] 시작', { AO_CACHE });

  const tab = popup.querySelector('.tab_con.con01');
  if (!tab) {
    console.error('[adjustPopupOperationEvent] tab.con01을 찾을 수 없습니다');
    return;
  }

  const item1 = tab.querySelector('.item.item01');
  if (item1) {
    item1.querySelectorAll('li[key]').forEach(element => {
      const key = element.getAttribute('key');
      // Initialize state from existing data if available
      if (AO_CACHE && AO_CACHE[key] === 1) {
        element.classList.add('on');
        console.log(`[adjustPopupOperationEvent] ${key} ON 상태로 초기화`);
      }

      const button = element.querySelector('button[type="button"]');
      button.addEventListener('click', (event) => {
        element.classList.toggle('on');
      });
    });
  }

  const item2 = tab.querySelector('.item.item02');
  if (item2) {
    const inputs = item2.querySelectorAll('input[key]');
    console.log(`[adjustPopupOperationEvent] item02에서 ${inputs.length}개의 input 발견`);

    inputs.forEach(e => {
      const key = e.getAttribute('key');
      if (AO_CACHE && AO_CACHE[key] !== undefined) {
        e.value = AO_CACHE[key];
        console.log(`[adjustPopupOperationEvent] ${key} = ${AO_CACHE[key]} 설정됨`);
      } else {
        console.warn(`[adjustPopupOperationEvent] ${key}의 값이 AO_CACHE에 없음`);
      }
    });
  } else {
    console.error('[adjustPopupOperationEvent] item.item02를 찾을 수 없습니다');
  }


  popup.orgOpData = parsePopupDataForOperSetting(popup);

  const saveBtn = tab.querySelector('.save_btn button[type=submit]');
  saveBtn && saveBtn.addEventListener('click', async (e) => {
    const newData = parsePopupDataForOperSetting(popup);

    const aoBody = findChangedValues(popup.orgOpData.AO, newData.AO);
    const doBody = findChangedValues(popup.orgOpData.DO, newData.DO);
    const infoBody = findChangedValues(popup.orgOpData.INFO, newData.INFO);
    const isAOChanged = Object.keys(aoBody).length ? true : false;
    const isDOChanged = Object.keys(doBody).length ? true : false;
    const isINFOChanged = Object.keys(infoBody).length ? true : false;
    if (!(isAOChanged || isDOChanged || isINFOChanged)) return alert('변경한 정보가 없습니다.');
    if ((isAOChanged || isDOChanged || isINFOChanged) && !confirm('변경한 정보를 저장하시겠습니까?'))
      return;

    tab.classList.add('disabled');
    let state = {
      isAOSuccess: isAOChanged ? false : true,
      isDOSuccess: isDOChanged ? false : true,
      isINFOSuccess: isINFOChanged ? false : true,
    };

    const okAction = () => {
      if (state.isAOSuccess && state.isDOSuccess && state.isINFOSuccess) {
        tab.classList.remove('disabled');
        alert('세정설정 정보가 저장되었습니다.');
      }
    };
    const restoreAction = () => {
      tab.classList.remove('disabled');
      return '운전설정 정보 저장';
    };
    if (isAOChanged) {
      // 중요: 전체 데이터를 보내야 OneM2M에 마스킹(****) 없이 저장됨
      const fullAoBody = { ...AO_CACHE, ...aoBody };
      console.log('[세정설정 저장] 전체 데이터 전송:', fullAoBody);

      await outputRequest(
        "AO",
        fullAoBody,
        () => {
          state.isAOSuccess = true;
          okAction();
        },
        restoreAction
      );
    }
    if (isDOChanged) {
      await outputRequest(
        "DO",
        doBody,
        () => {
          state.isDOSuccess = true;
          okAction();
        },
        restoreAction
      );
    }
    if (isINFOChanged) {
      await outputRequest(
        "INFO",
        infoBody,
        () => {
          state.isINFOSuccess = true;
          okAction();
        },
        restoreAction
      );
    }
  });
};

const parsePopupDataForPhaseSetting = (popup) => {
  const tab = popup.querySelector('.tab_con.con02');
  const AO = {};
  const DO = {};
  const INFO = {};
  tab.querySelectorAll('input[key]').forEach(e => {
    AO[e.getAttribute('key')] = Number(e.value);
  });

  return { AO, DO, INFO };
};

const adjustPopupPhaseEvent = (popup) => {
  const tab = popup.querySelector('.tab_con.con02');
  // Initialize values from cache
  tab.querySelectorAll('input[key]').forEach(e => {
    const key = e.getAttribute('key');
    if (AO_CACHE && AO_CACHE[key] !== undefined) {
      e.value = AO_CACHE[key];
    }
  });

  popup.orgPhData = parsePopupDataForPhaseSetting(popup);

  const saveBtn = tab.querySelector('.save_btn button[type=submit]');
  saveBtn && saveBtn.addEventListener('click', async (e) => {
    const newData = parsePopupDataForPhaseSetting(popup);

    const aoBody = findChangedValues(popup.orgPhData.AO, newData.AO);
    const doBody = findChangedValues(popup.orgPhData.DO, newData.DO);
    const infoBody = findChangedValues(popup.orgPhData.INFO, newData.INFO);
    const isAOChanged = Object.keys(aoBody).length ? true : false;
    const isDOChanged = Object.keys(doBody).length ? true : false;
    const isINFOChanged = Object.keys(infoBody).length ? true : false;
    if (!(isAOChanged || isDOChanged || isINFOChanged)) return alert('변경한 정보가 없습니다.');
    if ((isAOChanged || isDOChanged || isINFOChanged) && !confirm('변경한 정보를 저장하시겠습니까?'))
      return;

    tab.classList.add('disabled');
    let state = {
      isAOSuccess: isAOChanged ? false : true,
      isDOSuccess: isDOChanged ? false : true,
      isINFOSuccess: isINFOChanged ? false : true,
    };

    const okAction = () => {
      if (state.isAOSuccess && state.isDOSuccess && state.isINFOSuccess) {
        tab.classList.remove('disabled');
        alert('단계설정 정보가 저장되었습니다.');
      }
    };
    const restoreAction = () => {
      tab.classList.remove('disabled');
      return '운전설정 정보 저장';
    };
    if (isAOChanged) {
      await outputRequest(
        "AO",
        aoBody,
        () => {
          state.isAOSuccess = true;
          okAction();
        },
        restoreAction
      );
    }
    if (isDOChanged) {
      await outputRequest(
        "DO",
        doBody,
        () => {
          state.isDOSuccess = true;
          okAction();
        },
        restoreAction
      );
    }
    if (isINFOChanged) {
      await outputRequest(
        "INFO",
        infoBody,
        () => {
          state.isINFOSuccess = true;
          okAction();
        },
        restoreAction
      );
    }
  });
};


const DEFAULT_OPERATION_WAIT_TIME = 600;
const DEFAULT_DATA_TRANSFER_TIME = 7200;

const parsePopupDataForForceSetting = (popup) => {
  const tab = popup.querySelector('.tab_con.con03');
  const AO = {};
  const DO = {};
  const INFO = {}

  const operation_start_time_hh = tab.querySelector('input[key="operation_start_time_hh"]').value
  const operation_start_time_mm = tab.querySelector('input[key="operation_start_time_mm"]').value
  const operation_end_time_hh = tab.querySelector('input[key="operation_end_time_hh"]').value
  const operation_end_time_mm = tab.querySelector('input[key="operation_end_time_mm"]').value
  const operation_start_time = operation_start_time_hh.padStart(2, '0') + operation_start_time_mm.padStart(2, '0')
  const operation_end_time = operation_end_time_hh.padStart(2, '0') + operation_end_time_mm.padStart(2, '0')
  INFO['operation_start_time'] = operation_start_time
  INFO['operation_end_time'] = operation_end_time

  const operation_wait_time = tab.querySelector('input[key="operation_wait_time"]').value;
  const data_transfer_time = tab.querySelector('input[key="data_transfer_time"]').value;

  // 사양서의 Int 타입 준수를 위해 숫자로 변환. 빈값 또는 0이면 기본값 사용
  const owNum = parseInt(operation_wait_time, 10);
  const dtNum = parseInt(data_transfer_time, 10);
  INFO['operation_wait_time'] = (operation_wait_time === '' || isNaN(owNum) || owNum === 0) ? DEFAULT_OPERATION_WAIT_TIME : owNum;
  INFO['data_transfer_time'] = (data_transfer_time === '' || isNaN(dtNum) || dtNum === 0) ? DEFAULT_DATA_TRANSFER_TIME : dtNum;

  // DO.em_closing_enable_ctrl = tab.querySelector('input[key="em_closure_sel_stts"]').checked;

  return { AO, DO, INFO };
};

const adjustPopupForceeEvent = (popup) => {
  const tab = popup.querySelector('.tab_con.con03');
  // Initialize values from cache
  if (window.DEVICE_DATA && window.DEVICE_DATA.extra_json) {
    let extraJson = window.DEVICE_DATA.extra_json;
    if (typeof extraJson === 'string') {
      try {
        extraJson = JSON.parse(extraJson);
      } catch (e) {
        console.error('Failed to parse device extra_json', e);
      }
    }
    // 병합: 기존 캐시가 있으면 유지하고, 없으면 DB 데이터 사용
    INFO_CACHE.operation_start_time = INFO_CACHE.operation_start_time || extraJson.operation_start_time;
    INFO_CACHE.operation_end_time = INFO_CACHE.operation_end_time || extraJson.operation_end_time;
    INFO_CACHE.operation_wait_time = (INFO_CACHE.operation_wait_time !== undefined) ? INFO_CACHE.operation_wait_time : extraJson.operation_wait_time;
    INFO_CACHE.data_transfer_time = (INFO_CACHE.data_transfer_time !== undefined) ? INFO_CACHE.data_transfer_time : extraJson.data_transfer_time;
  }

  if (INFO_CACHE) {
    if (INFO_CACHE.operation_start_time) {
      tab.querySelector('input[key="operation_start_time_hh"]').value = INFO_CACHE.operation_start_time.slice(0, 2);
      tab.querySelector('input[key="operation_start_time_mm"]').value = INFO_CACHE.operation_start_time.slice(2, 4);
    }
    if (INFO_CACHE.operation_end_time) {
      tab.querySelector('input[key="operation_end_time_hh"]').value = INFO_CACHE.operation_end_time.slice(0, 2);
      tab.querySelector('input[key="operation_end_time_mm"]').value = INFO_CACHE.operation_end_time.slice(2, 4);
    }
    const operation_wait_time_input = tab.querySelector('input[key="operation_wait_time"]');
    if (operation_wait_time_input) {
      const value = INFO_CACHE.operation_wait_time;
      const isEmpty = value === undefined || value === null || value === '' || Number(value) === 0;
      operation_wait_time_input.value = isEmpty ? DEFAULT_OPERATION_WAIT_TIME : value;
    }

    const data_transfer_time_input = tab.querySelector('input[key="data_transfer_time"]');
    if (data_transfer_time_input) {
      const value = INFO_CACHE.data_transfer_time;
      const isEmpty = value === undefined || value === null || value === '' || Number(value) === 0;
      data_transfer_time_input.value = isEmpty ? DEFAULT_DATA_TRANSFER_TIME : value;
    }
  }

  popup.orgFoData = parsePopupDataForForceSetting(popup);

  const saveBtn = tab.querySelector('.save_btn button[type=submit]');
  saveBtn && saveBtn.addEventListener('click', async (e) => {
    const newData = parsePopupDataForForceSetting(popup);

    // 유효성 검사
    const timeRegex = /^([01]\d|2[0-3])[0-5]\d$/;
    if (!timeRegex.test(newData.INFO.operation_start_time)) {
      return alert('시작 시간이 잘못되었습니다.\n00시 00분 ~ 23시 59분 사이로 입력해주세요.');
    }
    if (!timeRegex.test(newData.INFO.operation_end_time)) {
      return alert('종료 시간이 잘못되었습니다.\n00시 00분 ~ 23시 59분 사이로 입력해주세요.');
    }

    if (newData.INFO.operation_wait_time !== '' && (isNaN(newData.INFO.operation_wait_time) || Number(newData.INFO.operation_wait_time) < 0)) {
      return alert('운영 대기시간은 0 이상의 숫자로 입력해주세요.');
    }
    if (newData.INFO.data_transfer_time !== '' && (isNaN(newData.INFO.data_transfer_time) || Number(newData.INFO.data_transfer_time) < 0)) {
      return alert('데이터 전송주기는 0 이상의 숫자로 입력해주세요.');
    }

    const aoBody = findChangedValues(popup.orgFoData.AO, newData.AO);
    const doBody = findChangedValues(popup.orgFoData.DO, newData.DO);
    const infoBody = findChangedValues(popup.orgFoData.INFO, newData.INFO);



    const isAOChanged = Object.keys(aoBody).length ? true : false;
    const isDOChanged = Object.keys(doBody).length ? true : false;
    const isINFOChanged = Object.keys(infoBody).length ? true : false;
    if (!(isAOChanged || isDOChanged || isINFOChanged)) return alert('변경한 정보가 없습니다.');
    if ((isAOChanged || isDOChanged || isINFOChanged) && !confirm('변경한 정보를 저장하시겠습니까?'))
      return;

    tab.classList.add('disabled');
    let state = {
      isAOSuccess: isAOChanged ? false : true,
      isDOSuccess: isDOChanged ? false : true,
      isINFOSuccess: isINFOChanged ? false : true,
    };

    const okAction = () => {
      if (state.isAOSuccess && state.isDOSuccess && state.isINFOSuccess) {
        tab.classList.remove('disabled');
        alert('운전설정 정보가 저장되었습니다.');
      }
    };
    const restoreAction = () => {
      tab.classList.remove('disabled');
      return '운전설정 정보 저장';
    };
    if (isAOChanged) {
      await outputRequest(
        "AO",
        aoBody,
        () => {
          state.isAOSuccess = true;
          okAction();
        },
        restoreAction
      );
    }
    if (isDOChanged) {
      await outputRequest(
        "DO",
        doBody,
        () => {
          state.isDOSuccess = true;
          okAction();
        },
        restoreAction
      );
    }
    if (isINFOChanged) {
      // INFO는 일부 필드만 보내면 서버 검증에서 실패하는 케이스가 있어 전체 값을 전송한다.
      const fullInfoBody = { ...newData.INFO };
      await outputRequest(
        "INFO",
        fullInfoBody,
        () => {
          state.isINFOSuccess = true;
          okAction();
        },
        restoreAction
      );
    }
  });
};

const parsePopupDataForAlarmSetting = (popup) => {
  const tab = popup.querySelector('.tab_con.con04');
  const alarm_item_ele = tab.querySelector(`select[name=alarm-item]`);
  const alarm_enable_ele = tab.querySelector(`input[key=alarm-enable]`);
  const alarm_type_ele = tab.querySelector(`select[name=alarm-type]`);
  const alarm_level_ele = tab.querySelector(`select[name=alarm-level]`);
  const alarm_occ_string_ele = tab.querySelector(`input[key=alarm-occ-string]`);
  const alarm_delay_ele = tab.querySelector(`input[key=alarm-delay]`);
  const alarm_free_string_ele = tab.querySelector(`input[key=alarm-free-string]`);
  const hihi_value_ele = tab.querySelector(`input[key=hihi-value]`);
  const high_value_ele = tab.querySelector(`input[key=high-value]`);
  const low_value_ele = tab.querySelector(`input[key=low-value]`);
  const lolo_value_ele = tab.querySelector(`input[key=lolo-value]`);

  const data = {};
  let err = null;
  data.alarm_item = alarm_item_ele.value;
  data.alarm_enable = alarm_enable_ele.checked ? true : false;
  data.alarm_type = alarm_type_ele.value;
  data.alarm_level = alarm_level_ele.value;
  data.alarm_occ_string = alarm_occ_string_ele.value;
  data.alarm_delay = alarm_delay_ele.value;
  data.alarm_free_string = alarm_free_string_ele.value;
  data.hihi_value = hihi_value_ele.disabled ? undefined : hihi_value_ele.value;
  data.high_value = high_value_ele.disabled ? undefined : high_value_ele.value;
  data.low_value = low_value_ele.disabled ? undefined : low_value_ele.value;
  data.lolo_value = lolo_value_ele.disabled ? undefined : lolo_value_ele.value;

  // TODO : DB에서 필터하는 것 고려
  if (alarm_level_ele.disabled || !data.alarm_item.includes('_')) data.alarm_level = 9;

  if (data.alarm_item === '$none') return { data, err: '경보 항목을 선택해 주세요.' };
  if (!data.alarm_occ_string) return { data, err: '경보 문자열을 입력해 주세요.' };
  if (!data.alarm_free_string) return { data, err: '해제 문자열을 입력해 주세요.' };
  if (!isInt(data.alarm_delay)) return { data, err: '경보 지연(초)은 정수이여야 합니다.' };
  if (data.alarm_delay > 65535) return { data, err: '경보 지연(초)은 65535보다 작거나 같아야 합니다.' };
  if (data.alarm_delay < 0) return { data, err: '경보 지연(초)은 0보다 크거나 같아야 합니다.' };
  if (data.alarm_type === '$none') return { data, err: '경보 종류를 선택해 주세요.' };

  if (
    [
      'i5_ph_val', 'i5_cl_val', 'i5_tu_val', 'i5_ec_val', 'i5_water_temp_val',
      'flowmeter_inst_val', 'flowmeter_accum_val', 'evalve_openrate_val',
      'pipe_pressure_val', 'ctrlbox_temp_val', 'driving_emission_val',
      'driking_water_quality_result', 'virus_inactivation_rate', 'food_poison_level',
      'disinfection_ct', 'food_poison_index', 'daily_saved_carbon_amount',
      'daily_cold_water_amount', 'daily_hot_water_amount', 'daily_user_count'
    ].includes(data.alarm_item)
  ) {
    let min = null;
    let max = null;
    let typeChecker = null;

    if (data.alarm_item === 'i5_ph_val') {
      min = 0; max = 14;
    }
    if (data.alarm_item === 'i5_cl_val') {
      min = 0; max = 10;
    }
    if (data.alarm_item === 'i5_tu_val') {
      min = 0; max = 200;
    }
    if (data.alarm_item === 'i5_ec_val') {
      min = 0; max = 655;
    }
    if (data.alarm_item === 'i5_water_temp_val') {
      min = 0; max = 100;
    }
    if (data.alarm_item === 'flowmeter_inst_val') {
      min = 0; max = 4294967295;
    }
    if (data.alarm_item === 'flowmeter_accum_val') {
      min = 0; max = 4294967295; typeChecker = isInt;
    }
    if (data.alarm_item === 'evalve_openrate_val') {
      min = 0; max = 100;
    }
    if (data.alarm_item === 'pipe_pressure_val') {
      min = 0; max = 10;
    }
    if (data.alarm_item === 'ctrlbox_temp_val') {
      min = -30; max = 80;
    }
    if (data.alarm_item === 'driving_emission_val') {
      min = 0; max = 4294967295;
    }
    if (data.alarm_item === 'driking_water_quality_result') {
      min = 1; max = 3;
    }
    if (data.alarm_item === 'virus_inactivation_rate') {
      min = 0; max = 25.5;
    }
    if (data.alarm_item === 'food_poison_level') {
      min = 0; max = 3;
    }
    if (data.alarm_item === 'disinfection_ct') {
      min = 0; max = 655.35;
    }
    if (data.alarm_item === 'food_poison_index') {
      min = 0; max = 100;
    }
    if (data.alarm_item === 'daily_saved_carbon_amount') {
      min = 0; max = 6553.5;
    }
    if (data.alarm_item === 'daily_cold_water_amount') {
      min = 0; max = 6553.5;
    }
    if (data.alarm_item === 'daily_hot_water_amount') {
      min = 0; max = 6553.5;
    }
    if (data.alarm_item === 'daily_user_count') {
      min = 0; max = 65535; typeChecker = isInt;
    }


    const validator = (v) => {
      const alarm_item_name = alarm_item_ele.options[alarm_item_ele.selectedIndex].text;
      if (min !== null && v < min)
        return `${alarm_item_name}의 값은 ${min}보다 크거나 같아야 합니다.`;
      if (max !== null && v > max)
        return `${alarm_item_name}의 값은 ${max}보다 작거나 같아야 합니다.`;
      if (typeChecker !== null && !typeChecker(v))
        return `${alarm_item_name}은 정수형이여야 합니다.`;
      return null;
    };

    if (data.hihi_value !== undefined && err === null) err = validator(data.hihi_value);
    if (data.high_value !== undefined && err === null) err = validator(data.high_value);
    if (data.low_value !== undefined && err === null) err = validator(data.low_value);
    if (data.lolo_value !== undefined && err === null) err = validator(data.lolo_value);
  }

  return { data, err };
};

const createAlarmSetting = (popup, alarmListButtonClick) => {
  const { data, err } = parsePopupDataForAlarmSetting(popup);
  if (err) {
    alert(err);
    return;
  }
  const url = `/api/devices/SWF/${srn}/Alarm/Setting`;
  const method = 'POST';

  // openLoading('저장 요청을 보내고 있는 중 입니다.', '닫기');
  authenticatedFetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'X-Csrf-Token': getCsrfToken('csrf_access_token'),
    },
    body: JSON.stringify(data),
  })
    .then(response => {
      // closeLoading();
      return response.json();
    })
    .then(res => {
      if (res.data) {
        const rn = data.alarm_item + ':' + data.alarm_type;
        const newData = {
          rn,
          lt: res.data.lt,
          alarm_item: data.alarm_item,
          alarm_enable: data.alarm_enable,
          alarm_level: data.alarm_level,
          alarm_occ_string: data.alarm_occ_string,
          alarm_type: data.alarm_type,
          alarm_delay: data.alarm_delay,
          alarm_free_string: data.alarm_free_string,
          hihi_value: data.hihi_value ?? 0,
          high_value: data.high_value ?? 0,
          low_value: data.low_value ?? 0,
          lolo_value: data.lolo_value ?? 0,
        };
        const buttonHTML = `
          <button 
            class="alarm_box" 
            type="button" 
            aria-label="등록된 경보 수정"
            rn="${newData.rn}" 
            lt="${newData.lt}" 
            alarm_item="${newData.alarm_item}" 
            alarm_enable="${newData.alarm_enable}" 
            alarm_level="${newData.alarm_level}" 
            alarm_occ_string="${newData.alarm_occ_string}" 
            alarm_type="${newData.alarm_type}" 
            alarm_delay="${newData.alarm_delay}" 
            alarm_free_string="${newData.alarm_free_string}" 
            hihi_value="${newData.hihi_value}" 
            high_value="${newData.high_value}" 
            low_value="${newData.low_value}" 
            lolo_value="${newData.lolo_value}"
          >
            <div class="floor title">
              <div key="NO" class="num">0</div>
              <div key="alarm-item" class="tit">
                ${popup?.querySelector(`select[name="alarm-item"] option[value="${newData.alarm_item}"]`).textContent ?? ''
          }
              </div>
            </div>
            <div class="floor info row">
              <dl>
                <dt>경보여부</dt>
                <dd key="alarm-enable">${newData.alarm_enable ? "Y" : "N"}</dd>
              </dl>
              <dl>
                <dt>경보종류</dt>
                <dd key="alarm-type">
                  ${popup.querySelector(`select[name="alarm-type"] option[value="${newData.alarm_type}"]`).textContent
          }
                </dd>
              </dl>
              <dl>
                <dt>경보레벨</dt>
                <dd key="alarm-level">${newData.alarm_level}</dd>
              </dl>
              <dl>
                <dt>경보지연</dt>
                <dd key="alarm-delay">${newData.alarm_delay}</dd>
              </dl>
            </div>
            <div class="floor info">
              <dl>
                <dt>경보 문자열</dt>
                <dd key="alarm-occ-string">${newData.alarm_occ_string}</dd>
              </dl>
            </div>
          </button>`;
        ;

        for (const ele of [SETTING_LAYER_POPOUP_TEMPLATE, popup]) {
          const leftArea = ele.querySelector('.tab_con.con04 .left .wrap_con');
          leftArea.querySelector('.no_data_layout.no_padding')?.remove();
          leftArea.insertAdjacentHTML('beforeend', buttonHTML);

          const items = ele.querySelectorAll('.tab_con.con04 .left button.alarm_box[rn]');
          for (const [index, item] of items.entries()) {
            item.querySelector('div[key="NO"]').textContent = String(index + 1).padStart(2, '0');
          }
        }

        const alarm = popup.querySelector(`.tab_con.con04 .left .wrap_con button.alarm_box[rn="${rn}"]`);
        alarm.addEventListener('click', (e) => alarmListButtonClick(alarm, newData));
        alert('등록되었습니다.');
      }
      else {
        if (res.code === 'ERR_CTR_DVCS_ALRM_006') alert('알수없는 경보 항목.');
        else if (res.code === 'ERR_CTR_DVCS_ALRM_007') alert('알수없는 경보 종류.');
        else if (res.code === 'ERR_CTR_DVCS_ALRM_008') alert('알수없는 경보 레벨');
        else if (res.code === 'ERR_CTR_DVCS_ALRM_011') alert('선택한 경보 종류는 해당 경보 항목과 연관되지 않습니다.');
        else if (res.code === 'ERR_CTR_DVCS_ALRM_012') alert('선택한 경보 종류는 무조건 경보 레밸이 9이어야 합니다.');
        else if (res.code === 'ERR_CTR_DVCS_ALRM_014') alert('이미 등록된 경보 설정입니다.');
        else if (res.code === 'ERR_SRV_AUTH_018') alert('권한이 없습니다.');
        else if (res.msg && res.msg.body) alert('경보 항목, 경보 종류, 경보 문자열 및 해제문자열은 필수 값이고 HiHi, High, Low, LoLo는 경보항목의 데이터 범위를 넘으면 안됩니다.');
        else
          alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
      }
    })
    .catch(err => {
      console.error(err);
      alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
    });
};

const updateAlarmSetting = (popup, alarm, staleData) => {
  const { data, err } = parsePopupDataForAlarmSetting(popup);
  if (err) {
    alert(err);
    return;
  }

  const alarmInfoForm = popup.querySelector('.alarm_form_wrap');
  const rn = alarmInfoForm.getAttribute('rn');
  const url = `/api/devices/SWF/${srn}/Alarm/Setting/${rn}`;
  const method = 'PUT';

  // openLoading('저장 요청을 보내고 있는 중 입니다.', '닫기');
  authenticatedFetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'X-Csrf-Token': getCsrfToken('csrf_access_token'),
    },
    body: JSON.stringify(data),
  })
    .then(response => {
      // closeLoading();
      return response.json();
    })
    .then(res => {
      if (res.data) {
        const templateAlarm = SETTING_LAYER_POPOUP_TEMPLATE.querySelector(
          `.tab_con.con04 .left button.alarm_box[rn="${alarm.getAttribute('rn')}"]`
        );
        const newRn = `${data.alarm_item}:${data.alarm_type}`;
        staleData.rn = newRn;
        staleData.lt = res.data.lt;
        staleData.alarm_item = data.alarm_item;
        staleData.alarm_enable = data.alarm_enable;
        staleData.alarm_level = data.alarm_level;
        staleData.alarm_occ_string = data.alarm_occ_string;
        staleData.alarm_type = data.alarm_type;
        staleData.alarm_delay = data.alarm_delay;
        staleData.alarm_free_string = data.alarm_free_string;
        staleData.hihi_value = data.hihi_value ?? 0;
        staleData.high_value = data.high_value ?? 0;
        staleData.low_value = data.low_value ?? 0;
        staleData.lolo_value = data.lolo_value ?? 0;

        for (const ele of [templateAlarm, alarm]) {
          ele.setAttribute('rn', staleData.rn);
          ele.setAttribute('lt', staleData.lt);
          ele.setAttribute('alarm_item', staleData.alarm_item);
          ele.setAttribute('alarm_enable', staleData.alarm_enable);
          ele.setAttribute('alarm_level', staleData.alarm_level);
          ele.setAttribute('alarm_occ_string', staleData.alarm_occ_string);
          ele.setAttribute('alarm_type', staleData.alarm_type);
          ele.setAttribute('alarm_delay', staleData.alarm_delay);
          ele.setAttribute('alarm_free_string', staleData.alarm_free_string);
          ele.setAttribute('hihi_value', staleData.hihi_value);
          ele.setAttribute('high_value', staleData.high_value);
          ele.setAttribute('low_value', staleData.low_value);
          ele.setAttribute('lolo_value', staleData.lolo_value);

          ele.querySelector('div[key="alarm-item"]').textContent =
            popup.querySelector(`select[name="alarm-item"] option[value="${data.alarm_item}"]`).textContent;
          ele.querySelector('dd[key="alarm-enable"]').textContent =
            data.alarm_enable ? "Y" : "N";
          ele.querySelector('dd[key="alarm-type"]').textContent =
            popup.querySelector(`select[name="alarm-type"] option[value="${data.alarm_type}"]`).textContent;
          ele.querySelector('dd[key="alarm-level"]').textContent = data.alarm_level;
          ele.querySelector('dd[key="alarm-delay"]').textContent = data.alarm_delay;
          ele.querySelector('dd[key="alarm-occ-string"]').textContent = data.alarm_occ_string;
        }

        alert('경보 설정이 수정되었습니다.');
      }
      else {
        if (res.code === 'ERR_CTR_DVCS_ALRM_006') alert('알수없는 경보 항목.');
        else if (res.code === 'ERR_CTR_DVCS_ALRM_007') alert('알수없는 경보 종류.');
        else if (res.code === 'ERR_CTR_DVCS_ALRM_008') alert('알수없는 경보 레벨');
        else if (res.code === 'ERR_CTR_DVCS_ALRM_011') alert('선택한 경보 종류는 해당 경보 항목과 연관되지 않습니다.');
        else if (res.code === 'ERR_CTR_DVCS_ALRM_012') alert('선택한 경보 종류는 무조건 경보 레밸이 9이어야 합니다.');
        else if (res.code === 'ERR_CTR_DVCS_ALRM_014') alert('이미 등록된 경보 설정입니다.');
        else if (res.code === 'ERR_CTR_DVCS_ALRM_015') alert('변경된 경보항목이 없습니다. 경보항목을 수정 후 다시 시도해 주세요.');
        else if (res.code === 'ERR_SRV_AUTH_018') alert('권한이 없습니다.');
        else if (res.msg && res.msg.body) alert('경보 항목, 경보 종류, 경보 문자열 및 해제문자열은 필수 값이고 HiHi, High, Low, LoLo는 경보항목의 데이터 범위를 넘으면 안됩니다.');
        else
          alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
      }
    })
    .catch(err => {
      console.error(err);
      alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
    });
};

const deleteAlarmSetting = (popup, alarm) => {
  const alarmInfoForm = popup.querySelector('.alarm_form_wrap');
  const rn = alarmInfoForm.getAttribute('rn');
  const url = `/api/devices/SWF/${srn}/Alarm/Setting/${rn}`;
  const method = 'DELETE';

  // openLoading('삭제 요청을 보내고 있는 중 입니다.', '닫기');
  authenticatedFetch(url, {
    method,
    headers: {
      'X-Csrf-Token': getCsrfToken('csrf_access_token'),
    },
  })
    .then(response => {
      // closeLoading();
      return response.json();
    })
    .then(data => {
      if (data.data) {
        const templateAlarm = SETTING_LAYER_POPOUP_TEMPLATE.querySelector(
          `.tab_con.con04 .left button.alarm_box[rn="${alarm.getAttribute('rn')}"]`
        );
        for (const ele of [templateAlarm, alarm]) {
          ele.remove();
        }
        for (const ele of [SETTING_LAYER_POPOUP_TEMPLATE, popup]) {
          const items = ele.querySelectorAll('.tab_con.con04 .left button.alarm_box[rn]');
          for (const [index, item] of items.entries()) {
            item.querySelector('div[key="NO"]').textContent = String(index + 1).padStart(2, '0');
          }
        }
      }
      else {
        if (data.code === 'ERR_SRV_AUTH_018') alert('권한이 없습니다.');
        else alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
      }
    })
    .catch(err => {
      console.error(err);
      alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
    });
};

const handleForbiddenEvent = (e) => {
  const forbiddenParent = e.target.closest('div.forbidden');

  if (forbiddenParent) {
    // 이벤트 취소
    e.preventDefault();
    e.stopPropagation();
    if (['INPUT', 'TEXTAREA', 'SELECT', 'BUTTON'].includes(e.target.tagName)) {
      e.target.blur();

      if (!e.target.hasAttribute('aria-disabled')) {
        e.target.setAttribute('aria-disabled', 'true');
        e.target.dataset.originalTabindex = e.target.getAttribute('tabindex') || '';
        e.target.setAttribute('tabindex', '-1');
        e.target.disabled = true;
        e.target.readOnly = true;
        e.target.style.cursor = 'not-allowed';
        e.target.setAttribute('title', '권한이 없습니다.');
      }
    }
  }
};

const ALARM_SETTING_AUTO_STD_BTN = `
  <button key="auto-std" type="number" class="in_b">
    <img src="/images/desktop/icon_refresh_white.svg" alt="자동운전 기준값으로 설정" />
  </button>
`;
const ALARM_SETTING_EDIT_BTN = `<button key="edit-btn" type="button" class="btn blue">수정</button>`;
const ALARM_SETTING_DELT_BTN = `<button key="delete-btn" type="button" class="btn black">삭제</button>`;
const ALARM_SETTING_REGI_BTN = `<button key="regist-btn" type="button" class="btn blue">등록</button>`;
const ALARM_SETTINGS_INPUT_AO_OBJECT = {
  i5_ph_val: {
    "hihi-value": () => AO_CACHE.ph_cleaning_high,
    "high-value": () => AO_CACHE.ph_cleaning_high,
    "low-value": () => AO_CACHE.ph_cleaning_low,
    "lolo-value": () => AO_CACHE.ph_cleaning_low,
  },
  i5_cl_val: {
    "hihi-value": () => AO_CACHE.cl_cleaning_high,
    "high-value": () => AO_CACHE.cl_cleaning_high,
    "low-value": () => AO_CACHE.cl_cleaning_high,
    "lolo-value": () => AO_CACHE.cl_cleaning_high,
  },
  i5_tu_val: {
    "hihi-value": () => AO_CACHE.tu_cleaning_high,
    "high-value": () => AO_CACHE.tu_cleaning_high,
    "low-value": () => AO_CACHE.tu_cleaning_high,
    "lolo-value": () => AO_CACHE.tu_cleaning_high,
  },
  i5_ec_val: {
    "hihi-value": () => AO_CACHE.ec_cleaning_high,
    "high-value": () => AO_CACHE.ec_cleaning_high,
    "low-value": () => AO_CACHE.ec_cleaning_low,
    "lolo-value": () => AO_CACHE.ec_cleaning_low,
  },
};
const ALARM_SETTINGS_INPUT_AI_LIST = [
  'i5_water_temp_val',
  'flowmeter_inst_val',
  'flowmeter_accum_val',
  'evalve_openrate_val',
  'pipe_pressure_val',
  'ctrlbox_temp_val',
  'driving_emission_val',
];
/**
 * 
 * @param {Element} popup 
 * @returns 
 */
const adjustPopupAlarmEvent = (popup) => {
  const tab = popup.querySelector('.tab_con.con04');
  if (tab.classList.contains('forbidden')) return;

  const title = popup.querySelector('.divide_top .right .line_tit');
  const alarmInfoForm = popup.querySelector('.alarm_form_wrap');
  const settingControlForm = popup.querySelector('.save_remove_edit');

  const alarm_item_ele = popup.querySelector(`select[name=alarm-item]`);
  const alarm_enable_ele = popup.querySelector(`input[key=alarm-enable]`);
  const alarm_enable_N_ele = popup.querySelector(`input[key=alarm-enable-N]`);
  const alarm_type_ele = popup.querySelector(`select[name=alarm-type]`);
  const alarm_level_ele = popup.querySelector(`select[name=alarm-level]`);
  const alarm_occ_string_ele = popup.querySelector(`input[key=alarm-occ-string]`);
  const alarm_delay_ele = popup.querySelector(`input[key=alarm-delay]`);
  const alarm_free_string_ele = popup.querySelector(`input[key=alarm-free-string]`);
  const hihi_value_ele = popup.querySelector(`input[key=hihi-value]`);
  const high_value_ele = popup.querySelector(`input[key=high-value]`);
  const low_value_ele = popup.querySelector(`input[key=low-value]`);
  const lolo_value_ele = popup.querySelector(`input[key=lolo-value]`);

  const alarmTypeFilter = () => {
    let optionDataType = null;
    if (alarm_item_ele.value) {
      const option = alarm_item_ele.querySelector(`[value="${alarm_item_ele.value}"]`);
      optionDataType = option.getAttribute('dtype');
    }

    alarm_type_ele.querySelectorAll('option').forEach(optionEle => {
      if (!optionDataType || optionEle.value === '$none' || optionEle.getAttribute('dtype') === optionDataType)
        optionEle.disabled = false;
      else
        optionEle.disabled = true;
    });
  };

  const alarmLevelFilter = () => {
    let optionType = null;
    if (alarm_item_ele.value) {
      const option = alarm_item_ele.querySelector(`[value="${alarm_item_ele.value}"]`);
      optionType = option.getAttribute('type');
    }

    if (optionType === '2') {
      alarm_level_ele.disabled = true;
      alarm_free_string_ele.disabled = true;
      alarm_delay_ele.disabled = true;
    }
    else {
      alarm_level_ele.disabled = false;
      alarm_free_string_ele.disabled = false;
      alarm_delay_ele.disabled = false;
    }
  };

  const alaryTypeDefaultMsg = () => {
    if (alarm_item_ele.value) {
      const option = alarm_item_ele.querySelector(`[value="${alarm_item_ele.value}"]`);
      if (option.getAttribute('type') === '2') {
        alarm_occ_string_ele.value = `${option.textContent}`;
        alarm_free_string_ele.value = `${option.textContent}`;
      }
      else {
        alarm_occ_string_ele.value = `${option.textContent} 이상`;
        alarm_free_string_ele.value = `${option.textContent} 해제`;
      }
    }
  };

  const inputValueFilter = () => {
    let optionInfo = {};
    if (alarm_type_ele.value !== '$none') {
      const option = alarm_type_ele.querySelector(`[value="${alarm_type_ele.value}"]`);
      optionInfo.dtype = option.getAttribute('dtype');
      optionInfo.atype = option.value;
    }

    const autoStdAction = (input, alarmItem) => {
      const getData = () => {
        if (ALARM_SETTINGS_INPUT_AI_LIST.includes(alarmItem)) {
          return AI_CACHE[alarmItem];
        }
        else if (ALARM_SETTINGS_INPUT_AO_OBJECT[alarmItem]) {
          const key = input.getAttribute('key');
          return ALARM_SETTINGS_INPUT_AO_OBJECT[alarmItem][key]?.();
        }

        return 0;
      };

      const data = getData();
      input.value = data;
    };

    alarmInfoForm.querySelectorAll('input[dtype]').forEach(optionEle => {
      const dtype = optionEle.getAttribute('dtype');
      const atypes = optionEle.getAttribute('atypes');
      optionEle.nextElementSibling?.remove();
      if (!dtype || optionEle.value === '$none' || (dtype === optionInfo.dtype) && atypes.includes(optionInfo.atype)) {
        optionEle.disabled = false;
        optionEle.parentElement.classList.add('outer');
        optionEle.insertAdjacentHTML('afterend', ALARM_SETTING_AUTO_STD_BTN);

        optionEle.nextElementSibling?.addEventListener('click', (e) => {
          autoStdAction(optionEle, alarm_item_ele.value);
        });
      }
      else {
        optionEle.disabled = true;
        optionEle.parentElement.classList.remove('outer');
      }
    });
  };

  alarm_item_ele.addEventListener('change', () => {
    alarm_type_ele.value = '$none';
    alarmTypeFilter();
    alarmLevelFilter();
    alaryTypeDefaultMsg();
    inputValueFilter();
  });

  alarm_type_ele.addEventListener('change', () => {
    hihi_value_ele.value = 0;
    high_value_ele.value = 0;
    low_value_ele.value = 0;
    lolo_value_ele.value = 0;
    inputValueFilter();
  });

  const alarmList = tab.querySelectorAll('.wrap_con button.alarm_box[rn]');
  const alarmListButtonClick = (alarm, data) => {
    alarmList.forEach(a => a.classList.remove('active'));
    alarm.classList.add('active');
    title.textContent = '경보 수정';

    settingControlForm.innerHTML = '';
    settingControlForm.insertAdjacentHTML('afterbegin', ALARM_SETTING_EDIT_BTN);
    settingControlForm.insertAdjacentHTML('afterbegin', ALARM_SETTING_DELT_BTN);

    alarmInfoForm.setAttribute('rn', data.rn);
    alarmInfoForm.setAttribute('lt', data.lt);

    alarm_item_ele.value = data.alarm_item;
    alarm_enable_ele.checked = data.alarm_enable;
    alarm_enable_N_ele.checked = !data.alarm_enable;
    alarm_type_ele.value = data.alarm_type;
    alarm_level_ele.value = data.alarm_level;
    alarm_occ_string_ele.value = data.alarm_occ_string;
    alarm_delay_ele.value = data.alarm_delay;
    alarm_free_string_ele.value = data.alarm_free_string;
    hihi_value_ele.value = data.hihi_value;
    high_value_ele.value = data.high_value;
    low_value_ele.value = data.low_value;
    lolo_value_ele.value = data.lolo_value;

    alarmTypeFilter();
    alarmLevelFilter();
    inputValueFilter();

    settingControlForm.querySelector('button[key="edit-btn"]').addEventListener('click', (e) => {
      if (!confirm('수정하시겠습니까?')) return;
      updateAlarmSetting(popup, alarm, data);
    });
    settingControlForm.querySelector('button[key="delete-btn"]').addEventListener('click', (e) => {
      if (!confirm('삭제하시겠습니까??')) return;
      deleteAlarmSetting(popup, alarm);
    });
  };
  for (const alarm of alarmList) {
    const data = {
      rn: alarm.getAttribute('rn'),
      lt: alarm.getAttribute('lt'),
      alarm_item: alarm.getAttribute('alarm_item'),
      alarm_enable: alarm.getAttribute('alarm_enable') === "true",
      alarm_level: Number(alarm.getAttribute('alarm_level')),
      alarm_occ_string: alarm.getAttribute('alarm_occ_string'),
      alarm_type: Number(alarm.getAttribute('alarm_type')),
      alarm_delay: Number(alarm.getAttribute('alarm_delay')),
      alarm_free_string: alarm.getAttribute('alarm_free_string'),
      hihi_value: Number(alarm.getAttribute('hihi_value')),
      high_value: Number(alarm.getAttribute('high_value')),
      low_value: Number(alarm.getAttribute('low_value')),
      lolo_value: Number(alarm.getAttribute('lolo_value')),
    };

    alarm.addEventListener('click', (e) => alarmListButtonClick(alarm, data));
  }

  const newSettingBtn = tab.querySelector('button[key="new-setting-btn"]');
  const newSettingBtnClick = (e) => {
    alarmList.forEach(a => a.classList.remove('active'));
    title.textContent = '경보 등록';

    settingControlForm.innerHTML = '';
    settingControlForm.insertAdjacentHTML('afterbegin', ALARM_SETTING_REGI_BTN);

    alarmInfoForm.removeAttribute('rn');
    alarmInfoForm.removeAttribute('lt');

    alarm_item_ele.value = '$none';
    alarm_enable_ele.checked = true;
    alarm_enable_N_ele.checked = false;
    alarm_type_ele.value = '$none';
    alarm_level_ele.value = 1;
    alarm_occ_string_ele.value = '';
    alarm_delay_ele.value = 0;
    alarm_free_string_ele.value = '';
    hihi_value_ele.value = 0;
    high_value_ele.value = 0;
    low_value_ele.value = 0;
    lolo_value_ele.value = 0;

    alarmTypeFilter();
    alarmLevelFilter();
    inputValueFilter();

    settingControlForm.querySelector('button[key="regist-btn"]').addEventListener('click', (e) => {
      if (!confirm('등록하시겠습니까?')) return;
      createAlarmSetting(popup, alarmListButtonClick);
    });
  };
  newSettingBtn.addEventListener('click', newSettingBtnClick);

  // 초기설정
  newSettingBtnClick();
};

const openSettingPopup = () => {
  // if (!(
  //   (AI_CACHE && Object.keys(AI_CACHE).length) &&
  //   (DI_CACHE && Object.keys(DI_CACHE).length) &&
  //   (AO_CACHE && Object.keys(AO_CACHE).length) &&
  //   (INFO_CACHE && Object.keys(INFO_CACHE).length))
  // ) {
  //   return alert('데이터가 로드되기 전에 설정버튼을 누르셨습니다. 잠시 후 다시 시도해주세요.');
  // }


  const popup = SETTING_LAYER_POPOUP_TEMPLATE.cloneNode(true);
  popup.removeAttribute('id');
  popup.style.display = 'flex';

  popup.addEventListener('focus', handleForbiddenEvent, true);
  popup.addEventListener('keydown', handleForbiddenEvent, true);
  popup.addEventListener('input', handleForbiddenEvent, true);
  popup.addEventListener('paste', handleForbiddenEvent, true);
  popup.addEventListener('mouseover', handleForbiddenEvent, true);

  popup.querySelector('.close .btn').addEventListener('click', (e) => {
    popup.style.display = 'none';
    popup.remove();
  });

  popup.querySelectorAll('.custom-select').forEach((select) => {
    new CustomSelect(select);
  });

  const tabList = popup.querySelectorAll('.tab_zone .btn');
  const tabConList = popup.querySelectorAll('.bottom_cont .tab_con');
  for (const tabIndex in Object.keys(tabList)) {
    const tab = tabList[tabIndex];
    const tabCon = tabConList[tabIndex];
    tab.addEventListener('click', (e) => {
      tabList.forEach(tab => tab.classList.remove('active'));
      tabConList.forEach(tabCon => tabCon.classList.remove('active'));

      tab.classList.add('active');
      tabCon.classList.add('active');
    });

    if (tabCon.classList.contains('con01'))
      adjustPopupOperationEvent(popup);
    else if (tabCon.classList.contains('con02'))
      adjustPopupPhaseEvent(popup);
    else if (tabCon.classList.contains('con03'))
      adjustPopupForceeEvent(popup);
    else if (tabCon.classList.contains('con04'))
      adjustPopupAlarmEvent(popup);
  }

  document.body.appendChild(popup);
};

document.querySelector('.box.setting').addEventListener('click', openSettingPopup);

// 문서에 단일 이벤트 리스너 추가
document.addEventListener('click', (e) => {
  // disabled 클래스를 가진 div 내부의 클릭인지 확인
  if (e.target.closest('div.disabled')) {
    e.preventDefault();
    e.stopPropagation();
    e.target.blur && e.target.blur();
  }
  else handleForbiddenEvent(e);

  if (e.target.tagName !== 'CANVAS') closeTooltip();
}, true);












// 여기서부터 그래프

const debounce = (fn, delay = 300) => {
  let timeoutId;

  return (...args) => {
    clearTimeout(timeoutId);

    timeoutId = setTimeout(() => {
      fn.apply(null, args);
    }, delay);
  };
};

// 시간값 저장을 위한 Set 추가
const timeSet = new Set();

const BEFORE_DAY = 1;

const now = new Date();
chartState = {
  currentRange: {
    start: new Date(new Date(now).setHours(0, 0, 0, 0) - BEFORE_DAY * 24 * 60 * 60 * 1000),
    end: now,
    limitRange: {
      start: new Date(2024, 0, 1),
      end: null
    }
  },
  isLoading: false,
  lastReceivedTime: null,
  isRealtime: true,
  tendencyTimeRange: {
    start: null,
    end: null,
  }
};

async function fetchChartData(start, end) {
  // start와 end가 유효한지 확인
  if (start >= end) {
    console.warn('Invalid date range: start >= end', { start, end });
    return [];
  }

  if (start < chartState.currentRange.limitRange.start) {
    console.log('데이터 조회 기간 제한을 초과했습니다.');
    start = chartState.currentRange.limitRange.start;
    // start가 여전히 end보다 크거나 같으면 빈 배열 반환
    if (start >= end) {
      console.warn('Adjusted start is still >= end', { start, end });
      return [];
    }
  }

  try {
    const [analogResponse, digitalResponse] = await Promise.all([
      authenticatedFetch(`/api/devices/SWF/${srn}/AI?start=${start.toISOString()}&end=${end.toISOString()}`),
      authenticatedFetch(`/api/devices/SWF/${srn}/DI?start=${start.toISOString()}&end=${end.toISOString()}`)
    ]);

    const [analogResult, digitalResult] = await Promise.all([
      analogResponse.json(),
      digitalResponse.json()
    ]);

    if (analogResult.data) {
      chartState.currentRange.limitRange.start = new Date(analogResult.data.limitRange.start);
      chartState.currentRange.limitRange.end = new Date(analogResult.data.limitRange.end);
    }

    // 모든 고유 타임스탬프 수집
    const timeSet = new Set();
    analogResult.data?.data?.forEach(item => timeSet.add(new Date(item.dt).getTime()));
    digitalResult.data?.data?.forEach(item => timeSet.add(new Date(item.dt).getTime()));

    // 시간순 정렬
    const timestamps = Array.from(timeSet).sort((a, b) => a - b);

    // 이전 값을 추적하기 위한 객체
    let previousValues = {
      // AI 데이터
      i5_ph_val: undefined,
      i5_cl_val: undefined,
      i5_tu_val: undefined,
      i5_ec_val: undefined,
      i5_water_temp_val: undefined,
      flowmeter_inst_val: undefined,
      virus_inactivation_rate: undefined,
      food_poison_index: undefined,
      daily_saved_carbon_amount: undefined,
      daily_cold_water_amount: undefined,
      daily_hot_water_amount: undefined,
      daily_user_count: undefined,
      // DI 데이터
      i5_sample_water_stts: undefined,
      i5_tu_cleaning_stts: undefined,
      i5_cl_cleaning_stts: undefined
    };

    // AI와 DI 데이터를 Map으로 변환하여 빠른 조회
    const analogMap = new Map(
      analogResult.data?.data?.map(item => [new Date(item.dt).getTime(), item]) || []
    );
    const digitalMap = new Map(
      digitalResult.data?.data?.map(item => [new Date(item.dt).getTime(), item]) || []
    );

    // 각 타임스탬프에 대해 데이터 병합
    const mergedData = timestamps.map(timestamp => {
      const analogData = analogMap.get(timestamp);
      const digitalData = digitalMap.get(timestamp);

      // 새로운 값이 있으면 이전 값 업데이트
      if (analogData) {
        // SWF 장치 필드명 매핑: i5_watertemp_val -> i5_water_temp_val
        if (analogData.i5_watertemp_val !== undefined && analogData.i5_water_temp_val === undefined) {
          analogData.i5_water_temp_val = analogData.i5_watertemp_val;
        }

        Object.keys(analogData).forEach(key => {
          if (key !== 'dt' && analogData[key] !== undefined) {
            previousValues[key] = analogData[key];
          }
        });
      }
      if (digitalData) {
        Object.keys(digitalData).forEach(key => {
          if (key !== 'dt' && digitalData[key] !== undefined) {
            Object.assign(previousValues, digitalData[key]);
          }
        });
      }

      // 현재 시점의 데이터 생성 (이전 값 사용)
      return {
        dt: new Date(timestamp).toISOString(),
        ...previousValues
      };
    });

    Object.keys(previousValues).forEach(key => {
      // 앞에서부터 첫 유효값 찾기
      let firstValue;
      for (let i = 0; i < mergedData.length; i++) {
        if (mergedData[i][key] !== undefined) {
          firstValue = mergedData[i][key];
          break;
        }
      }

      // 뒤에서부터 첫 유효값 찾기
      let lastValue;
      for (let i = mergedData.length - 1; i >= 0; i--) {
        if (mergedData[i][key] !== undefined) {
          lastValue = mergedData[i][key];
          break;
        }
      }

      if (firstValue === undefined && lastValue !== undefined) {
        // 앞쪽 데이터가 없고 뒤쪽 데이터만 있는 경우
        firstValue = lastValue;
      }

      if (firstValue !== undefined) {
        // 앞에서부터 순회하며 undefined 채우기
        let currentValue = firstValue;
        for (let i = 0; i < mergedData.length; i++) {
          if (mergedData[i][key] === undefined) {
            mergedData[i][key] = currentValue;
          } else {
            currentValue = mergedData[i][key];
          }
        }
      }
    });

    return mergedData;
  } catch (error) {
    console.error('데이터 조회 실패:', error);
    return [];
  }
}

// 데이터 타입별 최소/최대값 추적
const dataRanges = {
  i5_ph_val: { min: Infinity, max: -Infinity },
  i5_cl_val: { min: Infinity, max: -Infinity },
  i5_tu_val: { min: Infinity, max: -Infinity },
  i5_ec_val: { min: Infinity, max: -Infinity },
  i5_water_temp_val: { min: Infinity, max: -Infinity },
  flowmeter_inst_val: { min: Infinity, max: -Infinity },
  virus_inactivation_rate: { min: Infinity, max: -Infinity },
  food_poison_index: { min: Infinity, max: -Infinity },
  daily_saved_carbon_amount: { min: Infinity, max: -Infinity },
  daily_cold_water_amount: { min: Infinity, max: -Infinity },
  daily_hot_water_amount: { min: Infinity, max: -Infinity },
  daily_user_count: { min: Infinity, max: -Infinity },
  i5_sample_water_stts: { min: 0, max: 1 },
  i5_tu_cleaning_stts: { min: 0, max: 1 },
  i5_cl_cleaning_stts: { min: 0, max: 1 },
};

// MinMax 정규화 함수
const minMaxNormalize = (value, min, max) => {
  if (min === max) return 0;
  return (value - min) / (max - min);
};

// 데이터 범위 업데이트
const updateDataRanges = (data) => {
  Object.keys(dataRanges).forEach(key => {
    if (typeof data[key] === 'number') {
      dataRanges[key].min = Math.min(dataRanges[key].min, data[key]);
      dataRanges[key].max = Math.max(dataRanges[key].max, data[key]);
    }
  });
};

// 모든 데이터 재정규화
const renormalizeAllData = () => {
  if (!myChart.originalData || !myChart.originalData.length) return;

  myChart.data.datasets.forEach((dataset, index) => {
    const key = Object.keys(dataRanges)[index];
    if (key !== undefined) {
      const { min, max } = dataRanges[key];

      if (min <= max) {
        dataset.data = myChart.originalData.map(data =>
          minMaxNormalize(data[key], min, max)
        );
      }
    }
  });
};

// 경향 분석용 범위 데이터 관리 객체
const trendRanges = {
  ranges: {},
  updateRanges(data, startIndex, endIndex) {
    Object.keys(dataRanges).forEach(key => {
      this.ranges[key] = { min: Infinity, max: -Infinity };
    });

    // 선택된 범위 내의 데이터에 대해서만 min/max 계산
    for (let i = startIndex; i <= endIndex; i++) {
      const currentData = data[i];
      Object.keys(this.ranges).forEach(key => {
        if (typeof currentData[key] === 'number') {
          this.ranges[key].min = Math.min(this.ranges[key].min, currentData[key]);
          this.ranges[key].max = Math.max(this.ranges[key].max, currentData[key]);
        }
      });
    }

    this.ranges.i5_sample_water_stts = { min: 0, max: 1 };
    this.ranges.i5_tu_cleaning_stts = { min: 0, max: 1 };
    this.ranges.i5_cl_cleaning_stts = { min: 0, max: 1 };
  }
};

// 선택된 범위의 데이터 정규화
const normalizeTrendData = (startIndex, endIndex) => {
  if (!myChart.originalData || !myChart.originalData.length) return;

  // 선택된 범위에 대한 min/max 업데이트
  trendRanges.updateRanges(myChart.originalData, startIndex, endIndex);
  // 데이터 정규화
  myChart.data.datasets.forEach((dataset, index) => {
    const key = Object.keys(trendRanges.ranges)[index];
    const { min, max } = trendRanges.ranges[key];

    // 전체 길이를 유지하면서 선택된 범위만 정규화
    dataset.data = myChart.originalData.map((data, i) => {
      if (i >= startIndex && i <= endIndex) {
        return minMaxNormalize(data[key], min, max);
      }
      return null;
    });
  });
};

const myChartEle = document.getElementById('myChart');
const ctx = myChartEle.getContext('2d');

const defaultHidden = false;

const linePlugin = {
  id: 'linePlugin',
  beforeDraw: (chart) => {
    if (chart.tooltip._active && chart.tooltip._active.length) {
      const ctx = chart.ctx;
      const activePoint = chart.tooltip._active[0]; // 활성화된 툴팁 포인트
      const x = activePoint.element.x; // 활성화된 x좌표
      const topY = chart.scales.y.top; // y축 상단
      const bottomY = chart.scales.y.bottom; // y축 하단

      // 선 스타일 설정
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x, topY); // 상단에서 시작
      ctx.lineTo(x, bottomY); // 하단까지 그리기
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#344A9A'; // 선 색상
      ctx.stroke();
      ctx.restore();
    }
  }
};

Chart.defaults.borderColor = '#8F9CCB';
Chart.defaults.color = '#D9E9FF';
const myChart = new Chart(ctx, {
  type: 'line',  // 차트 유형
  data: {
    labels: [],
    datasets: [
      {
        label: '수소이온',
        data: [],
        borderColor: '#0090FF',
        backgroundColor: '#0090FF',
        borderWidth: 1.5,
        pointRadius: 1,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
        spanGaps: true,
      },
      {
        label: '잔류염소',
        data: [],
        borderColor: '#D22C01',
        backgroundColor: '#D22C01',
        borderWidth: 1.5,
        pointRadius: 1,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
        spanGaps: true,
      },
      {
        label: '탁도',
        data: [],
        borderColor: '#F37635',
        backgroundColor: '#F37635',
        borderWidth: 1.5,
        pointRadius: 1,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
        spanGaps: true,
      },
      {
        label: '전기전도도',
        data: [],
        borderColor: '#4ED402',
        backgroundColor: '#4ED402',
        borderWidth: 1.5,
        pointRadius: 1,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
        spanGaps: true,
      },
      {
        label: '수온',
        data: [],
        borderColor: '#E5B004',
        backgroundColor: '#E5B004',
        borderWidth: 1.5,
        pointRadius: 1,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
        spanGaps: true,
      },
      {
        label: '유량',
        data: [],
        borderColor: '#B953FF',
        backgroundColor: '#B953FF',
        borderWidth: 1.5,
        pointRadius: 1,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
        spanGaps: true,
      },
      {
        label: '소독능',
        data: [],
        borderColor: '#01BACF',
        backgroundColor: '#01BACF',
        borderWidth: 1.5,
        pointRadius: 1,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
        spanGaps: true,
      },
      {
        label: '식중독',
        data: [],
        borderColor: '#FFFFFF',
        backgroundColor: '#FFFFFF',
        borderWidth: 1.5,
        pointRadius: 1,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
        spanGaps: true,
      },
      {
        label: '절감 탄소량',
        data: [],
        borderColor: '#EA02EE',
        backgroundColor: '#EA02EE',
        borderWidth: 1.5,
        pointRadius: 1,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
        spanGaps: true,
      },
      {
        label: '냉수 음용량',
        data: [],
        borderColor: '#93B290',
        backgroundColor: '#93B290',
        borderWidth: 2,
        pointRadius: 1,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
        spanGaps: true,
      },
      {
        label: '온수 음용량',
        data: [],
        borderColor: '#D27852',
        backgroundColor: '#D27852',
        borderWidth: 2,
        pointRadius: 1,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
        spanGaps: true,
      },
      {
        label: '이용자 수',
        data: [],
        borderColor: '#757A03',
        backgroundColor: '#757A03',
        borderWidth: 2,
        pointRadius: 1,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
        spanGaps: true,
      },
      {
        label: 'FLOW',
        data: [],
        borderColor: '#893f3f',
        backgroundColor: '#893f3f',
        borderWidth: 2,
        pointRadius: 1,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
        spanGaps: true,
      },
      {
        label: '탁도세정',
        data: [],
        borderColor: '#1a50bc',
        backgroundColor: '#1a50bc',
        borderWidth: 2,
        pointRadius: 1,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
        spanGaps: true,
      },
      {
        label: '염소세정',
        data: [],
        borderColor: '#0d4e08',
        backgroundColor: '#0d4e08',
        borderWidth: 2,
        pointRadius: 1,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
        spanGaps: true,
      },
    ]
  },
  options: {
    events: ['click'],
    spanGaps: true,
    normalized: true,
    interaction: {
      maintainAspectRatio: false, // 비율 유지 비활성화
      responsive: true,
      intersect: false,
      mode: 'nearest',
      axis: 'x',
    },
    plugins: {
      legend: {
        display: false  // 레이블 숨기기
      },
      tooltip: {
        enabled: true, // 툴팁을 활성화
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.5)',
        backgroundColor: 'rgba(0,0,0,0.7)',
        padding: 8,
        bodySpacing: 5,
        titleColor: '#8F9CCB',
        usePointStyle: true,
        pointStyle: 'circle',
        boxPadding: 3,
        boxWidth: 10,
        boxHeight: 10,
        bodyColor: '#FFF',
        callbacks: {
          label: (tooltipItem) => {
            const originalData = myChart.originalData[tooltipItem.dataIndex];
            let value = '';
            if (tooltipItem.datasetIndex === 0) value = originalData.i5_ph_val;
            if (tooltipItem.datasetIndex === 1) value = originalData.i5_cl_val;
            if (tooltipItem.datasetIndex === 2) value = originalData.i5_tu_val;
            if (tooltipItem.datasetIndex === 3) value = originalData.i5_ec_val;
            if (tooltipItem.datasetIndex === 4) value = originalData.i5_water_temp_val;
            if (tooltipItem.datasetIndex === 5) value = originalData.flowmeter_inst_val;
            if (tooltipItem.datasetIndex === 6) {
              // virus_inactivation_rate 값 표시 (소수점 1자리)
              const virusRate = originalData.virus_inactivation_rate;
              if (virusRate !== undefined && virusRate !== null) {
                const formattedValue = virusRate.toFixed(1);
                // 만족/불만족 표시: 1보다 크면 만족, 1보다 작으면 불만족
                const status = virusRate >= 1 ? ' (만족)' : ' (불만족)';
                value = formattedValue + status;
              } else {
                value = '--';
              }
            }
            if (tooltipItem.datasetIndex === 7) value = originalData.food_poison_index;
            if (tooltipItem.datasetIndex === 8) value = originalData.daily_saved_carbon_amount;
            if (tooltipItem.datasetIndex === 9) value = originalData.daily_cold_water_amount;
            if (tooltipItem.datasetIndex === 10) value = originalData.daily_hot_water_amount;
            if (tooltipItem.datasetIndex === 11) value = originalData.daily_user_count;
            if (tooltipItem.datasetIndex === 12) value = originalData.i5_sample_water_stts ? 'ON' : 'OFF';
            if (tooltipItem.datasetIndex === 13) value = originalData.i5_tu_cleaning_stts ? 'ON' : 'OFF';
            if (tooltipItem.datasetIndex === 14) value = originalData.i5_cl_cleaning_stts ? 'ON' : 'OFF';

            // 버튼 값 업데이트
            const buttons = {
              0: 'i5_ph_val',
              1: 'i5_cl_val',
              2: 'i5_tu_val',
              3: 'i5_ec_val',
              4: 'i5_water_temp_val',
              5: 'flowmeter_inst_val',
              6: 'virus_inactivation_rate',
              7: 'food_poison_index',
              8: 'daily_saved_carbon_amount',
              9: 'daily_cold_water_amount',
              10: 'daily_hot_water_amount',
              11: 'daily_user_count',
              12: 'i5_sample_water_stts',
              13: 'i5_tu_cleaning_stts',
              14: 'i5_cl_cleaning_stts',
            };

            const labelElement = document.querySelector(`label[key=${buttons[tooltipItem.datasetIndex]}] .val`);
            if (labelElement) {
              labelElement.innerText = value;
            }

            return `${tooltipItem.dataset.label} [${value}]`;
          },
          title: (context) => {
            chartToolTipStatus.date = new Date(context[0].label);
            chartToolTipStatus.onLableClick = true;
            updateDataRangeText();
            return formatTimeWithContext(new Date(context[0].label));
          }
        }
      },
      zoom: {
        pan: {
          enabled: true,
          mode: 'x',
          threshold: 5,
          onPanComplete: async (ctx) => {
            return;
            if (chartState.isLoading) return;

            const chart = ctx.chart;
            const { min } = chart.scales.x;
            const minDate = new Date(chartState.currentRange.start);
            minDate.setDate(minDate.getDate() - BEFORE_DAY);
            minDate.setHours(0, 0, 0, 0);

            if (min === 0) {
              try {
                chartState.isLoading = true;

                // 로딩 상태 표시
                chart.data.datasets.forEach(dataset => {
                  dataset.borderColor = dataset.backgroundColor + '80';
                });
                chart.update('none');

                // 새로운 데이터 가져오기
                const newData = await fetchChartData(
                  minDate,
                  chartState.currentRange.start
                );

                if (newData.length) {
                  // 시간순 정렬
                  newData.sort((a, b) => new Date(a.lt) - new Date(b.lt));

                  // 새 데이터 추가
                  let updated = false;
                  for (const data of newData) {
                    if (addDataToChart(data)) {
                      renormalizeAllData();
                      updated = true;
                    }
                  }

                  if (updated) {
                    // 데이터 범위 업데이트
                    myChart.update();
                    chartState.currentRange.start = minDate;
                    updateDataRangeText(minDate, chartState.currentRange.limitRange.end);
                  }
                }
              } catch (error) {
                console.error('과거 데이터 로드 실패:', error);
              } finally {
                // 차트 스타일 복구
                chart.data.datasets.forEach((dataset, index) => {
                  dataset.borderColor = dataset.backgroundColor;
                });
                chart.update();
                chartState.isLoading = false;
              }
            }
            return true;
          }
        },
        zoom: {
          wheel: {
            enabled: false
          },
          mode: 'x',
          scaleMode: 'x',
        },
        limits: {
          x: {
            minRange: 3,
          }
        }
      },
    },
    scales: {
      x: {
        ticks: {
          maxTicksLimit: 8,
          color: '#fff',  // x축 텍스트 색상 설정
          callback: (value, index, values) => myChart.data.labels.length ? formatTimeWithContext(myChart.data.labels[value]) : '',
        },
        grid: {
          color: '#ffffff30'
        }
      },
      y: {
        type: 'linear',
        position: 'left',
        stack: 'demo',
        stackWeight: 2,
        border: {
          color: 'rgba(75, 192, 192, 1)',
        },
        ticks: {
          color: '#fff'  // y축 텍스트 색상 설정
        },
        grid: {
          color: '#ffffff30'
        }

      },
    },
  },
  plugins: [linePlugin]
});
document.querySelector('.canvas_wrap').addEventListener('wheel', (e) => {
  e.preventDefault();

  if (e.ctrlKey || e.altKey || e.shiftKey) {
    // Pan 동작
    const panAmount = 1;
    myChart.pan({
      x: -e.deltaY / panAmount
    });
    myChart.update('none');
  } else {
    // Zoom 동작
    const zoomPercent = e.deltaY < 0 ? 1.05 : 0.95;
    myChart.zoom(zoomPercent);
  }
}, { passive: false });

const getMinMaxLabels = () => {
  const xScale = myChart.scales['x'];

  const min = xScale.min;
  const max = xScale.max;

  return {
    minLabel: myChart.data.labels[min],
    maxLabel: myChart.data.labels[max],
  };
};

const btnLabelUpdate = () => {
  if (chartToolTipStatus.onLableClick) return;
  if (myChart.originalData.length) {
    document.querySelector('label[key=i5_ph_val] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].i5_ph_val;
    document.querySelector('label[key=i5_cl_val] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].i5_cl_val;
    document.querySelector('label[key=i5_tu_val] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].i5_tu_val;
    document.querySelector('label[key=i5_ec_val] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].i5_ec_val;
    document.querySelector('label[key=i5_water_temp_val] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].i5_water_temp_val;
    // 유량 표시: 왼쪽 유량 값과 동일하게 표시
    // 왼쪽에 표시된 실제 값을 읽어서 오른쪽에도 동일하게 표시
    const flowmeterElement = document.querySelector('label[key=flowmeter_inst_val] .val');
    if (flowmeterElement) {
      // 왼쪽 유량 표시 요소에서 실제 표시된 텍스트 가져오기
      const leftFlowElement = dashboardView.querySelector('[key="i5_sample_water_stts"].cnter_text');
      if (leftFlowElement && leftFlowElement.textContent && leftFlowElement.textContent !== '--') {
        // 왼쪽에 표시된 값과 동일하게 표시
        flowmeterElement.innerText = leftFlowElement.textContent;
      } else {
        // 왼쪽에 값이 없으면 DI_CACHE에서 확인
        if (DI_CACHE.i5_sample_water_stts !== undefined && DI_CACHE.i5_sample_water_stts !== null) {
          if (DI_CACHE.i5_sample_water_stts === 1 || DI_CACHE.i5_sample_water_stts === true) {
            flowmeterElement.innerText = 'Normal Flow';
          } else {
            flowmeterElement.innerText = 'Check Flow';
          }
        } else {
          // 차트 데이터에서 flowmeter_inst_val 확인
          const lastData = myChart.originalData[myChart.originalData.length - 1];
          if (lastData && lastData.flowmeter_inst_val !== undefined && lastData.flowmeter_inst_val !== null) {
            flowmeterElement.innerText = lastData.flowmeter_inst_val.toFixed(1);
          } else {
            flowmeterElement.innerText = '--';
          }
        }
      }
    }
    // 소독능 판정 값 표시: virus_inactivation_rate 사용
    const virusInactivationRateValue = myChart.originalData[myChart.originalData.length - 1].virus_inactivation_rate;
    const disinfectionElement = document.querySelector('label[key=disinfection_ct] .val');
    if (disinfectionElement) {
      if (virusInactivationRateValue !== undefined && virusInactivationRateValue !== null) {
        // virus_inactivation_rate 값 표시 (소수점 1자리)
        disinfectionElement.innerText = virusInactivationRateValue.toFixed(1);
      } else {
        disinfectionElement.innerText = '--';
      }
    }
    const foodPoisonIndexValue = myChart.originalData[myChart.originalData.length - 1].food_poison_index;
    const foodPoisonIndexElement = document.querySelector('label[key=food_poison_level] .val');
    if (foodPoisonIndexElement && foodPoisonIndexValue !== undefined && foodPoisonIndexValue !== null) {
      foodPoisonIndexElement.innerText = foodPoisonIndexValue.toFixed(2);
    }
    document.querySelector('label[key=daily_saved_carbon_amount] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].daily_saved_carbon_amount;
    document.querySelector('label[key=daily_cold_water_amount] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].daily_cold_water_amount;
    document.querySelector('label[key=daily_hot_water_amount] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].daily_hot_water_amount;
    const dailyUserCountValue = myChart.originalData[myChart.originalData.length - 1].daily_user_count;
    const dailyUserCountDisplay = (dailyUserCountValue !== undefined && dailyUserCountValue !== null)
      ? dailyUserCountValue
      : 0;
    const dailyUserCountElement = document.querySelector('label[key=daily_user_count] .val');
    if (dailyUserCountElement) {
      const formatter = new Intl.NumberFormat('ko-KR', {
        maximumFractionDigits: 0,
        minimumFractionDigits: 0
      });
      dailyUserCountElement.innerText = formatter.format(dailyUserCountDisplay);
    }
    document.querySelector('label[key=i5_sample_water_stts] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].i5_sample_water_stts ? 'ON' : 'OFF';
    document.querySelector('label[key=i5_tu_cleaning_stts] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].i5_tu_cleaning_stts ? 'ON' : 'OFF';
    document.querySelector('label[key=i5_cl_cleaning_stts] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].i5_cl_cleaning_stts ? 'ON' : 'OFF';
  }
};

const btnEventGenerator = (index) => {
  return (e) => {
    const chlorineDataset = myChart.data.datasets[index];
    chlorineDataset.hidden = !chlorineDataset.hidden;
    chlorineDataset.hidden ? e.currentTarget.checked = false : e.currentTarget.checked = true;
    myChart.update();
  };
};

document.querySelector('label[key=i5_ph_val] input').addEventListener('change', btnEventGenerator(0));
document.querySelector('label[key=i5_cl_val] input').addEventListener('change', btnEventGenerator(1));
document.querySelector('label[key=i5_tu_val] input').addEventListener('change', btnEventGenerator(2));
document.querySelector('label[key=i5_ec_val] input').addEventListener('change', btnEventGenerator(3));
document.querySelector('label[key=i5_water_temp_val] input').addEventListener('change', btnEventGenerator(4));
document.querySelector('label[key=flowmeter_inst_val] input').addEventListener('change', btnEventGenerator(5));
document.querySelector('label[key=disinfection_ct] input').addEventListener('change', btnEventGenerator(6)); // virus_inactivation_rate 사용
document.querySelector('label[key=food_poison_level] input').addEventListener('change', btnEventGenerator(7));
document.querySelector('label[key=daily_saved_carbon_amount] input').addEventListener('change', btnEventGenerator(8));
document.querySelector('label[key=daily_cold_water_amount] input').addEventListener('change', btnEventGenerator(9));
document.querySelector('label[key=daily_hot_water_amount] input').addEventListener('change', btnEventGenerator(10));
document.querySelector('label[key=daily_user_count] input').addEventListener('change', btnEventGenerator(11));
document.querySelector('label[key=i5_sample_water_stts] input').addEventListener('change', btnEventGenerator(12));
document.querySelector('label[key=i5_tu_cleaning_stts] input').addEventListener('change', btnEventGenerator(13));
document.querySelector('label[key=i5_cl_cleaning_stts] input').addEventListener('change', btnEventGenerator(14));

const formatTimeWithContext = (date) => {
  date = new Date(date);
  return `${String(date.getFullYear()).slice(-2)}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
};

const showTooltipAtIndex = (index) => {
  myChart.update();
  const makeArray = (index) => {
    const datasetCount = myChart.data.datasets.length;
    return Array.from({ length: datasetCount }, (_, i) => ({
      datasetIndex: i,
      index: index
    }));
  };
  const option = makeArray(index);

  myChart.setActiveElements(option);

  const chartArea = myChart.chartArea;
  myChart.tooltip.setActiveElements(
    option,
    {
      x: (chartArea.left + chartArea.right) / 2,
      y: (chartArea.top + chartArea.bottom) / 2,
    });
};

const closeTooltip = () => {
  if (myChart.getActiveElements().length > 0) {
    myChart.setActiveElements([]);
  }

  if (myChart.tooltip.getActiveElements().length > 0) {
    myChart.tooltip.setActiveElements([], { x: 0, y: 0 });
  }

  myChart.update();
};

const previousChartValues = {
  // AI 데이터
  i5_ph_val: undefined,
  i5_cl_val: undefined,
  i5_tu_val: undefined,
  i5_ec_val: undefined,
  i5_water_temp_val: undefined,
  flowmeter_inst_val: undefined,
  virus_inactivation_rate: undefined,
  food_poison_index: undefined,
  daily_saved_carbon_amount: undefined,
  daily_cold_water_amount: undefined,
  daily_hot_water_amount: undefined,
  daily_user_count: 0,  // 이용자 수는 기본값 0으로 설정
  // DI 데이터
  i5_sample_water_stts: undefined,
  i5_tu_cleaning_stts: undefined,
  i5_cl_cleaning_stts: undefined,
};

const addDataToChart = (newData, isRealtime = false) => {
  const timestamp = new Date(newData.lt || newData.dt).getTime();

  // 이미 존재하는 시간대의 데이터인지 확인
  const existingIndex = myChart.data.labels.findIndex(label => {
    const labelTime = new Date(label).getTime();
    // 같은 초 단위로 처리 (밀리초 무시)
    return Math.floor(labelTime / 1000) === Math.floor(timestamp / 1000);
  });

  const data = newData.data || newData;

  // SWF 장치 필드명 매핑: i5_watertemp_val -> i5_water_temp_val
  if (data.i5_watertemp_val !== undefined && data.i5_water_temp_val === undefined) {
    data.i5_water_temp_val = data.i5_watertemp_val;
  }

  // 이용자 수 필드 기본값 설정 (데이터가 없을 때 0으로 설정)
  if (data.daily_user_count === undefined && data.total_user_count === undefined) {
    data.daily_user_count = 0;
  } else if (data.daily_user_count === undefined) {
    data.daily_user_count = data.total_user_count || 0;
  }
  if (data.total_user_count === undefined) {
    data.total_user_count = 0;
  }

  // 이전 값으로 빈 데이터 채우기
  Object.keys(previousChartValues).forEach(key => {
    if (data[key] === undefined) {
      // 이용자 수 필드는 기본값 0 사용
      if (key === 'daily_user_count' || key === 'total_user_count') {
        data[key] = 0;
      } else {
        data[key] = previousChartValues[key];
      }
    } else {
      // 새로운 값이 있다면 이전 값 업데이트
      previousChartValues[key] = data[key];
    }
  });

  if (existingIndex !== -1) {
    // 기존 데이터와 병합
    const existingData = myChart.originalData[existingIndex];

    // 데이터 병합
    Object.assign(existingData, data);

    // 범위 업데이트 및 재정규화
    updateDataRanges(existingData);

    return true;
  }

  if (isRealtime) {
    chartToolTipStatus.date = new Date(timestamp);
  }

  // 새로운 시간대의 데이터
  if (isRealtime && chartState.lastReceivedTime && timestamp < chartState.lastReceivedTime) {
    return false;
  }

  // 원본 데이터 저장
  myChart.originalData = myChart.originalData || [];
  const insertIndex = myChart.data.labels.findIndex(label => {
    const labelTime = new Date(label).getTime();
    return labelTime > timestamp;
  });

  if (insertIndex === -1) {
    myChart.originalData.push(data);
  } else {
    myChart.originalData.splice(insertIndex, 0, data);
  }

  // 데이터 범위 업데이트
  updateDataRanges(data);

  // 라벨 업데이트
  if (insertIndex === -1) {
    myChart.data.labels.push(new Date(timestamp));
  } else {
    myChart.data.labels.splice(insertIndex, 0, new Date(timestamp));
  }

  timeSet.add(timestamp);
  chartState.lastReceivedTime = Math.max(chartState.lastReceivedTime || timestamp, timestamp);
  chartState.currentRange.limitRange.end =
    new Date(
      Math.max(chartState.currentRange.limitRange.end?.getTime() ?? timestamp, timestamp)
    );
  return true;
};

const categoryWrapSelectArea = document.querySelector('.category_wrap .select_area');
const watchLabel = categoryWrapSelectArea.querySelector('div.watch');
const watchLabelColorBox = watchLabel.querySelector('.color_box');
const realtimeWatchBtn = watchLabel.querySelector('input.real_time');
const tendencyWatchBtn = watchLabel.querySelector('input.tendency');
const timeLabel = categoryWrapSelectArea.querySelector('div.wc_item');
const fulScreenBtn = document.querySelector('.canvas_wrap .full_screen_btn button');
const excelDownloadBtn = document.querySelector('.canvas_wrap .down_btn button');

realtimeWatchBtn.addEventListener('click', async (e) => {
  if (e.currentTarget.checked && watchLabelColorBox.classList.contains('left')) return;
  e.currentTarget.checked = true;
  watchLabelColorBox.classList.remove('right');
  watchLabelColorBox.classList.add('left');
  realtimeWatchBtn.nextElementSibling.textContent = '실시간 감시 중';
  tendencyWatchBtn.nextElementSibling.textContent = '경향 감시';
  timeLabel.classList.add('disable');
  excelDownloadBtn.parentElement.style.display = 'none';

  chartState.isRealtime = true;
  renormalizeAllData();
  const startDate = new Date();
  startDate.setDate(startDate.getDate() - 1);
  startDate.setHours(0, 0, 0, 0);

  let startIndex = myChart.data.labels.findIndex(label => {
    const labelTime = new Date(label).getTime();
    return labelTime >= startDate;
  });
  startIndex = startIndex === -1 ? 0 : startIndex;

  myChart.options.scales.x = {
    ...myChart.options.scales.x,
    min: startIndex,
    max: myChart.data.labels.length - 1,
  };
  myChart.options.plugins.zoom.limits = {
    x: {
      minRange: 3,
    }
  };
  myChart.update();

  updateDataRangeText(chartState.currentRange.start, chartState.currentRange.limitRange.end);
});
tendencyWatchBtn.addEventListener('click', async (e) => {
  if (e.currentTarget.checked && watchLabelColorBox.classList.contains('right')) return;
  e.currentTarget.checked = true;
  watchLabelColorBox.classList.remove('left');
  watchLabelColorBox.classList.add('right');
  realtimeWatchBtn.nextElementSibling.textContent = '실시간 감시';
  tendencyWatchBtn.nextElementSibling.textContent = '경향 감시 중';
  timeLabel.classList.remove('disable');
  excelDownloadBtn.parentElement.style.display = 'flex';

  chartState.isRealtime = false;
  chartToolTipStatus.onLableClick = false;

  myChart.scales.x.options.max = myChart.data.labels.length - 1;
  const { maxLabel } = getMinMaxLabels();
  const hours = typeof currentSelectedValue === 'number' ? currentSelectedValue : parseInt(currentSelectedValue, 10) || 6;
  await updateChartTimeRange(maxLabel, hours);
  myChart.update();
});

let currentSelectedValue = null;

// timeLabel이 존재하는지 확인
if (!timeLabel) {
  console.error('timeLabel element not found');
} else {
  const timeInputs = timeLabel.querySelectorAll('.time label input.visually_hidden');
  console.log('Found time inputs:', timeInputs.length);

  timeInputs.forEach(input => {
    if (input.checked) {
      const key = input.getAttribute('key').toLowerCase();
      currentSelectedValue = parseInt(key.replace('h', ''), 10);
      console.log('Initial currentSelectedValue:', currentSelectedValue);
    }

    // change 이벤트와 click 이벤트 모두 처리
    const handleTimeButtonClick = async (e) => {
      console.log('Time button clicked:', e.currentTarget.getAttribute('key'));

      // 라디오 버튼이므로 checked 상태를 강제로 설정
      if (!e.currentTarget.checked) {
        e.currentTarget.checked = true;
      }

      const prevValue = currentSelectedValue;
      const range = e.currentTarget.getAttribute('key').toLowerCase();
      const hours = parseInt(range.replace('h', ''), 10);

      if (isNaN(hours)) {
        console.error('Invalid hours value:', range);
        return;
      }

      // 같은 값이면 업데이트하지 않음
      if (currentSelectedValue === hours) {
        console.log('Same value, skipping update');
        return;
      }

      // chartState.tendencyTimeRange.end가 없으면 현재 시간을 사용
      let endTime = chartState.tendencyTimeRange?.end;
      if (!endTime) {
        const { maxLabel } = getMinMaxLabels();
        endTime = maxLabel ? new Date(maxLabel) : new Date();
        // chartState.tendencyTimeRange 초기화
        if (!chartState.tendencyTimeRange) {
          chartState.tendencyTimeRange = {};
        }
        chartState.tendencyTimeRange.end = endTime;
        console.log('Initialized tendencyTimeRange.end:', endTime);
      }

      console.log('Updating chart time range:', { endTime, hours });
      const result = await updateChartTimeRange(endTime, hours);
      if (result === false) {
        console.error('Failed to update chart time range');
        // 이전 값 복원: key 속성은 대문자 H를 사용하므로 대문자로 변환
        const prevKey = prevValue ? `${prevValue}H` : '6H';
        const prevInput = timeLabel.querySelector(`input[key="${prevKey}"]`);
        if (prevInput) {
          prevInput.checked = true;
          currentSelectedValue = prevValue;
        }
      } else {
        currentSelectedValue = hours;
        // 다른 라디오 버튼의 checked 상태 업데이트
        timeInputs.forEach(otherInput => {
          if (otherInput !== e.currentTarget) {
            otherInput.checked = false;
          }
        });
        myChart.update();
        console.log('Chart updated successfully');
      }
    };

    input.addEventListener('change', handleTimeButtonClick);
    // label 요소에도 click 이벤트 추가 (라디오 버튼 클릭 시)
    const label = input.closest('label');
    if (label) {
      label.addEventListener('click', (e) => {
        console.log('Label clicked:', label.textContent.trim());
        // 라디오 버튼이 아닌 label을 클릭한 경우
        if (e.target !== input && e.target !== label.querySelector('.box')) {
          input.checked = true;
          // change 이벤트를 수동으로 트리거
          const changeEvent = new Event('change', { bubbles: true });
          input.dispatchEvent(changeEvent);
        }
      });

      // .box 요소 클릭 시에도 처리
      const box = label.querySelector('.box');
      if (box) {
        box.addEventListener('click', (e) => {
          console.log('Box clicked:', box.textContent.trim());
          e.stopPropagation();
          input.checked = true;
          // change 이벤트를 수동으로 트리거
          const changeEvent = new Event('change', { bubbles: true });
          input.dispatchEvent(changeEvent);
        });
      }
    }
  });
}

const directionArea = timeLabel.querySelector('.direction');
const directionDate = directionArea.querySelector('.date');
directionArea.querySelector('.arrow.left_arrow').addEventListener('click', async (e) => {
  if (!(chartState.tendencyTimeRange.start && chartState.tendencyTimeRange.end)) return;
  if (chartState.isLoading) return;
  const hours = typeof currentSelectedValue === 'number' ? currentSelectedValue : parseInt(currentSelectedValue, 10) || 6;
  let start = chartState.tendencyTimeRange.start - hours * 60 * 60 * 1000;
  const end = chartState.tendencyTimeRange.end - hours * 60 * 60 * 1000;

  if (end < chartState.currentRange.limitRange.start) return;
  if (start < chartState.currentRange.limitRange.start)
    start = chartState.currentRange.limitRange.start;

  chartToolTipStatus.onLableClick = false;

  await updateChartTimeRange(new Date(end), hours);
  myChart.update();
});
directionArea.querySelector('.arrow.right_arrow').addEventListener('click', async (e) => {
  if (!(chartState.tendencyTimeRange.start && chartState.tendencyTimeRange.end)) return;
  if (chartState.isLoading) return;
  const hours = typeof currentSelectedValue === 'number' ? currentSelectedValue : parseInt(currentSelectedValue, 10) || 6;
  const start = chartState.tendencyTimeRange.start - (- hours * 60 * 60 * 1000);
  let end = chartState.tendencyTimeRange.end - (- hours * 60 * 60 * 1000);

  if (start > chartState.currentRange.limitRange.end) return;
  if (end > chartState.currentRange.limitRange.end)
    end = chartState.currentRange.limitRange.end;

  chartToolTipStatus.onLableClick = false;

  await updateChartTimeRange(new Date(end), hours);
  myChart.update();
});
const updateChartAspectRatio = () => {
  const rect = myChartEle.getBoundingClientRect();
  const renderedWidth = rect.width;
  const renderedHeight = rect.height;
  const intWidth = Math.round(renderedWidth);
  const intHeight = Math.round(renderedHeight);
  myChart.options.aspectRatio = intWidth / intHeight;
  myChart.update();
};
fulScreenBtn.addEventListener('click', (e) => {
  document.querySelector('.page_name.dashboard_view').classList.toggle('full');
  updateChartAspectRatio();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' || e.key === 'Esc') {
    document.querySelector('.page_name.dashboard_view').classList.remove('full');
    updateChartAspectRatio();
  }
});
const debouncedUpdate = debounce(updateChartAspectRatio);
window.addEventListener('resize', debouncedUpdate);
updateChartAspectRatio();

excelDownloadBtn.addEventListener('click', (e) => {
  if (!chartState?.tendencyTimeRange?.start || !chartState?.tendencyTimeRange?.end) {
    alert('다운로드 가능한 데이터가 현재 존재하지 않습니다. 잠시 후 다시 시도해 주세요.');
    return;
  }
  if (!confirm('장치 데이터 목록을 다운로드하시겠습니까?')) return;

  const startQuery = chartState.tendencyTimeRange.start.toISOString();
  const endQuery = chartState.tendencyTimeRange.end.toISOString();
  const url = `/api/devices/SWF/${srn}/AIDI?mode=download&format=xlsx&start=${startQuery}&end=${endQuery}`;
  const method = 'GET';

  authenticatedFetch(url, {
    method,
  })
    .then(async (response) => {
      if (!response.ok)
        throw new Error(JSON.stringify(await response.json()));

      const disposition = response.headers.get('Content-Disposition');
      let fileName = 'downloaded_file';
      if (disposition && disposition.indexOf('filename=') !== -1) {
        const matches = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
        if (matches != null && matches[1]) {
          fileName = decodeURIComponent(matches[1].replace(/['"]/g, ''));
        }
      }
      return response.blob().then(blob => ({ blob, fileName }));
    })
    .then(obj => {
      const url = window.URL.createObjectURL(obj.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = obj.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    })
    .catch(err => {
      console.error(err);
      alert('엑셀 다운로드 처리 중 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터에 문의해 주세요.');
    });
});

const updateDataRangeText = (startDate, endDate) => {
  const formatDate = (date) => {
    const year = date.getFullYear().toString().slice(2);
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');

    return `${year}/${month}/${day} ${hours}:${minutes}:${seconds}`;
  };

  // const start = formatDate(startDate);
  // const end = formatDate(endDate);

  // directionDate.querySelector('.front').textContent = start;
  // directionDate.querySelector('.back').textContent = end;
  directionDate.querySelector('.front').textContent = formatDate(chartToolTipStatus.date);
  directionDate.querySelector('.back').textContent = '';
  directionDate.querySelector('i').textContent = '';
};

const updateChartTimeRange = async (end, hours) => {
  if (chartState.isLoading) {
    console.warn('Chart is already loading, skipping update');
    return false;
  }
  chartState.isLoading = true;

  // hours를 숫자로 변환
  const hoursNum = typeof hours === 'number' ? hours : parseInt(hours, 10);
  if (isNaN(hoursNum)) {
    console.error('Invalid hours value in updateChartTimeRange:', hours);
    chartState.isLoading = false;
    return false;
  }

  console.log('updateChartTimeRange called:', { end, hours, hoursNum, labelsLength: myChart.data.labels?.length });

  // 로딩 상태 표시
  myChart.data.datasets.forEach(dataset => {
    dataset.borderColor = dataset.backgroundColor + '80';
  });
  myChart.update('none');

  const start = new Date(end - hoursNum * 60 * 60 * 1000);

  if (start < chartState.currentRange.start) {
    const minDate = new Date(start);
    minDate.setDate(minDate.getDate() - BEFORE_DAY);
    minDate.setHours(0, 0, 0, 0);

    // minDate가 chartState.currentRange.start보다 작거나 같아야 함
    const fetchStart = minDate < chartState.currentRange.start ? minDate : chartState.currentRange.start;
    const fetchEnd = chartState.currentRange.start;

    // fetchStart가 fetchEnd보다 작은지 확인
    if (fetchStart >= fetchEnd) {
      console.warn('Invalid fetch range, skipping data fetch:', {
        fetchStart,
        fetchEnd,
        minDate,
        currentRangeStart: chartState.currentRange.start,
        calculatedStart: start
      });
    } else {
      try {
        // 새로운 데이터 가져오기
        const newData = await fetchChartData(
          fetchStart,
          fetchEnd
        );

        if (newData && newData.length) {
          // 시간순 정렬
          newData.sort((a, b) => new Date(a.lt) - new Date(b.lt));

          // 새 데이터 추가
          let updated = false;
          for (const data of newData) {
            if (addDataToChart(data)) {
              updated = true;
            }
          }

          if (updated) {
            // 데이터 범위 업데이트
            chartState.currentRange.start = minDate;
            myChart.update();
          }
        }
      } catch (error) {
        console.error('과거 데이터 로드 실패:', error);
        // 에러가 발생해도 계속 진행 (기존 데이터로 표시)
      }
    }
  }

  // myChart.data.labels가 비어있거나 없으면 실패
  if (!myChart.data.labels || myChart.data.labels.length === 0) {
    console.error('Chart labels are empty');
    chartState.isLoading = false;
    return false;
  }

  let startIndex = myChart.data.labels.findIndex(label => {
    const labelTime = new Date(label).getTime();
    return labelTime >= start;
  });
  let endIndex = myChart.data.labels.findIndex(label => {
    const labelTime = new Date(label).getTime();
    return labelTime > end;
  });
  startIndex = startIndex === -1 ? 0 : startIndex;
  endIndex = endIndex === -1 ? myChart.data.labels.length - 1 : endIndex;

  // startIndex와 endIndex가 유효한지 확인
  if (startIndex < 0 || endIndex < 0 || startIndex > endIndex) {
    console.error('Invalid index range:', { startIndex, endIndex, labelsLength: myChart.data.labels.length });
    chartState.isLoading = false;
    return false;
  }

  myChart.options.scales.x = {
    ...myChart.options.scales.x,
    min: startIndex,
    max: endIndex,
  };

  myChart.options.plugins.zoom.limits = {
    x: {
      min: startIndex,
      max: endIndex
    },
  };

  chartState.tendencyTimeRange.start = start;
  chartState.tendencyTimeRange.end = end;

  updateDataRangeText(start, end);
  normalizeTrendData(startIndex, endIndex);

  // endIndex가 유효한지 확인
  if (endIndex >= 0 && endIndex < myChart.data.labels.length) {
    showTooltipAtIndex(endIndex);
  }

  // 차트 스타일 복구
  myChart.data.datasets.forEach((dataset, index) => {
    dataset.borderColor = dataset.backgroundColor;
  });
  chartState.isLoading = false;
  return true;
};










try {
  // 초기 데이터 로드
  let initialData = await fetchChartData(
    chartState.currentRange.start,
    chartState.currentRange.end
  );

  // 데이터가 없고 API 응답에 limitRange가 있는 경우
  if (!initialData.length && chartState.currentRange.limitRange.end) {
    try {
      const endDate = new Date(chartState.currentRange.limitRange.end);
      const startDate = new Date(endDate);
      startDate.setDate(endDate.getDate() - 2); // 이전 2일간의 데이터
      startDate.setHours(0, 0, 0, 0);

      initialData = await fetchChartData(startDate, endDate);

      // 마지막 데이터 범위로 조회 성공시 차트 상태 업데이트
      if (initialData.length) {
        chartState.currentRange.start = startDate;
        chartState.currentRange.end = endDate;
        updateDataRangeText(startDate, chartState.currentRange.limitRange.end);
      }
    } catch (retryError) {
      console.warn('마지막 데이터 범위 조회 실패:', retryError);
    }
  }

  if (initialData.length) {
    initialData.sort((a, b) => new Date(a.dt) - new Date(b.dt));

    let updated = false;
    for (const data of initialData) {
      if (addDataToChart(data)) {
        renormalizeAllData();
        updated = true;
      }
    }

    if (updated) {
      myChart.update();
      btnLabelUpdate();
    }

    updateDataRangeText(chartState.currentRange.start, chartState.currentRange.limitRange.end);
  }
} catch (error) {
  console.error('차트 초기화 실패:', error);
  alert('데이터 로드 중 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터에 문의해 주세요.');
}
