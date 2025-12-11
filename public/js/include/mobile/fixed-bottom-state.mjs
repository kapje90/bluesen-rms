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
const i5ToPlc = fixedBottomState.querySelector('.line.line01');
const plcToApp = fixedBottomState.querySelector('.line.line02');

let lastData = {};

const getDateBefore2Hour = () => {
  const now = new Date();
  const twoPreviousHours = new Date(now.getTime() - (2 * 60 * 60 * 1000));
  return twoPreviousHours;
};

const checkLongtimeAgo = () => {
  const aiDt = getAiDt(fixedBottomState);
  const diDt = getDiDt(fixedBottomState);

  const before2Hour = getDateBefore2Hour();

  if (diDt < before2Hour || aiDt < before2Hour) {
    i5ToPlc.classList.add('problem');
    plcToApp.classList.add('problem');
  }
  else {
    i5ToPlc.classList.remove('problem');
    plcToApp.classList.remove('problem');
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
  const parsedDt = parseDt(dt);
  if (parsedDt <= getAiDt(fixedBottomState)) return false;
  setAiDt(fixedBottomState, parsedDt.getTime());

  checkLongtimeAgo();
};

const checkTimer = setInterval(
  () => {
    checkLongtimeAgo();
    console.log('장치 통신상태 확인 완료');
  },
  10 * 60 * 1000 // 10분
);


socket.io.on("reconnect", (attempt) => {
  if (lastData.i5_comm_stts === true)
    i5ToPlc.classList.remove('problem');
  if (lastData.plc_comm_stts === true)
    plcToApp.classList.remove('problem');
});

socket.io.on("reconnect_failed", () => {
  i5ToPlc.classList.add('problem');
  plcToApp.classList.add('problem');
});

socket.on("disconnect", (reason) => {
  i5ToPlc.classList.add('problem');
  plcToApp.classList.add('problem');
});


socket.on("deviceData", (data) => {
  if (data.event === 'DI') {
    updateDigitalData(data.data, data.dt);
  }
  if (data.event === 'AI') {
    updateAnalogData(data.data, data.dt);
  }
});