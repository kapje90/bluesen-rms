import {
  socket,
  TargetDataType,
  getMobileDeviceSrnByUrl,
  parseDt,
  getAiDt,
  setAiDt,
  getDiDt,
  setDiDt,
  isValid,
} from "/js/common/socketClient.mjs";
import "/js/common/firebase.mjs";
import "/js/common/customSelect.mjs";
import { openFailPop } from '/js/include/mobile/fail-pop.mjs';

const contents = document.getElementById('contents');

const HEATER_HTML = `<img src="/images/mobile/icon_orange_up.svg" alt="">`;
const FAN_HTML = `<img src="/images/mobile/icon_blue_down.svg" alt="">`;
const NONE_HTML = `<img src="/images/mobile/icon_gray_mid.svg" alt="">`;

const srn = getMobileDeviceSrnByUrl();

const tdType = [
  TargetDataType.ADS.AI, // 배출량, 개도율, 관압, 순시유량, 적산유량, 온도
  TargetDataType.ADS.DI, // 팬, 히터 운전상태
];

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

/**
   * 
   * @param {Object} data 
   * @param {number} data.i5_ph_val
   * @param {number} data.i5_cl_val
   * @param {number} data.i5_tu_val
   * @param {number} data.i5_ec_val
   * @param {number} data.i5_water_temp_val
   * @param {number} data.flowmeter_inst_val
   * @param {number} data.flowmeter_accum_val
   * @param {number} data.evalve_openrate_val
   * @param {number} data.pipe_pressure_val
   * @param {number} data.ctrlbox_temp_val
   * @param {number} data.driving_emission_val
   * @param {string} dt
   */
const updateAnalogData = (data, dt) => {
  const parsedDt = parseDt(dt);
  if (parsedDt <= getAiDt(contents)) return false;
  setAiDt(contents, parsedDt.getTime());

  if (data === null) {
    openFailPop('장치로부터 잘못된 형식의 아날로그 입력을 수신 받아 표시할 수 없는 데이터가 존재합니다.');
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

  const updateValue = (element, key, value, fixed = 3) => {
    const targetElement = element.querySelector(`[key="${key}"].num`);
    if (targetElement) {
      if (isValid(value)) {
        const roundedValue = Number(value.toFixed(fixed));
        targetElement.textContent = getFormatter(fixed).format(roundedValue);
      } else {
        targetElement.textContent = '--';
      }
    }
  };

  updateValue(contents, 'flowmeter_inst_val', data.flowmeter_inst_val, 1);       // 순시유량
  updateValue(contents, 'flowmeter_accum_val', data.flowmeter_accum_val, 0);  // 적산유량
  updateValue(contents, 'evalve_openrate_val', data.evalve_openrate_val, 0);  // 개도율
  updateValue(contents, 'pipe_pressure_val', data.pipe_pressure_val, 1);         // 관압
  updateValue(contents, 'ctrlbox_temp_val', data.ctrlbox_temp_val, 2);        // 온도
  updateValue(contents, 'driving_emission_val', data.driving_emission_val, 2);// 배출량

  return true;
};

/**
   * 
   * @param {Object} data 
   * @param {number} data.power_monitor_stts
   * @param {number} data.local_driving_stts
   * @param {number} data.flowmeter_comm_stts
   * @param {number} data.plc_comm_stts
   * @param {number} data.i5_comm_stts
   * @param {number} data.em_closure_sel_stts
   * @param {number} data.time_driving_sel_stts
   * @param {number} data.heater_driving_stts
   * @param {number} data.fan_driving_stts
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

  const targetElement = contents.querySelector(`i[key="heater_fan_driving_stts"]`);
  if (targetElement) {
    if (data.fan_driving_stts)
      targetElement.innerHTML = FAN_HTML;
    else if (data.heater_driving_stts)
      targetElement.innerHTML = HEATER_HTML;
    else targetElement.innerHTML = NONE_HTML;
  }
  return true;
};

// 구독된 장치에서 새로운 데이터 수신
socket.on("deviceData", (data) => {
  if (data.event === TargetDataType.ADS.AI) {
    updateAnalogData(data.data, data.dt);
  }
  else if (data.event === TargetDataType.ADS.DI) {
    updateDigitalData(data.data, data.dt);
  }
  else {
    if (!data.localEvent)
      console.error('Receipt of device data in an unexpected format :', data);
  }
});