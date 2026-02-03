import {
  socket,
  TargetDataType,
  getMobileDeviceSrnByUrl,
  getMobileDeviceTypeByUrl,
  parseDt,
  getDiDt,
  setDiDt,
  getAiDt,
  setAiDt,
} from "/js/common/socketClient.mjs";

const srn = getMobileDeviceSrnByUrl();
const deviceType = getMobileDeviceTypeByUrl();

const tdTypes = {
  ADS: [TargetDataType.ADS.DI],
  SWF: [TargetDataType.SWF.DI],
  UCX: [
    TargetDataType.UCX.AI,
    TargetDataType.UCX.DI
  ],
  AQUA20005X: [
    TargetDataType.AQUA20005X.AI,
    TargetDataType.AQUA20005X.DI
  ],
  AQUA20006P: [
    TargetDataType.AQUA20006P.AI,
    TargetDataType.AQUA20006P.DI
  ],
  P2: [
    TargetDataType.P2.AI,
    TargetDataType.P2.DI
  ],
  P3: [
    TargetDataType.P3.AI,
    TargetDataType.P3.DI
  ],
};
const tdType = tdTypes[deviceType];
// const TYPE_OF_COMM = ['ADS'];
// const isCommType = TYPE_OF_COMM.includes(deviceType);

socket.on("connect", () => {
  socket.emit("subToDevice", { srn, tdType });
});

socket.on("success", (data) => {
  if (data.event === 'subToDevice') {
    if (data.request.tdType === TargetDataType.ADS.DI) {
      socket.emit("requestData", { srn, tdType });
      console.log('socket response succes', data);
    }
  }
});

socket.on("error", (data) => {
  console.error("socket response error", data.code);
});

const fixedBottomState = document.querySelector('.fixed_bottom_state');
if (!fixedBottomState) {
  console.warn('[fixed-bottom-state] fixed_bottom_state 요소를 찾을 수 없습니다.');
}
const i5ToPlc = fixedBottomState?.querySelector('.line.line01');
const plcToApp = fixedBottomState?.querySelector('.line.line02');

let lastData = {};

const getDateBefore2Hour = () => {
  const now = new Date();
  const twoPreviousHours = new Date(now.getTime() - (2 * 60 * 60 * 1000));
  return twoPreviousHours.getTime();
};

/**
 * 화면에 값이 표시되고 있는지 확인 (SWF 장치용)
 */
const hasDisplayedValues = () => {
  const contents = document.getElementById('contents');
  if (!contents) return false;
  
  // SWF 장치인 경우에만 체크
  if (deviceType !== 'SWF') return false;
  
  // 주요 필드 중 하나라도 값이 표시되고 있으면 true
  const keyFields = ['i5_ph_val', 'i5_cl_val', 'i5_tu_val', 'i5_ec_val', 'i5_water_temp_val'];
  for (const key of keyFields) {
    const element = contents.querySelector(`[key="${key}"].num`);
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
  if (!fixedBottomState || !i5ToPlc || !plcToApp) {
    console.warn('[fixed-bottom-state] checkLongtimeAgo: 필수 요소가 없습니다.');
    return;
  }
  
  const aiDt = getAiDt(fixedBottomState);
  const diDt = getDiDt(fixedBottomState);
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
  console.log('[fixed-bottom-state] checkLongtimeAgo:', {
    deviceType,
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
  
  if (isConnected) {
    i5ToPlc.classList.remove('problem');
    plcToApp.classList.remove('problem');
  } else {
    i5ToPlc.classList.add('problem');
    plcToApp.classList.add('problem');
  }
};
/**
   * 
   * @param {Object} data 
   * @param {boolean} data.plc_comm_stts
   * @param {boolean} data.i5_comm_stts
   * @param {string} dt
   */
const updateDigitalData = (data, dt) => {
  if (!fixedBottomState) return false;
  const parsedDt = parseDt(dt);
  if (parsedDt <= getDiDt(fixedBottomState)) return false;
  setDiDt(fixedBottomState, parsedDt.getTime());

  // if (data.i5_comm_stts === true) {
  //   i5ToPlc.classList.remove('problem');
  // }
  // else {
  //   i5ToPlc.classList.add('problem');
  // }

  // if (data.plc_comm_stts === true) {
  //   plcToApp.classList.remove('problem');
  // }
  // else {
  //   plcToApp.classList.add('problem');
  // }

  // lastData.plc_comm_stts = data.plc_comm_stts;
  // lastData.i5_comm_stts = data.i5_comm_stts;

  checkLongtimeAgo();
};

/**
   * 
   * @param {Object} data 
   * @param {boolean} data.plc_comm_stts
   * @param {boolean} data.i5_comm_stts
   * @param {string} dt
   */
const updateAnalogData = (data, dt) => {
  if (!fixedBottomState) return false;
  const parsedDt = parseDt(dt);
  if (parsedDt <= getAiDt(fixedBottomState)) return false;
  setAiDt(fixedBottomState, parsedDt.getTime());

  checkLongtimeAgo();
};

// 초기 로드 시 통신 상태 확인
const initializeCommunicationStatus = () => {
  setTimeout(() => {
    checkLongtimeAgo();
    console.log('[fixed-bottom-state] 초기 통신 상태 확인 완료');
  }, 500);
};

// DOMContentLoaded 또는 이미 로드된 경우 즉시 실행
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initializeCommunicationStatus);
} else {
  initializeCommunicationStatus();
}

const checkTimer = setInterval(
  () => {
    checkLongtimeAgo();
    console.log('장치 통신상태 확인 완료');
  },
  10 * 60 * 1000 // 10분
);


socket.io.on("reconnect", (attempt) => {
  if (i5ToPlc && lastData.i5_comm_stts === true)
    i5ToPlc.classList.remove('problem');
  if (plcToApp && lastData.plc_comm_stts === true)
    plcToApp.classList.remove('problem');
});

socket.io.on("reconnect_failed", () => {
  if (i5ToPlc) i5ToPlc.classList.add('problem');
  if (plcToApp) plcToApp.classList.add('problem');
});

socket.on("disconnect", (reason) => {
  if (i5ToPlc) i5ToPlc.classList.add('problem');
  if (plcToApp) plcToApp.classList.add('problem');
});


socket.on("deviceData", (data) => {
  if (data.event === 'DI') {
    updateDigitalData(data.data, data.dt);
  }
  if (data.event === 'AI') {
    updateAnalogData(data.data, data.dt);
  }
});