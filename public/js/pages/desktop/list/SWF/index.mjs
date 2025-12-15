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

const srn = getDesktopDeviceSrnByUrl();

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

const PIPE_HEATER_HTML = `<img src="/images/desktop/icon_orange_up.svg" alt="" title="히터 작동 중" aria-label="히터 작동 중">`;
const PIPE_FAN_HTML = `<img src="/images/desktop/icon_blue_down.svg" alt="" title="팬 작동 중" aria-label="팬 작동 중">`;
const PIPE_NONE_HTML = `<img src="/images/desktop/icon_gray_mid.svg" alt="" title="팬/히터 작동 안함" aria-label="팬/히터 작동 안함">`;

const SETTING_LAYER_POPOUP_TEMPLATE = document.getElementById('setting-layer-popup-template').cloneNode(true);

const AI_CACHE = {};
const AO_CACHE = {};
const DI_CACHE = {};
const DO_CACHE = {};
const INFO_CACHE = {};


const operationStateELe = dashboardView.querySelector(`[key="operation_state"]`);
let operationCheckTimer = null;
const checkOperationTime = () => {
  if (operationCheckTimer) clearInterval(operationCheckTimer);

  operationCheckTimer = setInterval(
    () => {
      let isOn = false;
      if (INFO_CACHE.operation_start_time && INFO_CACHE.operation_end_time) {
        const now = new Date();
        const currentMinutes = now.getHours() * 60 + now.getMinutes();

        const startHour = parseInt(INFO_CACHE.operation_start_time.substring(0, 2));
        const startMin = parseInt(INFO_CACHE.operation_start_time.substring(2, 4));
        const startMinutes = startHour * 60 + startMin;
        const endHour = parseInt(INFO_CACHE.operation_end_time.substring(0, 2));
        const endMin = parseInt(INFO_CACHE.operation_end_time.substring(2, 4));
        const endMinutes = endHour * 60 + endMin;

        if (currentMinutes >= startMinutes && currentMinutes < endMinutes) isOn = true;
      }

      if (isOn) {
        operationStateELe.classList.add('on');
      }
      else {
        operationStateELe.classList.remove('on');
      }
    },
    2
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

const checkLongtimeAgo = () => {
  const aiDt = getAiDt(dashboardView);
  const diDt = getDiDt(dashboardView);

  const before2Hour = getDateBefore2Hour();

  if (aiDt < before2Hour && diDt < before2Hour) {
    dashboardView.querySelector(`[key="i5_comm_stts"].line`).classList.add('problem');
    dashboardView.querySelector(`[key="plc_comm_stts"].line`).classList.add('problem');
  }
  else {
    dashboardView.querySelector(`[key="i5_comm_stts"].line`).classList.remove('problem');
    dashboardView.querySelector(`[key="plc_comm_stts"].line`).classList.remove('problem');
  }
};

// 장치 구독
socket.on("connect", () => {
  socket.emit("subToDevice", { srn, tdType });
});

// 요청에 대한 응답: 성공
socket.on("success", (data) => {
  if (data.event === 'subToDevice') {
    socket.emit("requestData", { srn, tdType });

  }
  console.log('socket response succes', data);
});

// 요청에 대한 응답: 실패
socket.on("error", (data) => {
  console.error("socket response error", data.code);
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
  const parsedDt = parseDt(dt);
  if (parsedDt <= getAiDt(dashboardView)) return false;
  setAiDt(dashboardView, parsedDt.getTime());

  if (data === null) {
    alert('장치로부터 잘못된 형식의 아날로그 입력을 수신 받아 표시할 수 없는 데이터가 존재합니다.');
    return false;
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
    for (const mainElement of [dashboardView, SETTING_LAYER_POPOUP_TEMPLATE]) {
      const targetElements = mainElement.querySelectorAll(`[key="${key}"].num, [key="${key}"].val`);
      for (const targetElement of targetElements) {
        if (isValid(value)) {
          const roundedValue = Number(value.toFixed(fixed));
          targetElement.textContent = getFormatter(fixed).format(roundedValue);
        } else {
          targetElement.textContent = '--';
        }
      }
    }
  };

  updateValue('i5_tu_val', data.i5_tu_val, 3);  // 탁도
  updateValue('i5_cl_val', data.i5_cl_val, 3);  // 잔류염소
  updateValue('i5_ph_val', data.i5_ph_val, 3);  // 수소이온
  updateValue('i5_ec_val', data.i5_ec_val);     // 전기전도도
  updateValue('i5_water_temp_val', data.i5_water_temp_val); // 수온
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
  updateValue('food_poison_index', data.food_poison_index, 2);

  const drikingWaterQualityResultElement = dashboardView.querySelector(`[key=driking_water_quality_result]"`);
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

  virusInactivationRateEle = dashboardView.querySelector(`[key="virus_inactivation_rate"]`);
  if (virusInactivationRateEle) {
    const directEle = virusInactivationRateEle.querySelector('img.direct');
    const valEle = virusInactivationRateEle.querySelector('div.val');
    valEle.textContent = getFormatter(1).format(Number(data.virus_inactivation_rate.toFixed(1)))
    if (data.virus_inactivation_rate >= 1) {
      directEle.classList = `direct type01`;
      directEle.src = '/images/mobile/blue_direct.svg';
    }
    else {
      directEle.classList = `direct type02`;
      directEle.src = '/images/mobile/red_direct.svg';
    }

    foodPoisonLevelEle = dashboardView.querySelector(`img[key="food_poison_level"]`);
    if (foodPoisonLevelEle) {
      if (data.virus_inactivation_rate === 0) {
        foodPoisonLevelEle.classList = 'direct type01';
        foodPoisonLevelEle.src = '/images/mobile/blue_direct.svg';
      }
      if (data.virus_inactivation_rate === 1) {
        foodPoisonLevelEle.classList = 'direct type02';
        foodPoisonLevelEle.src = '/images/mobile/green_direct.svg';
      }
      if (data.virus_inactivation_rate === 2) {
        foodPoisonLevelEle.classList = 'direct type03';
        foodPoisonLevelEle.src = '/images/mobile/orange_direct.svg';
      }
      if (data.virus_inactivation_rate === 3) {
        foodPoisonLevelEle.classList = 'direct type04';
        foodPoisonLevelEle.src = '/images/mobile/red_direct.svg';
      }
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
      // alert('"새로고침" 명령을 올바르게 실행하였습니다.');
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
  const parsedDt = parseDt(dt);
  if (parsedDt <= getDiDt(dashboardView)) return false;
  setDiDt(dashboardView, parsedDt.getTime());

  if (data === null) {
    alert('장치로부터 잘못된 형식의 아날로그 입력을 수신 받아 표시할 수 없는 데이터가 존재합니다.');
    return false;
  }

  const updateCleaner = (key, value) => {
    for (const mainElement of [dashboardView, SETTING_LAYER_POPOUP_TEMPLATE]) {
      const targetElements = mainElement.querySelectorAll(`[key="${key}"].state`);
      for (const targetElement of targetElements) {
        const titleEle = targetElement.previousElementSibling;
        const button = targetElement.querySelector('button');
        if (titleEle && button && !isLoadedData.di) {
          targetElement.classList.remove('ing');
          button.disabled = false;
          if (value) {
            button.nextCleaning = 'stop';
            button.textContent = '세정중지';
            button.title = `${titleEle.textContent} 종료하기`;
            button.setAttribute('aria-label', `${titleEle.textContent} 종료 실행 버튼`);
          }
          else {
            button.nextCleaning = 'start';
            button.textContent = '세정시작';
            button.title = `${titleEle.textContent} 종료하기`;
            button.setAttribute('aria-label', `${titleEle.textContent} 종료 실행 버튼`);
          }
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

  // 유량
  const i5_sample_water_stts = dashboardView.querySelector('[key="i5_sample_water_stts"].cnter_text');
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
  updateCleaner('i5_tu_cleaning_stts', data.i5_tu_cleaning_stts);
  // 잔류염소세정
  updateCleaner('i5_cl_cleaning_stts', data.i5_cl_cleaning_stts);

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
   * 
   * @param {Object} data 
   * @param {number} data.operation_start_time
   * @param {number} data.operation_end_time
   * @param {string} dt
   */
const updateInfoData = (data, dt) => {
  const parsedDt = parseDt(dt);
  if (parsedDt <= getInfoDt(dashboardView)) return false;
  setInfoDt(dashboardView, parsedDt.getTime());

  if (data === null) {
    openFailPop('장치로부터 잘못된 형식의 디지털 입력을 수신 받아 표시할 수 없는 데이터가 존재합니다.');
    return false;
  }

  const updateTime = (key, value) => {
    const targetElement = dashboardView.querySelector(`span[key="${key}"]`);
    if (targetElement) {
      if (typeof value === 'string' && value.length === 4) {
        targetElement.textContent = `${value[0]}${value[1]}:${value[2]}${value[3]}`;
      } else {
        targetElement.textContent = '--:--';
      }
    }
    const hhTargetElement = SETTING_LAYER_POPOUP_TEMPLATE.querySelector(`input[key="${key}_hh"]`);
    if (hhTargetElement) {
      if (typeof value === 'string' && value.length === 4) {
        hhTargetElement.value = Number(`${value[0]}${value[1]}`);
      } else {
        hhTargetElement.textContent = '';
      }
    }

    const mmTargetElement = SETTING_LAYER_POPOUP_TEMPLATE.querySelector(`input[key="${key}_mm"]`);
    if (mmTargetElement) {
      if (typeof value === 'string' && value.length === 4) {
        mmTargetElement.value = Number(`${value[2]}${value[3]}`);
      } else {
        mmTargetElement.textContent = '';
      }
    }

  };

  updateTime(`operation_start_time`, data.operation_start_time);
  updateTime(`operation_end_time`, data.operation_end_time);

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
  if (data.event === TargetDataType.SWF.AI) {
    updateAnalogData(data.data, data.dt);
    isLoadedData.ai = true;
  }
  else if (data.event === TargetDataType.SWF.AO) {
    updateAnalogOutputData(data.data, data.dt);
    isLoadedData.ao = true;
  }
  else if (data.event === TargetDataType.SWF.DI) {
    updateDigitalData(data.data, data.dt);
    isLoadedData.di = true;
  }
  else if (data.event === TargetDataType.SWF.INFO) {
    updateInfoData(data.data, data.dt);
    isLoadedData.info = true;
  }
  else if (data.event && data.event.startsWith(TargetDataType.SWF.INFO_REQUEST)) {
    if (!data.event.endsWith('/result')) return;

    const requestTime = data.event.split('/')[2];
    const actions = loadingState[requestTime];
    if (actions) {
      if (actions.timeoutId) clearTimeout(actions.timeoutId);
      if (data.data === 'success') actions.okAction();
      else {
        const actionName = actions.restoreAction();
        alert(actionName + ' 요청 처리 중 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.');
      }
    }
  }
  else {
    if (!data.localEvent)
      console.error('Receipt of device data in an unexpected format :', data);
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
        loadingState[data.data.request_time] = {
          okAction,
          restoreAction,
          timeoutId: setTimeout(() => {
            if (loadingState[data.data.request_time]) {
              const name = restoreAction ? restoreAction() : '';
              alert(`수신이 지연되어 ${name}명령의 실행여부를 확인할 수 없습니다.`);
            }
          }, 10000),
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
      const head = e.getAttribute('key');
      const base = `_cleaning_auto_set`;

      AO[head.slice(0, 2) + base] = e.classList.contains('on') ? 1 : 0;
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
  popup.orgOpData = parsePopupDataForOperSetting(popup);

  const tab = popup.querySelector('.tab_con.con01');
  const item1 = tab.querySelector('.item.item01');;
  item1.querySelectorAll('li[key]').forEach(element => {
    const button = element.querySelector('button[type="button"]');
    button.addEventListener('click', (event) => {
      element.classList.toggle('on');
    });
  });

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
      isINFOSuccess: isDOChanged ? false : true,
    };

    const okAction = () => {
      if (state.isAOSuccess && state.isDOSuccess) {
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
      await outputRequest(
        "INFO",
        doBody,
        () => {
          state.isDOSuccess = true;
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
  tab.querySelectorAll('input[key][type="number"]').forEach(e => {
    AO[e.getAttribute('key')] = Number(e.value);
  });

  return { AO, DO, INFO };
};

const adjustPopupPhaseEvent = (popup) => {
  popup.orgPhData = parsePopupDataForPhaseSetting(popup);

  const tab = popup.querySelector('.tab_con.con02');

  const saveBtn = tab.querySelector('.save_btn button[type=submit]');
  saveBtn && saveBtn.addEventListener('click', async (e) => {
    const newData = parsePopupDataForPhaseSetting(popup);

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
      isINFOSuccess: isDOChanged ? false : true,
    };

    const okAction = () => {
      if (state.isAOSuccess && state.isDOSuccess) {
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
      await outputRequest(
        "INFO",
        doBody,
        () => {
          state.isDOSuccess = true;
          okAction();
        },
        restoreAction
      );
    }
  });
};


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

  // DO.em_closing_enable_ctrl = tab.querySelector('input[key="em_closure_sel_stts"]').checked;

  return { AO, DO, INFO };
};

const adjustPopupForceeEvent = (popup) => {
  popup.orgFoData = parsePopupDataForForceSetting(popup);

  const tab = popup.querySelector('.tab_con.con03');

  const saveBtn = tab.querySelector('.save_btn button[type=submit]');
  saveBtn && saveBtn.addEventListener('click', async (e) => {
    const newData = parsePopupDataForForceSetting(popup);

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
      isINFOSuccess: isDOChanged ? false : true,
    };

    const okAction = () => {
      if (state.isAOSuccess && state.isDOSuccess) {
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
      await outputRequest(
        "INFO",
        doBody,
        () => {
          state.isDOSuccess = true;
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
      'driking_water_quality_result', 'virus_inactivation_rate', 'food_poison_level'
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
          high_value: data.hihi_value ?? 0,
          low_value: data.hihi_value ?? 0,
          lolo_value: data.hihi_value ?? 0,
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
            high_value="${newData.hihi_value}" 
            low_value="${newData.hihi_value}" 
            lolo_value="${newData.hihi_value}"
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
    "hihi-value": () => AO_CACHE.ph_hith_set,
    "high-value": () => AO_CACHE.ph_hith_set,
    "low-value": () => AO_CACHE.ph_loth_set,
    "lolo-value": () => AO_CACHE.ph_loth_set,
  },
  i5_cl_val: {
    "hihi-value": () => AO_CACHE.cl_th_set,
    "high-value": () => AO_CACHE.cl_th_set,
    "low-value": () => AO_CACHE.cl_th_set,
    "lolo-value": () => AO_CACHE.cl_th_set,
  },
  i5_tu_val: {
    "hihi-value": () => AO_CACHE.tu_th_set,
    "high-value": () => AO_CACHE.tu_th_set,
    "low-value": () => AO_CACHE.tu_th_set,
    "lolo-value": () => AO_CACHE.tu_th_set,
  },
  i5_ec_val: {
    "hihi-value": () => AO_CACHE.ec_hith_set,
    "high-value": () => AO_CACHE.ec_hith_set,
    "low-value": () => AO_CACHE.ec_loth_set,
    "lolo-value": () => AO_CACHE.ec_loth_set,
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
  if (start < chartState.currentRange.limitRange.start) {
    console.log('데이터 조회 기간 제한을 초과했습니다.');
    start = chartState.currentRange.limitRange.start;
    // return [];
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
      disinfection_ct: undefined,
      food_poison_level: undefined,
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
        Object.keys(analogData).forEach(key => {
          if (key !== 'dt' && analogData[key] !== undefined) {
            Object.assign(previousValues, analogData[key]);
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
  disinfection_ct: { min: Infinity, max: -Infinity },
  food_poison_level: { min: Infinity, max: -Infinity },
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
            if (tooltipItem.datasetIndex === 6) value = originalData.disinfection_ct;
            if (tooltipItem.datasetIndex === 7) value = originalData.food_poison_level;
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
              6: 'disinfection_ct',
              7: 'food_poison_level',
              8: 'daily_saved_carbon_amount',
              9: 'daily_cold_water_amount',
              10: 'daily_hot_water_amount',
              11: 'daily_user_count',
              12: 'i5_sample_water_stts',
              13: 'i5_tu_cleaning_stts',
              14: 'i5_cl_cleaning_stts',
            };

            document.querySelector(`label[key=${buttons[tooltipItem.datasetIndex]}] .val`).innerText = value;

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
    document.querySelector('label[key=flowmeter_inst_val] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].flowmeter_inst_val;
    document.querySelector('label[key=disinfection_ct] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].disinfection_ct;
    document.querySelector('label[key=food_poison_level] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].food_poison_level;
    document.querySelector('label[key=daily_saved_carbon_amount] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].daily_saved_carbon_amount;
    document.querySelector('label[key=daily_cold_water_amount] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].daily_cold_water_amount;
    document.querySelector('label[key=daily_hot_water_amount] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].daily_hot_water_amount;
    document.querySelector('label[key=daily_user_count] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].daily_user_count;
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
document.querySelector('label[key=disinfection_ct] input').addEventListener('change', btnEventGenerator(6));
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
  disinfection_ct: undefined,
  food_poison_level: undefined,
  daily_saved_carbon_amount: undefined,
  daily_cold_water_amount: undefined,
  daily_hot_water_amount: undefined,
  daily_user_count: undefined,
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
  // 이전 값으로 빈 데이터 채우기
  Object.keys(previousChartValues).forEach(key => {
    if (data[key] === undefined) {
      data[key] = previousChartValues[key];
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
  await updateChartTimeRange(maxLabel, currentSelectedValue);
  myChart.update();
});

let currentSelectedValue = null;
timeLabel.querySelectorAll('.time label input.visually_hidden').forEach(input => {
  if (input.checked)
    currentSelectedValue = input.getAttribute('key').toLowerCase().replace('h', '');

  input.addEventListener('change', async (e) => {
    if (!e.currentTarget.checked) return;

    const prevValue = currentSelectedValue;
    const range = e.currentTarget.getAttribute('key').toLowerCase();
    const hours = range.replace('h', '');

    if (!chartState.tendencyTimeRange.end) return;
    const result = await updateChartTimeRange(chartState.tendencyTimeRange.end, hours);
    if (result === false) {
      const prevInput = timeLabel.querySelector(`input[key="${prevValue}H"]`);
      if (prevInput) {
        prevInput.checked = true;
        currentSelectedValue = prevValue;
      }
    } else {
      currentSelectedValue = hours;
      myChart.update();
    }
  });
});

const directionArea = timeLabel.querySelector('.direction');
const directionDate = directionArea.querySelector('.date');
directionArea.querySelector('.arrow.left_arrow').addEventListener('click', async (e) => {
  if (!(chartState.tendencyTimeRange.start && chartState.tendencyTimeRange.end)) return;
  if (chartState.isLoading) return;
  let start = chartState.tendencyTimeRange.start - currentSelectedValue * 60 * 60 * 1000;
  const end = chartState.tendencyTimeRange.end - currentSelectedValue * 60 * 60 * 1000;

  if (end < chartState.currentRange.limitRange.start) return;
  if (start < chartState.currentRange.limitRange.start)
    start = chartState.currentRange.limitRange.start;

  chartToolTipStatus.onLableClick = false;

  await updateChartTimeRange(new Date(end), currentSelectedValue);
  myChart.update();
});
directionArea.querySelector('.arrow.right_arrow').addEventListener('click', async (e) => {
  if (!(chartState.tendencyTimeRange.start && chartState.tendencyTimeRange.end)) return;
  if (chartState.isLoading) return;
  const start = chartState.tendencyTimeRange.start - (- currentSelectedValue * 60 * 60 * 1000);
  let end = chartState.tendencyTimeRange.end - (- currentSelectedValue * 60 * 60 * 1000);

  if (start > chartState.currentRange.limitRange.end) return;
  if (end > chartState.currentRange.limitRange.end)
    end = chartState.currentRange.limitRange.end;

  chartToolTipStatus.onLableClick = false;

  await updateChartTimeRange(new Date(end), currentSelectedValue);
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
  if (chartState.isLoading) return false;
  chartState.isLoading = true;

  // 로딩 상태 표시
  myChart.data.datasets.forEach(dataset => {
    dataset.borderColor = dataset.backgroundColor + '80';
  });
  myChart.update('none');

  const start = new Date(end - hours * 60 * 60 * 1000);

  if (start < chartState.currentRange.start) {
    const minDate = new Date(start);
    minDate.setDate(minDate.getDate() - BEFORE_DAY);
    minDate.setHours(0, 0, 0, 0);

    try {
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
      return false;
    } finally {

    }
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
  showTooltipAtIndex(endIndex);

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