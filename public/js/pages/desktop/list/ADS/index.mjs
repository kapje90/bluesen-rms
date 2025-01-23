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