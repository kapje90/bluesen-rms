import {
  socket,
  TargetDataType,
  getMobileDeviceSrnByUrl,
  parseDt,
  getDiDt,
  setDiDt,
  getAoDt,
  setAoDt,
  getAiDt,
  setAiDt,
} from "/js/common/socketClient.mjs";
import "/js/common/firebase.mjs";
import "/js/common/customSelect.mjs";
import { authenticatedFetch, getCsrfToken } from '/js/common/authenticatedFetch.mjs';
import { openFailPop } from '/js/include/mobile/fail-pop.mjs';

const contents = document.getElementById('contents');
const srn = getMobileDeviceSrnByUrl();
let currentRemoteID = 0;
const startRemoteBtnDisabled = (btn, isShow) => {
  btn.classList.add('btn_loading');
  document.querySelector('.in_control.type01').classList.add('disabled');
  document.querySelector('.in_control.type01 .cont_zone').classList.add('cont_loading');
  isShow && (document.querySelector('.in_control.type01 .cont_zone').style.opacity = 1);
};
const endRemoteBtnDisabled = (id) => {
  if (id === currentRemoteID) {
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
  TargetDataType.ADS.DI, // 시간 운전 선택 상태, 자동, 수동, 개도, 열림, 닫힘, 정지, 탁도, 염소, 이온, 전기전도 운전 상태
  TargetDataType.ADS.AO, // 시간운전 HHmm 및 지속시간 설정값
  // TargetDataType.ADS.AI, // 전동밸브 개도율
];

const isLoadedData = { di: false, ao: false };
const lastData = { di: null, ao: null };
const loadingState = {};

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

// 문서에 단일 이벤트 리스너 추가
document.addEventListener('click', (e) => {
  // disabled 클래스를 가진 div 내부의 클릭인지 확인
  if (e.target.closest('div.disabled')) {
    e.preventDefault();
    e.stopPropagation();
  }
}, true);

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
const deviceRemoteRebootBtn = document.getElementById('device-remote-reboot-btn');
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
  const manual_openrate_set = contents.querySelector('input[key="manual_openrate_set"]');
  if (manual_openrate_set && lastData.ao) {
    manual_openrate_set.value = lastData.ao.manual_openrate_set;
  }
};

remoteControlAutomaticBtn.addEventListener("click", async (e) => {
  e.preventDefault();
  if (remoteControlAutomaticBtn.classList.contains('active')) return;
  if (!await openFailPop('제어명령을 실행하시겠습니까?', true)) return;

  const loadingId = ++currentRemoteID;
  startRemoteBtnDisabled(remoteControlAutomaticBtn);
  const okAction = () => {
    onAutomaticRemoteController();
    endRemoteBtnDisabled(loadingId);
    openFailPop('"자동제어" 명령을 올바르게 실행하였습니다.');
  };
  requestValve('evalve_auto_ctrl', okAction, () => endRemoteBtnDisabled(loadingId));
});
remoteControlManualBtn.addEventListener("click", async (e) => {
  e.preventDefault();
  if (remoteControlManualBtn.classList.contains('active')) return;
  if (!await openFailPop('제어명령을 실행하시겠습니까?', true)) return;

  const loadingId = ++currentRemoteID;
  startRemoteBtnDisabled(remoteControlManualBtn);
  const okAction = () => {
    const isClose = lastData.di.evalve_fclose_stts || lastData.di.evalve_closing_stts;
    const isOpen = lastData.di.evalve_fopen_stts || lastData.di.evalve_opening_stts;
    const isStop = lastData.di.evalve_stop_stts;
    onManualRemoteController(isStop, isClose, isOpen);
    endRemoteBtnDisabled(loadingId);
    openFailPop('"수동제어" 명령을 올바르게 실행하였습니다.');
  };
  requestValve('evalve_manual_ctrl', okAction, () => endRemoteBtnDisabled(loadingId));
});
remoteControlManualStop.addEventListener('click', async (e) => {
  if (remoteControlManualStop.classList.contains('active')) return;
  if (!await openFailPop('제어명령을 실행하시겠습니까?', true)) return;

  const loadingId = ++currentRemoteID;
  startRemoteBtnDisabled(remoteControlManualStop, true);
  const okAction = () => {
    resetManualRemoteController();
    remoteControlManualStop.classList.add('active');
    endRemoteBtnDisabled(loadingId);
    openFailPop('"정지제어" 명령을 올바르게 실행하였습니다.');
  };
  requestValve('evalve_stop_ctrl', okAction, () => endRemoteBtnDisabled(loadingId));
});
remoteControlManualClose.addEventListener('click', async (e) => {
  if (remoteControlManualClose.classList.contains('active')) return;
  if (!await openFailPop('제어명령을 실행하시겠습니까?', true)) return;

  const loadingId = ++currentRemoteID;
  startRemoteBtnDisabled(remoteControlManualClose, true);
  const okAction = () => {
    resetManualRemoteController();
    remoteControlManualClose.classList.add('active');
    endRemoteBtnDisabled(loadingId);
    openFailPop('"닫힘제어" 명령을 올바르게 실행하였습니다.');
  };
  requestValve('evalve_close_ctrl', okAction, () => endRemoteBtnDisabled(loadingId));
});
remoteControlManualOpen.addEventListener('click', async (e) => {
  if (remoteControlManualOpen.classList.contains('active')) return;
  if (!await openFailPop('밸브열림 제어를 정말로 실행하시겠습니까?', true, true)) return;

  const loadingId = ++currentRemoteID;
  startRemoteBtnDisabled(remoteControlManualOpen, true);
  const okAction = () => {
    resetManualRemoteController();
    remoteControlManualOpen.classList.add('active');
    endRemoteBtnDisabled(loadingId);
    openFailPop('"열림제어" 명령을 올바르게 실행하였습니다.');
  };
  requestValve('evalve_open_ctrl', okAction, () => endRemoteBtnDisabled(loadingId));
});
remoteControlGaedoBtn.addEventListener("click", async (e) => {
  e.preventDefault();
  if (remoteControlGaedoBtn.classList.contains('active')) return;
  if (!await openFailPop('제어명령을 실행하시겠습니까?', true)) return;

  const loadingId = ++currentRemoteID;
  startRemoteBtnDisabled(remoteControlGaedoBtn);
  const okAction = () => {
    onGaedoRemoteController();
    endRemoteBtnDisabled(loadingId);
    openFailPop('"개도제어" 명령을 올바르게 실행하였습니다.');
  };
  requestValve('evalve_step_manual_ctrl', okAction, () => endRemoteBtnDisabled(loadingId));
});
remoteControlGaedoApplyBtn.addEventListener("click", async (e) => {
  e.preventDefault();
  if (!await openFailPop('제어명령을 실행하시겠습니까?', true)) return;

  if (
    !remoteControlGaedoApplyValue.value ||
    remoteControlGaedoApplyValue.value < 0 ||
    remoteControlGaedoApplyValue.value > 100
  ) {
    return openFailPop('개도운전 설정값은 0 이상 100 이하 이여야 합니다.');
  }

  const loadingId = ++currentRemoteID;
  startRemoteBtnDisabled(remoteControlGaedoApplyBtn, true);
  const okAction = () => {
    const okAction = () => {
      openFailPop('"개도율적용" 명령을 올바르게 실행하였습니다.');
      endRemoteBtnDisabled(loadingId);
    };
    requestValve('evalve_step_apply_ctrl', okAction, () => endRemoteBtnDisabled(loadingId));
  };
  requestValveSetting(remoteControlGaedoApplyValue.value, okAction, () => endRemoteBtnDisabled(loadingId));
});
deviceRemoteRebootBtn && deviceRemoteRebootBtn.addEventListener('click', async (e) => {
  e.preventDefault();
  const animation = `refresh 2s linear infinite`;
  const img = deviceRemoteRebootBtn.querySelector('img');
  if (img.style.animation) return;
  if (!await openFailPop('제어명령을 실행하시겠습니까?', true)) return;

  img.style.animation = animation;
  const restoreAction = () => { img.style.animation = ''; };
  const okAction = () => {
    restoreAction();
    openFailPop('"장치재부팅" 명령을 올바르게 실행하였습니다.');
  };
  requestDeviceReboot(
    okAction,
    restoreAction
  );
});

/**
 * 세정시작 버튼
 * @param {"evalve_auto_ctrl"|
 *  "evalve_manual_ctrl"|
 *  "evalve_step_manual_ctrl"|
 *  "evalve_open_ctrl"|
 *  "evalve_stop_ctrl"|
 *  "evalve_close_ctrl"|
 *  "evalve_step_apply_ctrl"
 * } key 
 */
const requestValve = (key, okAction, restoreAction) => {
  const deviceSrn = getMobileDeviceSrnByUrl();
  const url = `/api/devices/ADS/${deviceSrn}/DO`;
  const method = 'POST';
  const body = {};
  body[key] = true;

  let name = '';
  if (key === 'evalve_auto_ctrl') name = '"자동제어" ';
  else if (key === 'evalve_manual_ctrl') name = '"수동제어" ';
  else if (key === 'evalve_step_manual_ctrl') name = '"개도제어" ';
  else if (key === 'evalve_open_ctrl') name = '"열림제어" ';
  else if (key === 'evalve_stop_ctrl') name = '"정지제어" ';
  else if (key === 'evalve_close_ctrl') name = '"닫힘제어" ';
  else if (key === 'evalve_step_apply_ctrl') name = '"개도율적용" ';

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


const requestValveSetting = (value, okAction, restoreAction) => {
  const deviceSrn = getMobileDeviceSrnByUrl();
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
              openFailPop(`수신이 지연되어 "개도운전설정값" 명령의 실행여부를 확인할 수 없습니다.`);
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

const requestDeviceReboot = (okAction, restoreAction) => {
  const deviceSrn = getMobileDeviceSrnByUrl();
  const url = `/api/devices/ADS/${deviceSrn}/rebooting`;
  const method = 'POST';

  authenticatedFetch(url, {
    method,
    headers: {
      'X-Csrf-Token': getCsrfToken('csrf_access_token'),
    }
  })
    .then(response => {
      // okAction && okAction();
      return response.json();
    })
    .then(data => {
      if (data.data) {
        loadingState[data.data.request_time] = {
          name: '"장치재부팅" ', okAction, restoreAction, timeoutId: setTimeout(() => {
            if (loadingState[data.data.request_time]) {
              restoreAction && restoreAction();
              openFailPop(`수신이 지연되어 "장치재부팅" 명령의 실행여부를 확인할 수 없습니다.`);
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
      // openFailPop('리부팅 요청을 성공적으로 전송하였습니다.');
      else {
        if (data.code === 'ERR_SRV_AUTH_018') openFailPop('권한이 없습니다.');
        else openFailPop('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
      }
    })
    .catch(err => {
      console.error(err);
      openFailPop('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
    });
};

/**
  * 
  * @param {Object} data 
  * @param {boolean} data.time_driving_sel_stts
  * @param {boolean} data.evalve_fclose_stts
  * @param {boolean} data.evalve_fopen_stts
  * @param {boolean} data.evalve_auto_stts
  * @param {boolean} data.evalve_manual_stts
  * @param {boolean} data.evalve_step_manual_stts
  * @param {boolean} data.evalve_stop_stts
  * @param {boolean} data.evalve_closing_stts
  * @param {boolean} data.evalve_opening_stts
  * @param {boolean} data.cl_select_stts
  * @param {boolean} data.tu_select_stts
  * @param {boolean} data.ph_select_stts
  * @param {boolean} data.ec_select_stts
  * @param {boolean} data.cl_driving_stts
  * @param {boolean} data.tu_driving_stts
  * @param {boolean} data.ph_driving_stts
  * @param {boolean} data.ec_driving_stts
  * @param {boolean} data.time_driving_hh_set
  * @param {boolean} data.time_driving_mm_set
  * @param {boolean} data.time_driving_duration_set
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
  // 운전제어
  const time_driving_sel_stts = contents.querySelector('[key="time_driving_sel_stts"]');
  if (time_driving_sel_stts) {
    if (data.time_driving_sel_stts) {
      time_driving_sel_stts.classList.add('green');
      time_driving_sel_stts.textContent = '사용중';
    }
    else {
      time_driving_sel_stts.classList.remove('green');
      time_driving_sel_stts.textContent = '사용안함';
    }
  }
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
  const updateValue = (ele, key, value, state) => {
    const targetElement = ele.querySelector(`li[key="${key}"]`);
    if (targetElement) {
      if (value) targetElement.classList.add(state);
      else targetElement.classList.remove(state);
    }
  };

  updateValue(contents, 'cl_driving_stts', data.cl_driving_stts, 'active');
  updateValue(contents, 'tu_driving_stts', data.tu_driving_stts, 'active');
  updateValue(contents, 'ph_driving_stts', data.ph_driving_stts, 'active');
  updateValue(contents, 'ec_driving_stts', data.ec_driving_stts, 'active');
  updateValue(contents, 'cl_driving_stts', data.cl_select_stts, 'on');
  updateValue(contents, 'tu_driving_stts', data.tu_select_stts, 'on');
  updateValue(contents, 'ph_driving_stts', data.ph_select_stts, 'on');
  updateValue(contents, 'ec_driving_stts', data.ec_select_stts, 'on');

  return true;
};

/**
  * 
  * @param {Object} data 
  * @param {number} data.pipe_depth_set
  * @param {number} data.step1_pipe_len_set
  * @param {number} data.step2_pipe_len_set
  * @param {number} data.step3_pipe_len_set
  * @param {number} data.step4_pipe_len_set
  * @param {number} data.step5_pipe_len_set
  * @param {number} data.step1_openrate_set
  * @param {number} data.step2_openrate_set
  * @param {number} data.step3_openrate_set
  * @param {number} data.step4_openrate_set
  * @param {number} data.step5_openrate_set
  * @param {number} data.manual_openrate_set
  * @param {string} dt
  */
const updateAnanlogOutData = (data, dt) => {
  const parsedDt = parseDt(dt);
  if (parsedDt <= getAoDt(contents)) return false;
  setAoDt(contents, parsedDt.getTime());

  if (data === null) {
    openFailPop('장치로부터 잘못된 형식의 아날로그 출력을 수신 받아 표시할 수 없는 데이터가 존재합니다.');
    return false;
  }

  if (!isLoadedData.ao) {
    const manual_openrate_set = contents.querySelector('input[key="manual_openrate_set"]');
    if (manual_openrate_set) {
      manual_openrate_set.value = data.manual_openrate_set;
    }
  }

  // 운전 사용시간
  const updateValue = (ele, key, value) => {
    console.log(key, value);
    const targetElement = ele.querySelector(`span[key="${key}"]`);
    if (targetElement) {
      targetElement.textContent = value;
    }
  };

  updateValue(contents, 'time_driving_hh_set', String(data.time_driving_hh_set).padStart(2, '0'));
  updateValue(contents, 'time_driving_mm_set', String(data.time_driving_mm_set).padStart(2, '0'));
  updateValue(contents, 'time_driving_duration_set', data.time_driving_duration_set);

  return true;
};

/**
  * 
  * @param {Object} data 
  * @param {number} data.evalve_openrate_val
  * @param {string} dt
  */
// const updateAnanlogData = (data, dt) => {
//   const parsedDt = parseDt(dt);
//   if (parsedDt <= getAiDt(contents)) return false;
//   setAiDt(contents, parsedDt.getTime());

//   if (data === null) {
//     openFailPop('장치로부터 잘못된 형식의 아날로그 입력을 수신 받아 표시할 수 없는 데이터가 존재합니다.');
//     return false;
//   }

//   const manual_openrate_set = contents.querySelector('input[key="manual_openrate_set"]');
//   if (manual_openrate_set) {
//     manual_openrate_set.value = data.evalve_openrate_val;
//   }
//   return true;
// };

// 구독된 장치에서 새로운 데이터 수신
socket.on("deviceData", (data) => {
  if (data.event === TargetDataType.ADS.DI) {
    updateDigitalData(data.data, data.dt);
    lastData.di = data.data;
    isLoadedData.di = true;
  }
  else if (data.event === TargetDataType.ADS.AO) {
    updateAnanlogOutData(data.data, data.dt);
    lastData.ao = data.data;
    isLoadedData.ao = true;
  }
  // else if (data.event === TargetDataType.ADS.AI) {
  //   updateAnanlogData(data.data, data.dt);
  //   isLoadedData.ai = true;
  // }
  else if (data.event && data.event.startsWith(TargetDataType.ADS.INFO_REQUEST)) {
    if (!data.event.endsWith('/result')) return;

    const requestTime = data.event.split('/')[2];
    const actions = loadingState[requestTime];
    if (actions) {
      if (actions.timeoutId) clearTimeout(actions.timeoutId);
      if (data.data === 'success') actions.okAction && actions.okAction();
      else {
        actions.restoreAction && actions.restoreAction();
        openFailPop((actions.name || '') + '요청 처리 중 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요.');
      }
    }
  }
  else {
    if (!data.localEvent)
      console.error('Receipt of device data in an unexpected format :', data);
  }
});