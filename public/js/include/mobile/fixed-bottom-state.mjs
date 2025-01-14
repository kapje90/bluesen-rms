import {
  socket,
  TargetDataType,
  getMobileDeviceSrnByUrl,
  parseDt,
  getDiDt,
  setDiDt,
} from "/js/common/socketClient.mjs";

const srn = getMobileDeviceSrnByUrl();

const tdType = [
  TargetDataType.ADS.DI, // pc 통신 상태
];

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
  const diDt = getDiDt(fixedBottomState);
  
  const before2Hour = getDateBefore2Hour();
  
  if (diDt < before2Hour) {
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
  const parsedDt = parseDt(dt);
  if (parsedDt <= getDiDt(fixedBottomState)) return false;
  setDiDt(fixedBottomState, parsedDt.getTime());

  if (data.i5_comm_stts === true) {
    i5ToPlc.classList.remove('problem');
  }
  else {
    i5ToPlc.classList.add('problem');
  }

  if (data.plc_comm_stts === true) {
    plcToApp.classList.remove('problem');
  }
  else {
    plcToApp.classList.add('problem');
  }

  lastData.plc_comm_stts = data.plc_comm_stts;
  lastData.i5_comm_stts = data.i5_comm_stts;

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
  if (data.event === TargetDataType.ADS.DI) {
    updateDigitalData(data.data, data.dt);
  }
});