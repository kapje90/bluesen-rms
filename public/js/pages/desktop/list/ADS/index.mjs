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

const tdType = [
  TargetDataType.ADS.DI,
  TargetDataType.ADS.AI,
  TargetDataType.ADS.AO,
];

const PIPE_FAN_HTML = `<img src="/images/desktop/icon_orange_up.svg" alt="">`;
const PIPE_HEATER_HTML = `<img src="/images/desktop/icon_blue_down.svg" alt="">`;

const SETTING_LAYER_OPOUP_TEMPLATE = document.getElementById('setting-layer-popup-template').cloneNode(true);

const AI_CACHE = {};
const AO_CACHE = {};
const DI_CACHE = {};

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
    openFailPop('장치로부터 잘못된 형식의 아날로그 입력을 수신 받아 표시할 수 없는 데이터가 존재합니다.');
    // alert('장치로부터 잘못된 형식의 아날로그 입력을 수신 받아 표시할 수 없는 데이터가 존재합니다.');
    return false;
  }

  const updateValue = (key, value, fixed = 2) => {
    for (const mainElement of [dashboardView, SETTING_LAYER_OPOUP_TEMPLATE]) {
      const targetElements = mainElement.querySelectorAll(`[key="${key}"].num`);
      for (const targetElement of targetElements) {
        targetElement.textContent = isValid(value) && value.toFixed(fixed) || '--';
      }
    }
  };

  updateValue('i5_tu_val', data.i5_tu_val, 3);  // 탁도
  updateValue('i5_cl_val', data.i5_cl_val, 3);  // 잔류염소
  updateValue('i5_ph_val', data.i5_ph_val, 3);  // 수소이온
  updateValue('i5_ec_val', data.i5_ec_val);     // 전기전도도
  updateValue('i5_water_temp_val', data.i5_water_temp_val); // 수온
  updateValue('flowmeter_inst_val', data.flowmeter_inst_val);       // 순시유량
  updateValue('flowmeter_accum_val', data.flowmeter_accum_val, 0);  // 적산유량
  updateValue('evalve_openrate_val', data.evalve_openrate_val, 2);  // 개도율
  updateValue('pipe_pressure_val', data.pipe_pressure_val);         // 관압
  updateValue('ctrlbox_temp_val', data.ctrlbox_temp_val, 2);        // 온도
  updateValue('driving_emission_val', data.driving_emission_val, 1);// 배출량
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
const requestCleaning = (key) => {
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

      }
      else {
        // if (data.code === 'ERR_SRV_AUTH_018') openFailPop('권한이 없습니다.');
        if (data.code === 'ERR_SRV_AUTH_018') alert('권한이 없습니다.');
        // else openFailPop('실패하였습니다. 잠시 후 다시 시도해주세요.');
        else alert('실패하였습니다. 잠시 후 다시 시도해주세요.');
      }

    })
    .catch(err => {
      console.error(err);
      // openFailPop('실패하였습니다. 잠시 후 다시 시도해주세요.');
      alert('실패하였습니다. 잠시 후 다시 시도해주세요.');
    });
};

dashboardView.querySelector('[key="i5_tu_cleaning_stts"].state')
  .addEventListener('click', () => {
    console.log('세정 시작!', 'i5_tu_cleaning_open_ctrl');
    // openLoading('요청을 전송 중 입니다.', '닫기');
    requestCleaning('i5_tu_cleaning_open_ctrl');
  });
dashboardView.querySelector('[key="i5_cl_cleaning_stts"].state')
  .addEventListener('click', () => {
    console.log('세정 시작!', 'i5_cl_cleaning_open_ctrl');
    // openLoading('요청을 전송 중 입니다.', '닫기');
    requestCleaning('i5_cl_cleaning_open_ctrl');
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
    openFailPop('장치로부터 잘못된 형식의 아날로그 입력을 수신 받아 표시할 수 없는 데이터가 존재합니다.');
    // alert('장치로부터 잘못된 형식의 아날로그 입력을 수신 받아 표시할 수 없는 데이터가 존재합니다.');
    return false;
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
    // openFailPop('장치로부터 잘못된 형식의 아날로그 입력을 수신 받아 표시할 수 없는 데이터가 존재합니다.');
    alert('장치로부터 잘못된 형식의 아날로그 입력을 수신 받아 표시할 수 없는 데이터가 존재합니다.');
    return false;
  }

  const updateCleaner = (key, value) => {
    for (const mainElement of [dashboardView, SETTING_LAYER_OPOUP_TEMPLATE]) {
      const targetElements = mainElement.querySelectorAll(`[key="${key}"].state`);
      for (const targetElement of targetElements) {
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

  // 전동밸브 운전 상태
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

  // 측정상태 항목
  const updateValue1 = (key, value) => {
    for (const mainElement of [dashboardView, SETTING_LAYER_OPOUP_TEMPLATE]) {
      const targetElement = mainElement.querySelector(`li[key="${key}"]`);
      if (targetElement) {
        if (value) targetElement.classList.add('active');
        else targetElement.classList.remove('active');
      }
    }
  };

  updateValue1('cl_driving_stts', data.cl_driving_stts);
  updateValue1('tu_driving_stts', data.tu_driving_stts);
  updateValue1('ph_driving_stts', data.ph_driving_stts);
  updateValue1('ec_driving_stts', data.ec_driving_stts);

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
};

remoteControlAutomaticBtn.addEventListener("click", (e) => {
  e.preventDefault();
  if (remoteControlAutomaticBtn.classList.contains('active')) return;
  requestValve('evalve_auto_ctrl', onAutomaticRemoteController);
});
remoteControlManualBtn.addEventListener("click", (e) => {
  e.preventDefault();
  if (remoteControlManualBtn.classList.contains('active')) return;
  requestValve('evalve_manual_ctrl', onManualRemoteController);
});
remoteControlManualStop.addEventListener('click', (e) => {
  if (remoteControlManualStop.classList.contains('active')) return;

  requestValve('evalve_stop_ctrl', () => {
    resetManualRemoteController();
    remoteControlManualStop.classList.add('active');
  });
});
remoteControlManualClose.addEventListener('click', (e) => {
  if (remoteControlManualClose.classList.contains('active')) return;

  requestValve('evalve_close_ctrl', () => {
    resetManualRemoteController();
    remoteControlManualClose.classList.add('active');
  });
});
remoteControlManualOpen.addEventListener('click', (e) => {
  if (remoteControlManualOpen.classList.contains('active')) return;

  requestValve('evalve_open_ctrl', () => {
    resetManualRemoteController();
    remoteControlManualOpen.classList.add('active');
  });
});
remoteControlGaedoBtn.addEventListener("click", (e) => {
  e.preventDefault();
  if (remoteControlGaedoBtn.classList.contains('active')) return;
  requestValve('evalve_step_manual_ctrl', onGaedoRemoteController);
});
remoteControlGaedoApplyBtn.addEventListener("click", (e) => {
  e.preventDefault();

  requestValveSetting(remoteControlGaedoApplyValue.value, () => {
    requestValve('evalve_step_apply_ctrl');
  });
});
// deviceRemoteRebootBtn.addEventListener('click', (e) => {
//   e.preventDefault();
//   const animation = `refresh 2s linear infinite`;
//   const img = deviceRemoteRebootBtn.querySelector('img');
//   if (img.style.animation) return;

//   img.style.animation = animation;
//   requestDeviceReboot(() => { img.style.animation = ''; });
// });

const requestValve = (key, onResult) => {
  // openLoading('요청을 전송 중 입니다.', '닫기');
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
        onResult && onResult();
      }
      else {
        // if (data.code === 'ERR_SRV_AUTH_018') openFailPop('권한이 없습니다.');
        if (data.code === 'ERR_SRV_AUTH_018') alert('권한이 없습니다.');
        // else openFailPop('실패하였습니다. 잠시 후 다시 시도해주세요.');
        else alert('실패하였습니다. 잠시 후 다시 시도해주세요.');
      }
    })
    .catch(err => {
      console.error(err);
      // openFailPop('실패하였습니다. 잠시 후 다시 시도해주세요.');
      alert('실패하였습니다. 잠시 후 다시 시도해주세요.');
    });
};

const requestValveSetting = (value, onResult) => {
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
      // closeLoading();
      return response.json();
    })
    .then(data => {
      if (data.data) {
        onResult && onResult();
      }
      else {
        // if (data.code === 'ERR_SRV_AUTH_018') openFailPop('권한이 없습니다.');
        if (data.code === 'ERR_SRV_AUTH_018') alert('권한이 없습니다.');
        // else openFailPop('실패하였습니다. 잠시 후 다시 시도해주세요.');
        else alert('실패하였습니다. 잠시 후 다시 시도해주세요.');
      }
    })
    .catch(err => {
      console.error(err);
      // openFailPop('실패하였습니다. 잠시 후 다시 시도해주세요.');
      alert('실패하였습니다. 잠시 후 다시 시도해주세요.');
    });
};

const requestDeviceReboot = (onEnd) => {
  const deviceSrn = getDesktopDeviceSrnByUrl();
  const url = `/api/devices/ADS/${deviceSrn}/rebooting`;
  const method = 'POST';

  authenticatedFetch(url, {
    method,
    headers: {
      'X-Csrf-Token': getCsrfToken('csrf_access_token'),
    }
  })
    .then(response => {
      onEnd && onEnd();
      return response.json();
    })
    .then(data => {
      if (data.data)
        // openFailPop('리부팅 요청을 성공적으로 전송하였습니다.');
        alert('리부팅 요청을 성공적으로 전송하였습니다.');
      else {
        // if (data.code === 'ERR_SRV_AUTH_018') openFailPop('권한이 없습니다.');
        if (data.code === 'ERR_SRV_AUTH_018') alert('권한이 없습니다.');
        // else openFailPop('실패하였습니다. 잠시 후 다시 시도해주세요.');
        else alert('실패하였습니다. 잠시 후 다시 시도해주세요.');
      }
    })
    .catch(err => {
      console.error(err);
      // openFailPop('실패하였습니다. 잠시 후 다시 시도해주세요.');
      alert('실패하였습니다. 잠시 후 다시 시도해주세요.');
    });
};

// 구독된 장치에서 새로운 데이터 수신
socket.on("deviceData", (data) => {
  if (data.event === TargetDataType.ADS.AI) {
    updateAnalogData(data.data, data.dt);
  }
  else if (data.event === TargetDataType.ADS.AO) {
    updateAnalogOutputData(data.data, data.dt);
  }
  else if (data.event === TargetDataType.ADS.DI) {
    updateDigitalData(data.data, data.dt);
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