import "/js/common/firebase.mjs";
import "/js/common/customSelect.mjs";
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
  isValid,
} from "/js/common/socketClient.mjs";

const dashboardView = document.querySelector('.page_name.dashboard_view');

const srn = getDesktopDeviceSrnByUrl();

let currentRemoteID = 0;
const startRemoteBtnDisabled = () => {
  document.querySelector('.in_control.type01').classList.add('disabled');
};
const endRemoteBtnDisabled = (id) => {
  if (id === currentRemoteID)
    document.querySelector('.in_control.type01').classList.remove('disabled');;
};

const tdType = [
  TargetDataType.ADS.DI,
  TargetDataType.ADS.AI,
  TargetDataType.ADS.AO,
];

const isLoadedData = { ai: false, di: false, ao: false };
const loadingState = {};

const PIPE_HEATER_HTML = `<img src="/images/desktop/icon_orange_up.svg" alt="">`;
const PIPE_FAN_HTML = `<img src="/images/desktop/icon_blue_down.svg" alt="">`;
const PIPE_NONE_HTML = `<img src="/images/desktop/icon_gray_mid.svg" alt="">`;

const SETTING_LAYER_OPOUP_TEMPLATE = document.getElementById('setting-layer-popup-template').cloneNode(true);

const AI_CACHE = {};
const AO_CACHE = {};
const DI_CACHE = {};

const getDateBefore2Hour = () => {
  const now = new Date();
  const twoPreviousHours = new Date(now.getTime() - (2 * 60 * 60 * 1000));
  return twoPreviousHours;
};

const checkLongtimeAgo = () => {
  const diDt = getDiDt(dashboardView);

  const before2Hour = getDateBefore2Hour();

  if (diDt < before2Hour) {
    dashboardView.querySelector(`[key="i5_comm_stts"].line`).classList.add('problem');
    dashboardView.querySelector(`[key="plc_comm_stts"].line`).classList.add('problem');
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
    for (const mainElement of [dashboardView, SETTING_LAYER_OPOUP_TEMPLATE]) {
      const targetElements = mainElement.querySelectorAll(`[key="${key}"].num`);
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

  if (addDataToChart({ data, lt: parsedDt.toISOString() }, true)) {
    if (chartState.isRealtime) {
      renormalizeAllData();
      myChart.update();
      btnLabelUpdate();
    }
  }

  Object.assign(AI_CACHE, data);
  return true;
};

/**
 * 세정시작 버튼
 * @param {"i5_tu_cleaning_open_ctrl"|"i5_cl_cleaning_open_ctrl"} key 
 */
const requestCleaning = (key, okAction, restoreAction) => {
  const deviceSrn = getDesktopDeviceSrnByUrl();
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
          tdType: TargetDataType.ADS.INFO_REQUEST,
          detail: `${data.data.request_time}/result`
        });
      }
      else {
        restoreAction && restoreAction();
        if (data.code === 'ERR_SRV_AUTH_018') alert('권한이 없습니다.');
        else alert('실패하였습니다. 잠시 후 다시 시도해주세요.');
      }

    })
    .catch(err => {
      console.error(err);
      restoreAction && restoreAction();
      alert('실패하였습니다. 잠시 후 다시 시도해주세요.');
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
        return `"${titleEle.textContent}-세정종료"`;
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
        return `"${titleEle.textContent}-세정시작"`;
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
      targetElement.textContent = isValid(value) && value.toFixed(fixed) || '--';
    }
  };

  updateValue('ctrlbox_fan_temp_set', data.ctrlbox_fan_temp_set);       // 제어반 팬 온도 설정
  updateValue('ctrlbox_heater_temp_set', data.ctrlbox_heater_temp_set); // 제어반 히터 온도 설정

  const updatePopupValue = (key, value, fixed = 3) => {
    const targetElement = SETTING_LAYER_OPOUP_TEMPLATE.querySelector(`[key=${key}]`);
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
    for (const mainElement of [dashboardView, SETTING_LAYER_OPOUP_TEMPLATE]) {
      const targetElements = mainElement.querySelectorAll(`[key="${key}"].state`);
      for (const targetElement of targetElements) {
        const button = targetElement.querySelector('button');
        if (button && !isLoadedData.di) {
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

  const updateCommStts = (key, value) => {
    for (const mainElement of [dashboardView, SETTING_LAYER_OPOUP_TEMPLATE]) {
      const targetElements = mainElement.querySelectorAll(`[key="${key}"].line`);
      for (const targetElement of targetElements) {
        if (value) targetElement.classList.remove('problem');
        else targetElement.classList.add('problem');
      }
    }
  };

  updateCommStts('plc_comm_stts', data.plc_comm_stts);  // 현장장비 통신상태
  updateCommStts('i5_comm_stts', data.i5_comm_stts);    // 수질계측기 통신상태
  // 연결상태 시간 갱신
  dashboardView.querySelector('[key="di-update-date"]').textContent =
    parsedDt.toISOString().slice(0, 10);
  dashboardView.querySelector('[key="di-update-time"]').textContent =
    parsedDt.toTimeString().slice(0, 8);

  checkLongtimeAgo();

  // 전동밸브 운전 상태
  if (!isLoadedData.di) {
    if (data.evalve_auto_stts) {
      onAutomaticRemoteController();
    }
    else if (data.evalve_manual_stts) {
      const isClose = data.evalve_fclose_stts || data.evalve_closing_stts;
      const isOpen = data.evalve_fopen_stts || data.evalve_opening_stts;
      const isStop = data.evalve_stop_stts;
      onManualRemoteController(isStop, isClose, isOpen);
    }
    else if (data.evalve_step_manual_stts) {
      onGaedoRemoteController();
    }
  }

  // 측정상태 항목
  const updateValue1 = (key, value, state) => {
    for (const mainElement of [dashboardView, SETTING_LAYER_OPOUP_TEMPLATE]) {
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
    for (const mainElement of [dashboardView, SETTING_LAYER_OPOUP_TEMPLATE]) {
      const targetElement = mainElement.querySelector(`input[key="${key}"]`);
      if (targetElement) {
        targetElement.checked = value;
      }
    }
  };

  updateCheckedInput('em_closure_sel_stts', data.em_closure_sel_stts); // 비상닫힘 선택 상태
  updateCheckedInput('time_driving_sel_stts', data.time_driving_sel_stts); // 시간운전 선택 상태

  if (addDataToChart({ data, lt: parsedDt.toISOString() }, true)) {
    if (chartState.isRealtime) {
      renormalizeAllData();
      myChart.update();
      btnLabelUpdate();
    }
  }

  // 캐쉬 갱신
  Object.assign(DI_CACHE, data);
  return true;
};

const remoteControlAutomaticBtn = document.getElementById('remote-control-automatic-btn');
const remoteControlManualBtn = document.getElementById('remote-control-manual-btn');
const remoteControlGaedoBtn = document.getElementById('remote-control-gaedo-btn');
const remoteControlAutomatic = document.getElementById('remote-control-automatic');
const remoteControlManual = document.getElementById('remote-control-manual');
const remoteControlManualOpen = document.getElementById('remote-control-manual-open');
const remoteControlManualStop = document.getElementById('remote-control-manual-stop');
const remoteControlManualClose = document.getElementById('remote-control-manual-close');
const remoteControlGaedo = document.getElementById('remote-control-gaedo');
const remoteControlGaedoApplyValue = document.getElementById('remote-control-gaedo-apply-value');
const remoteControlGaedoApplyBtn = document.getElementById('remote-control-gaedo-apply-btn');
// const deviceRemoteRebootBtn = document.getElementById('device-remote-reboot-btn');
const resetRemoteController = () => {
  remoteControlAutomaticBtn.classList.remove('active');
  remoteControlManualBtn.classList.remove('active');
  remoteControlGaedoBtn.classList.remove('active');

  remoteControlAutomatic.style.display = 'none';
  remoteControlManual.style.display = 'none';
  remoteControlGaedo.style.display = 'none';

  resetManualRemoteController();
};

const onAutomaticRemoteController = () => {
  resetRemoteController();
  remoteControlAutomaticBtn.classList.add('active');
  remoteControlAutomatic.style.display = 'flex';
};

const onManualRemoteController = (stop, close, open) => {
  resetRemoteController();
  resetManualRemoteController();
  remoteControlManualBtn.classList.add('active');
  remoteControlManual.style.display = 'block';

  if (stop) {
    remoteControlManualStop.classList.add('active');
  }
  else if (close) {
    remoteControlManualClose.classList.add('active');
  }
  else if (open) {
    remoteControlManualOpen.classList.add('active');
  }
};
const resetManualRemoteController = () => {
  remoteControlManualOpen.classList.remove('active');
  remoteControlManualStop.classList.remove('active');
  remoteControlManualClose.classList.remove('active');
};

const onGaedoRemoteController = () => {
  resetRemoteController();
  remoteControlGaedoBtn.classList.add('active');
  remoteControlGaedo.style.display = 'block';
  const manual_openrate_set = dashboardView.querySelector('input[key="manual_openrate_set"]');
  if (manual_openrate_set) {
    manual_openrate_set.value = AO_CACHE.manual_openrate_set;
  }
};

remoteControlAutomaticBtn.addEventListener("click", async (e) => {
  e.preventDefault();
  if (remoteControlAutomaticBtn.classList.contains('active')) return;
  if (!confirm('제어명령을 실행하시겠습니까?')) return;

  const loadingId = ++currentRemoteID;
  startRemoteBtnDisabled('요청을 전송 중 입니다.', '닫기');
  const okAction = () => {
    onAutomaticRemoteController();
    endRemoteBtnDisabled(loadingId);
  };
  requestValve('evalve_auto_ctrl', okAction, () => endRemoteBtnDisabled(loadingId));
});
remoteControlManualBtn.addEventListener("click", async (e) => {
  e.preventDefault();
  if (remoteControlManualBtn.classList.contains('active')) return;
  if (!confirm('제어명령을 실행하시겠습니까?')) return;

  const loadingId = ++currentRemoteID;
  startRemoteBtnDisabled('요청을 전송 중 입니다.', '닫기');
  const okAction = () => {
    const isClose = DI_CACHE.evalve_fclose_stts || DI_CACHE.evalve_closing_stts;
    const isOpen = DI_CACHE.evalve_fopen_stts || DI_CACHE.evalve_opening_stts;
    const isStop = DI_CACHE.evalve_stop_stts;
    onManualRemoteController(isStop, isClose, isOpen);
    endRemoteBtnDisabled(loadingId);
  };
  requestValve('evalve_manual_ctrl', okAction, () => endRemoteBtnDisabled(loadingId));
});
remoteControlManualStop.addEventListener('click', async (e) => {
  if (remoteControlManualStop.classList.contains('active')) return;
  if (!confirm('제어명령을 실행하시겠습니까?')) return;

  const loadingId = ++currentRemoteID;
  startRemoteBtnDisabled('요청을 전송 중 입니다.', '닫기');
  const okAction = () => {
    resetManualRemoteController();
    remoteControlManualStop.classList.add('active');
    endRemoteBtnDisabled(loadingId);
  };
  requestValve('evalve_stop_ctrl', okAction, () => endRemoteBtnDisabled(loadingId));
});
remoteControlManualClose.addEventListener('click', async (e) => {
  if (remoteControlManualClose.classList.contains('active')) return;
  if (!confirm('제어명령을 실행하시겠습니까?')) return;

  const loadingId = ++currentRemoteID;
  startRemoteBtnDisabled('요청을 전송 중 입니다.', '닫기');
  const okAction = () => {
    resetManualRemoteController();
    remoteControlManualClose.classList.add('active');
    endRemoteBtnDisabled(loadingId);
  };
  requestValve('evalve_close_ctrl', okAction, () => endRemoteBtnDisabled(loadingId));
});
remoteControlManualOpen.addEventListener('click', async (e) => {
  if (remoteControlManualOpen.classList.contains('active')) return;
  if (!confirm('제어명령을 실행하시겠습니까?')) return;

  const loadingId = ++currentRemoteID;
  startRemoteBtnDisabled('요청을 전송 중 입니다.', '닫기');
  const okAction = () => {
    resetManualRemoteController();
    remoteControlManualOpen.classList.add('active');
    endRemoteBtnDisabled(loadingId);
  };
  requestValve('evalve_open_ctrl', okAction, () => endRemoteBtnDisabled(loadingId));
});
remoteControlGaedoBtn.addEventListener("click", async (e) => {
  e.preventDefault();
  if (remoteControlGaedoBtn.classList.contains('active')) return;
  if (!confirm('제어명령을 실행하시겠습니까?')) return;

  const loadingId = ++currentRemoteID;
  startRemoteBtnDisabled('요청을 전송 중 입니다.', '닫기');
  const okAction = () => {
    onGaedoRemoteController();
    endRemoteBtnDisabled(loadingId);
  };
  requestValve('evalve_step_manual_ctrl', okAction, () => endRemoteBtnDisabled(loadingId));
});
remoteControlGaedoApplyBtn.addEventListener("click", async (e) => {
  e.preventDefault();
  if (!confirm('제어명령을 실행하시겠습니까?')) return;

  if (
    !remoteControlGaedoApplyValue.value ||
    remoteControlGaedoApplyValue.value < 0 ||
    remoteControlGaedoApplyValue.value > 100
  ) {
    return alert('개도운전 설정값은 0 이상 100 이하 이여야 합니다.');
  }

  const loadingId = ++currentRemoteID;
  startRemoteBtnDisabled('요청을 전송 중 입니다.', '닫기');
  const okAction = () => {
    const okAction = () => {
      alert('성공적으로 설정 되었습니다.');
      endRemoteBtnDisabled(loadingId);
    };
    requestValve('evalve_step_apply_ctrl', okAction, () => endRemoteBtnDisabled(loadingId));
  };
  requestValveSetting(remoteControlGaedoApplyValue.value, okAction, () => endRemoteBtnDisabled(loadingId));
});

const requestValve = (key, okAction, restoreAction) => {
  // openLoading('요청을 전송 중 입니다.', '닫기');
  const deviceSrn = getDesktopDeviceSrnByUrl();
  const url = `/api/devices/ADS/${deviceSrn}/DO`;
  const method = 'POST';
  const body = {};
  body[key] = true;

  let name = '';
  if (key === 'evalve_auto_ctrl') name = '"자동제어" ';
  else if (key === 'evalve_manual_ctrl') name = '"수동제어" ';
  else if (key === 'evalve_step_manual_ctrl') name = '개도제어" ';
  else if (key === 'evalve_open_ctrl') name = '"열림제어" ';
  else if (key === 'evalve_stop_ctrl') name = '"정지제어" ';
  else if (key === 'evalve_close_ctrl') name = '"닫힘제어" ';
  else if (key === 'evalve_step_apply_ctrl') name = '"게도적용" ';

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
              alert(`${name}작업이 너무 오래 걸려서 로딩을 중단했습니다.`);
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
        if (data.code === 'ERR_SRV_AUTH_018') alert('권한이 없습니다.');
        else alert('실패하였습니다. 잠시 후 다시 시도해주세요.');
      }
    })
    .catch(err => {
      console.error(err);
      restoreAction && restoreAction();
      alert('실패하였습니다. 잠시 후 다시 시도해주세요.');
    });
};

const requestValveSetting = (value, okAction, restoreAction) => {
  // openLoading('요청을 전송 중 입니다.', '닫기');
  const deviceSrn = getDesktopDeviceSrnByUrl();
  const url = `/api/devices/ADS/${deviceSrn}/AO`;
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
              alert(`"개도운전설정값" 작업이 너무 오래 걸려서 로딩을 중단했습니다.`);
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
        if (data.code === 'ERR_SRV_AUTH_018') alert('권한이 없습니다.');
        else alert('실패하였습니다. 잠시 후 다시 시도해주세요.');
      }
    })
    .catch(err => {
      console.error(err);
      restoreAction && restoreAction();
      alert('실패하였습니다. 잠시 후 다시 시도해주세요.');
    });
};

// 구독된 장치에서 새로운 데이터 수신
socket.on("deviceData", (data) => {
  if (data.event === TargetDataType.ADS.AI) {
    updateAnalogData(data.data, data.dt);
    isLoadedData.ai = true;
  }
  else if (data.event === TargetDataType.ADS.AO) {
    updateAnalogOutputData(data.data, data.dt);
    isLoadedData.ao = true;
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
      if (actions.timeoutId) clearTimeout(actions.timeoutId);
      if (data.data === 'success') actions.okAction();
      else {
        const actionName = actions.restoreAction();
        alert(actionName + ' 요청 처리가 실패하였습니다. 잠시 후 다시 시도해 주세요.');
      }
    }
  }
  else {
    if (!data.localEvent)
      console.error('Receipt of device data in an unexpected format :', data);
  }
});

// setting popup
const openSettingPopup = () => {
  const popup = SETTING_LAYER_OPOUP_TEMPLATE.cloneNode(true);
  popup.removeAttribute('id');
  popup.style.display = 'flex';

  popup.querySelector('.close .btn').addEventListener('click', (e) => {
    popup.style.display = 'none';
    popup.remove();
  });

  const tabList = popup.querySelectorAll('.tab_zone .btn');
  const tabConList = popup.querySelectorAll('.bottom_cont .tab_con');
  for (const tabIndex in Object.keys(tabList)) {
    const tab = tabList[tabIndex];
    const tabCon = tabConList[tabIndex];
    tab.addEventListener('click', (e) => {
      if (tab.classList.contains('btn04')) return alert('기능 준비 중 입니다.');
      tabList.forEach(tab => tab.classList.remove('active'));
      tabConList.forEach(tabCon => tabCon.classList.remove('active'));

      tab.classList.add('active');
      tabCon.classList.add('active');
    });

    const saveBtn = tabCon.querySelector('.save_btn button[type=submit]');
    const registBtn = tabCon.querySelector('.divide_bottom button[type=button]');
    saveBtn && saveBtn.addEventListener('click', (e) => {
      alert('기능 준비 중 입니다.');
    });
    registBtn && registBtn.addEventListener('click', (e) => {
      alert('기능 준비 중 입니다.');
    });

    if (tabCon.classList.contains('con01')) {
      const itemList = tabCon.querySelectorAll('.item01 li');
      for (const item of itemList) {
        item.addEventListener('click', (e) => {
          alert('기능 준비 중 입니다.');
        });
      }

      const time_driving_sel_stts = tabCon.querySelector('input[key="time_driving_sel_stts"]');
      time_driving_sel_stts.addEventListener('click', (e) => {
        e.preventDefault();
        alert('기능 준비 중 입니다.');
      });
    }
    else if (tabCon.classList.contains('con03')) {
      const em_closure_sel_stts = tabCon.querySelector('input[key="em_closure_sel_stts"]');
      em_closure_sel_stts.addEventListener('click', (e) => {
        e.preventDefault();
        alert('기능 준비 중 입니다.');
      });
    }
  }

  dashboardView.appendChild(popup);
};

document.querySelector('.box.setting').addEventListener('click', openSettingPopup);

// 문서에 단일 이벤트 리스너 추가
document.addEventListener('click', (e) => {
  // disabled 클래스를 가진 div 내부의 클릭인지 확인
  if (e.target.closest('div.disabled')) {
    e.preventDefault();
    e.stopPropagation();
  }
}, true);















// 여기서부터 그래프

// 시간값 저장을 위한 Set 추가
const timeSet = new Set();

const BEFORE_DAY = 1;

const now = new Date();
const chartState = {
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
    return [];
  }

  try {
    const [analogResponse, digitalResponse] = await Promise.all([
      authenticatedFetch(`/api/devices/ADS/${srn}/AI?start=${start.toISOString()}&end=${end.toISOString()}`),
      authenticatedFetch(`/api/devices/ADS/${srn}/DI?start=${start.toISOString()}&end=${end.toISOString()}`)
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
      i5_cl_val: undefined,
      i5_tu_val: undefined,
      i5_ph_val: undefined,
      i5_ec_val: undefined,
      i5_water_temp_val: undefined,
      flowmeter_inst_val: undefined,
      evalve_openrate_val: undefined,
      ctrlbox_temp_val: undefined,
      pipe_pressure_val: undefined,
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
  i5_cl_val: { min: Infinity, max: -Infinity },
  i5_tu_val: { min: Infinity, max: -Infinity },
  i5_ph_val: { min: Infinity, max: -Infinity },
  i5_ec_val: { min: Infinity, max: -Infinity },
  i5_water_temp_val: { min: Infinity, max: -Infinity },
  flowmeter_inst_val: { min: Infinity, max: -Infinity },
  evalve_openrate_val: { min: Infinity, max: -Infinity },
  ctrlbox_temp_val: { min: Infinity, max: -Infinity },
  pipe_pressure_val: { min: Infinity, max: -Infinity },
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
    const { min, max } = dataRanges[key];

    dataset.data = myChart.originalData.map(data =>
      minMaxNormalize(data[key], min, max)
    );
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

const status = {
  onLableClick: false,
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
        label: '전기전도도',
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
        label: '수온',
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
        label: '유량',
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
        label: '전동밸브',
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
        label: '내부온도',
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
        label: '관압',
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
        label: 'FLOW',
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
        label: '탁도세정',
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
        label: '염소세정',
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
            const value =
              tooltipItem.datasetIndex === 0 ? originalData.i5_cl_val :
                tooltipItem.datasetIndex === 1 ? originalData.i5_tu_val :
                  tooltipItem.datasetIndex === 2 ? originalData.i5_ph_val :
                    tooltipItem.datasetIndex === 3 ? originalData.i5_ec_val :
                      tooltipItem.datasetIndex === 4 ? originalData.i5_water_temp_val :
                        tooltipItem.datasetIndex === 5 ? originalData.flowmeter_inst_val :
                          tooltipItem.datasetIndex === 6 ? originalData.evalve_openrate_val :
                            tooltipItem.datasetIndex === 7 ? originalData.ctrlbox_temp_val :
                              tooltipItem.datasetIndex === 8 ? originalData.pipe_pressure_val :
                                tooltipItem.datasetIndex === 9 ? (originalData.i5_sample_water_stts ? 'ON' : 'OFF') :
                                  tooltipItem.datasetIndex === 10 ? (originalData.i5_tu_cleaning_stts ? 'ON' : 'OFF') :
                                    (originalData.i5_cl_cleaning_stts ? 'ON' : 'OFF');

            // 버튼 값 업데이트
            const buttons = {
              0: 'i5_cl_val',
              1: 'i5_tu_val',
              2: 'i5_ph_val',
              3: 'i5_ec_val',
              4: 'i5_water_temp_val',
              5: 'flowmeter_inst_val',
              6: 'evalve_openrate_val',
              7: 'ctrlbox_temp_val',
              8: 'pipe_pressure_val',
              9: 'i5_sample_water_stts',
              10: 'i5_tu_cleaning_stts',
              11: 'i5_cl_cleaning_stts',
            };

            document.querySelector(`label[key=${buttons[tooltipItem.datasetIndex]}] .val`).innerText = value;
            status.onLableClick = true;

            return `${tooltipItem.dataset.label} [${value}]`;
          },
          title: (context) => {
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
myChartEle.addEventListener('wheel', (e) => {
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
    const zoomPercent = e.deltaY < 0 ? 1.1 : 0.9;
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
  if (status.onLableClick) return;
  if (myChart.originalData.length) {
    document.querySelector('label[key=i5_cl_val] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].i5_cl_val;
    document.querySelector('label[key=i5_tu_val] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].i5_tu_val;
    document.querySelector('label[key=i5_ph_val] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].i5_ph_val;
    document.querySelector('label[key=i5_ec_val] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].i5_ec_val;
    document.querySelector('label[key=i5_water_temp_val] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].i5_water_temp_val;
    document.querySelector('label[key=flowmeter_inst_val] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].flowmeter_inst_val;
    document.querySelector('label[key=evalve_openrate_val] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].evalve_openrate_val;
    document.querySelector('label[key=ctrlbox_temp_val] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].ctrlbox_temp_val;
    document.querySelector('label[key=pipe_pressure_val] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].pipe_pressure_val;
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

document.querySelector('label[key=i5_cl_val] input').addEventListener('change', btnEventGenerator(0));
document.querySelector('label[key=i5_tu_val] input').addEventListener('change', btnEventGenerator(1));
document.querySelector('label[key=i5_ph_val] input').addEventListener('change', btnEventGenerator(2));
document.querySelector('label[key=i5_ec_val] input').addEventListener('change', btnEventGenerator(3));
document.querySelector('label[key=i5_water_temp_val] input').addEventListener('change', btnEventGenerator(4));
document.querySelector('label[key=flowmeter_inst_val] input').addEventListener('change', btnEventGenerator(5));
document.querySelector('label[key=evalve_openrate_val] input').addEventListener('change', btnEventGenerator(6));
document.querySelector('label[key=ctrlbox_temp_val] input').addEventListener('change', btnEventGenerator(7));
document.querySelector('label[key=pipe_pressure_val] input').addEventListener('change', btnEventGenerator(8));
document.querySelector('label[key=i5_sample_water_stts] input').addEventListener('change', btnEventGenerator(9));
document.querySelector('label[key=i5_tu_cleaning_stts] input').addEventListener('change', btnEventGenerator(10));
document.querySelector('label[key=i5_cl_cleaning_stts] input').addEventListener('change', btnEventGenerator(11));

const formatTimeWithContext = (date) => {
  date = new Date(date);
  return `${String(date.getFullYear()).slice(-2)}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
};

const addDataToChart = (newData, isRealtime = false) => {
  const timestamp = new Date(newData.lt || newData.dt).getTime();

  // 이미 존재하는 시간대의 데이터인지 확인
  const existingIndex = myChart.data.labels.findIndex(label => {
    const labelTime = new Date(label).getTime();
    // 같은 초 단위로 처리 (밀리초 무시)
    return Math.floor(labelTime / 1000) === Math.floor(timestamp / 1000);
  });

  if (existingIndex !== -1) {
    // 기존 데이터와 병합
    const existingData = myChart.originalData[existingIndex];
    const data = newData.data || newData;

    // 데이터 병합
    Object.assign(existingData, data);

    // 범위 업데이트 및 재정규화
    updateDataRanges(existingData);

    return true;
  }

  // 새로운 시간대의 데이터
  if (isRealtime && chartState.lastReceivedTime && timestamp < chartState.lastReceivedTime) {
    return false;
  }

  const data = newData.data || newData;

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
  return true;
};

const categoryWrapSelectArea = document.querySelector('.category_wrap .select_area');
const watchLabel = categoryWrapSelectArea.querySelector('div.watch');
const watchLabelColorBox = watchLabel.querySelector('.color_box');
const realtimeWatchBtn = watchLabel.querySelector('input.real_time');
const tendencyWatchBtn = watchLabel.querySelector('input.tendency');
const timeLabel = categoryWrapSelectArea.querySelector('div.wc_item');
const fulScreenBtn = document.querySelector('.canvas_wrap .full_screen_btn button');

realtimeWatchBtn.addEventListener('click', (e) => {
  if (e.currentTarget.checked && watchLabelColorBox.classList.contains('left')) return;
  e.currentTarget.checked = true;
  watchLabelColorBox.classList.remove('right');
  watchLabelColorBox.classList.add('left');
  realtimeWatchBtn.nextElementSibling.textContent = '실시간 감시 중';
  tendencyWatchBtn.nextElementSibling.textContent = '경향 감시';
  timeLabel.classList.add('disable');

  chartState.isRealtime = true;
  renormalizeAllData();
  myChart.options.plugins.zoom.limits = undefined;
  myChart.update();

  updateDataRangeText(chartState.currentRange.start, chartState.currentRange.end);
});
tendencyWatchBtn.addEventListener('click', async (e) => {
  if (e.currentTarget.checked && watchLabelColorBox.classList.contains('right')) return;
  e.currentTarget.checked = true;
  watchLabelColorBox.classList.remove('left');
  watchLabelColorBox.classList.add('right');
  realtimeWatchBtn.nextElementSibling.textContent = '실시간 감시';
  tendencyWatchBtn.nextElementSibling.textContent = '경향 감시 중';
  timeLabel.classList.remove('disable');

  chartState.isRealtime = false;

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
    const range = e.currentTarget.nextElementSibling.textContent.toLowerCase();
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

  await updateChartTimeRange(new Date(end), currentSelectedValue);
  myChart.update();
});
fulScreenBtn.addEventListener('click', (e) => {
  document.querySelector('.page_name.dashboard_view').classList.toggle('full');
  const rect = myChartEle.getBoundingClientRect();
  const renderedWidth = rect.width;
  const renderedHeight = rect.height;
  const intWidth = Math.round(renderedWidth);
  const intHeight = Math.round(renderedHeight);
  myChart.options.aspectRatio = intWidth / intHeight;
  myChart.update();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' || e.key === 'Esc') {
    document.querySelector('.page_name.dashboard_view').classList.remove('full');
    const rect = myChartEle.getBoundingClientRect();
    const renderedWidth = rect.width;
    const renderedHeight = rect.height;
    const intWidth = Math.round(renderedWidth);
    const intHeight = Math.round(renderedHeight);
    myChart.options.aspectRatio = intWidth / intHeight;
    myChart.update();
  }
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

  const start = formatDate(startDate);
  const end = formatDate(endDate);

  directionDate.querySelector('.front').textContent = start;
  directionDate.querySelector('.back').textContent = end;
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
  alert('데이터 로드 중 오류가 발생했습니다.');
}