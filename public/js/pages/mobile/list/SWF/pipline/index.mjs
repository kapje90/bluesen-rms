import {
  socket,
  TargetDataType,
  getMobileDeviceSrnByUrl,
  parseDt,
  getAiDt,
  setAiDt,
  getDiDt,
  setDiDt,
  getInfoDt,
  setInfoDt,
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
  TargetDataType.SWF.AI, // 배출량, 개도율, 관압, 순시유량, 적산유량, 온도
  TargetDataType.SWF.DI, // 팬, 히터 운전상태
  TargetDataType.SWF.INFO,
];

const INFO_CACHE = {};

const operationStateELe = contents.querySelector(`[key="operation_state"]`);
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
   * @param {number} data.virus_inactivation_rate
   * @param {number} data.total_saved_carbon_amount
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
    const targetElement = element.querySelector(`[key="${key}"].num, [key="${key}"].val`);
    if (targetElement) {
      if (isValid(value)) {
        const roundedValue = Number(value.toFixed(fixed));
        targetElement.textContent = getFormatter(fixed).format(roundedValue);
      } else {
        targetElement.textContent = '--';
      }
    }
  };

  updateValue(contents, 'flowmeter_inst_val', data.flowmeter_inst_val, 1);    // 순시유량
  updateValue(contents, 'flowmeter_accum_val', data.flowmeter_accum_val, 0);  // 적산유량
  updateValue(contents, 'evalve_openrate_val', data.evalve_openrate_val, 0);  // 개도율
  updateValue(contents, 'pipe_pressure_val', data.pipe_pressure_val, 1);      // 관압
  updateValue(contents, 'ctrlbox_temp_val', data.ctrlbox_temp_val, 2);        // 온도
  updateValue(contents, 'driving_emission_val', data.driving_emission_val, 2);// 배출량

  updateValue(contents, 'total_saved_carbon_amount', data.total_saved_carbon_amount, 1);// 절감탄소량
  updateValue(contents, 'food_poison_index', data.food_poison_index, 2);// 식중독 지수

  virusInactivationRateEle = contents.querySelector(`[key="virus_inactivation_rate"]`);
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
    
    foodPoisonLevelEle = contents.querySelector(`img[key="food_poison_level"]`);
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

/**
   * 
   * @param {Object} data 
   * @param {number} data.operation_start_time
   * @param {number} data.operation_end_time
   * @param {string} dt
   */
const updateInfoData = (data, dt) => {
  const parsedDt = parseDt(dt);
  if (parsedDt <= getInfoDt(contents)) return false;
  setInfoDt(contents, parsedDt.getTime());

  if (data === null) {
    openFailPop('장치로부터 잘못된 형식의 디지털 입력을 수신 받아 표시할 수 없는 데이터가 존재합니다.');
    return false;
  }

  const updateTime = (key, value) => {
    const targetElement = contents.querySelector(`span[key="${key}"]`);
    if (targetElement) {
      if (typeof value === 'string' && value.length === 4) {
        targetElement.textContent = `${value[0]}${value[1]}:${value[2]}${value[3]}`;
      } else {
        targetElement.textContent = '--:--';
      }
    }
  };

  updateTime(`operation_start_time`, data.operation_start_time);
  updateTime(`operation_end_time`, data.operation_end_time);

  Object.assign(INFO_CACHE, data);

  checkOperationTime();
  return true;
};

// 구독된 장치에서 새로운 데이터 수신
socket.on("deviceData", (data) => {
  if (data.event === TargetDataType.SWF.AI) {
    updateAnalogData(data.data, data.dt);
  }
  else if (data.event === TargetDataType.SWF.DI) {
    updateDigitalData(data.data, data.dt);
  }
  else if (data.event === TargetDataType.SWF.INFO) {
    updateInfoData(data.data, data.dt);
  }
  else {
    if (!data.localEvent)
      console.error('Receipt of device data in an unexpected format :', data);
  }
});