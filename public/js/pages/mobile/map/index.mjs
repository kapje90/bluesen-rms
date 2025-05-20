import {
  socket,
  TargetDataType,
  isValid,
  parseDt
} from "/js/common/socketClient.mjs";
import "/js/common/firebase.mjs";
import "/js/common/customSelect.mjs";
import { openFailPop } from '/js/include/mobile/fail-pop.mjs';

const NO_DATA = `<div class="no_data_layout no_padding"><div class="icon"><img src="/images/mobile/icon_file.svg" alt=""></div><p>등록된 정보가 없습니다.</p></div>`;

const urlManager = {
  getUrlParams() {
    const searchParams = new URLSearchParams(window.location.search);
    return {
      areaFilter: searchParams.get('area') || null,     // 지역 선택
      faultFilter: searchParams.get('fault') === 'true' // 장애 필터
    };
  },

  updateUrlParams() {
    const searchParams = new URLSearchParams(window.location.search);
    const params = {
      area: currentStatus.areaFilter,
      fault: currentStatus.faultFilter,
    };

    if (params.area === null) {
      searchParams.delete('area');
    } else {
      searchParams.set('area', params.area);
    }

    if (params.fault) {
      searchParams.set('fault', 'true');
    } else {
      searchParams.delete('fault');
    }

    const newUrl = `${window.location.pathname}${searchParams.toString() ? '?' + searchParams.toString() : ''}`;
    window.history.replaceState({}, '', newUrl);
  }
};

const currentStatus = urlManager.getUrlParams();

if (currentStatus.areaFilter) {
  const regionFilter = document.querySelector('select[name=region-filter]');
  regionFilter.value = currentStatus.areaFilter;
}

if (currentStatus.faultFilter) {
  const type01Button = document.querySelector('.page_name.home_list .top_control .right_a > button.type01');
  type01Button.classList.add('active');
}

const getDateBefore2Hour = () => {
  const now = new Date();
  const twoPreviousHours = new Date(now.getTime() - (2 * 60 * 60 * 1000));
  return twoPreviousHours;
};

const getAllDeviceWithSrnAndType = () => {
  const deviceElements = document.querySelectorAll('.con_list.text a[srn]');
  const srnList = Array.from(deviceElements)
    .map(element => ({
      srn: element.getAttribute('srn'),
      devicetype: element.getAttribute('type'),
    }));

  return srnList;
};

const getAllFaultDeviceSrns = () => {
  const deviceElements = document.querySelectorAll('.con_list.text a[srn]:not([style*="display: none"])');
  const srnList = Array.from(deviceElements)
    .map(element => element.getAttribute('srn'))
    .filter(srn => srn);

  return srnList;
};

const countAllRenderedDevices = () => document.querySelectorAll('.con_list.text a[srn]:not([style*="display: none"])').length;

const countAllRenderedFaultDevices = () => {
  const deviceElements = document.querySelectorAll(
    '.con_list.text a[srn]:not([style*="display: none"]) .state div[key="is_longtime_ago_data"].disorder'
  );

  return deviceElements.length;
};

const currentAlarmListEle = document.getElementById('current-alarm-list');
const currentAlarmObj = JSON.parse(currentAlarmListEle.getAttribute('value'));
Object.entries(currentAlarmObj).forEach(([key, value]) => {
  currentAlarmObj[key] = new Set(value);
});
const currentAlarmRecogObj = {};

const alarmStartDateEle = document.getElementById('alarm-start-date');
const alarmStartDate = new Date(JSON.parse(alarmStartDateEle.getAttribute('value')));

// 디바운스 유틸리티 함수
const debounce = (fn, delay = 300) => {
  let timeoutId;

  return (...args) => {
    clearTimeout(timeoutId);

    timeoutId = setTimeout(() => {
      fn.apply(null, args);
    }, delay);
  };
};

// 실제 DOM 업데이트를 수행하는 함수
const updateAlarmCount = () => {
  if (currentStatus.faultFilter) {
    const srns = getAllFaultDeviceSrns();
    const all = Object.entries(currentAlarmObj)
      .filter(([value, index]) => srns.includes(value))
      .map(([value, index]) => index.size)
      .reduce((a, v) => a + v, 0);

    const recog = Object.values(currentAlarmRecogObj)
      .filter(([value, index]) => srns.includes(value))
      .map(([value, index]) => index.size)
      .reduce((a, v) => a + v, 0);

    document.querySelector('.page_name .grid_wrap .two.sub_con_01').textContent = all;
    document.querySelector('.page_name .grid_wrap .two.sub_con_02').textContent = recog;
  }
  else {
    const all = Object.values(currentAlarmObj)
      .map(value => value.size)
      .reduce((a, v) => a + v, 0);

    const recog = Object.values(currentAlarmRecogObj)
      .map(value => value.size)
      .reduce((a, v) => a + v, 0);

    document.querySelector('.page_name .grid_wrap .two.sub_con_01').textContent = all;
    document.querySelector('.page_name .grid_wrap .two.sub_con_02').textContent = recog;
  }
};

// 디바운스된 버전의 카운트 함수
const countAllAlarm = debounce(updateAlarmCount, 300);

const srnList = getAllDeviceWithSrnAndType();
const tdTypes = {
  ADS: [
    TargetDataType.ADS.DI, // pc 통신 상태, 유량 상태
    TargetDataType.ADS.AI, // 탁도, 염소, 이온, 수온, 전기전도 값
  ],
  UCX: [TargetDataType.UCX.AI],
  P2: [TargetDataType.P2.AI],
  P3: [TargetDataType.P3.AI],
};

// 장치 구독
socket.on("connect", () => {
  socket.emit(TargetDataType.ALARM_MONITORING, "sub");

  for (const device of srnList) {
    const srn = device.srn;

    if (tdTypes[device.devicetype]) {
      const tdType = tdTypes[device.devicetype];
      socket.emit("subToDevice", { srn, tdType });
    }

    if (currentAlarmObj[srn]) {
      for (const alarmId of currentAlarmObj[srn]) {
        const targetType = TargetDataType[device.devicetype];
        if (targetType) {
          socket.emit("subToDevice", {
            srn,
            tdType: targetType.ALARM_MONITOR,
            detail: alarmId
          });
          socket.emit("subToDevice", {
            srn,
            tdType: targetType.ALARM_MONITOR,
            detail: `${alarmId}/recog`
          });
        }
      }
    }
  }
});

// 요청에 대한 응답: 성공
socket.on("success", (data) => {
  if (data.event === 'subToDevice') {
    for (const device of srnList) {
      if (data.request) {
        const requestData = {
          srn: device.srn,
          tdType: data.request.tdType,
        };

        if (data.request.tdType === "Alarm/Monitor" && data.request.detail)
          requestData.detail = data.request.detail;

        socket.emit("requestData", requestData);
      }
    }
  }
  console.log('socket response succes', data);
});

// 요청에 대한 응답: 실패
socket.on("error", (data) => {
  console.error("socket response error", data.code);
});

class Device {
  UCXKeyToTitle = {
    ph_val: '수소이온(1)',
    cl_val: '잔류염소(1)',
    tu_val: '탁도(1)',
    ec_val: '전기전도도(1)',
    watertemp_val: '수온(1)',
    color_val: '수질계 색도(1)',
    ph2_val: '수소이온(2)',
    cl2_val: '잔류염소(2)',
    tu2_val: '탁도(2)',
    ec2_val: '전기전도도(2)',
    watertemp2_val: '수온(2)',
    color2_val: '색도(2)',
    sample_water_stts: 'Flow',
  };

  /**
   * 
   * @param {Array<Element>|Element} elements 
   */
  constructor(elements) {
    this.elements = Array.isArray(elements) ? elements : [elements];
    this._element = this.elements[0];
  }
  _setAttribute(attr, value) { this.elements.forEach(element => element.setAttribute(attr, value)); }
  _getAttribute(attr) { return this._element && this._element.getAttribute(attr); }
  _getTextContent(query) {
    const element = this._element && this._element.querySelector(query);
    return (element && element.textContent) || '';
  }
  _parseDt(s) {
    if (s.length !== 15) return null;
    return new Date(Date.UTC(
      Number(s[0] + s[1] + s[2] + s[3]),
      Number(s[4] + s[5]) - 1,
      Number(s[6] + s[7]),
      Number(s[9] + s[10]),
      Number(s[11] + s[12]),
      Number(s[13] + s[14])
    ));
  }

  getSrn() { return this._getAttribute("srn"); }
  getCity() { return this._getAttribute("city"); }
  getLat() { return parseFloat(this._getAttribute("lat")); }
  getLng() { return parseFloat(this._getAttribute("lng")); }
  getAddress() { return this._getTextContent('.tit .text'); }
  getDeviceType() { return this._getAttribute("type"); }
  getMeasurements() {
    return {
      turbidity: this._getTextContent('[key="i5_tu_val"]'),
      chlorine: this._getTextContent('[key="i5_cl_val"]'),
      ph: _this.getTextContent('[key="i5_ph_val"]'),
      conductivity: this._getTextContent('[key="i5_ec_val"]'),
    };
  }
  isnotLongtimeAgoData() {
    const stateDiv = this._element && this._element.querySelector('.state');
    const indicator = stateDiv && stateDiv.querySelector('div[key="is_longtime_ago_data"]');
    return indicator && indicator.classList.contains('normal');
  }
  getAiDt() { return Number(this._getAttribute("ai-ads-dt") || '0'); }
  setAiDt(value) { this._setAttribute('ai-ads-dt', value); }
  getDiDt() { return Number(this._getAttribute("di-ads-dt") || '0'); }
  setDiDt(value) { this._setAttribute('di-ads-dt', value); }
  getInnerHtml() { return this._element && this._element.cloneNode(true); }
  getFault() {
    return !this.isnotLongtimeAgoData();
  }
  hide() { this.elements.forEach(ele => (ele.style.display = 'none')); }
  show() { this.elements.forEach(ele => (ele.style.cssText = '')); }
  getDataStatus() { return this._getAttribute("data-status"); }
  setDataStatus(value) { this.elements.forEach(ele => (ele.setAttribute('data-status', value))); }

  checkLongtimeAgo() {
    const aiDt = this.getAiDt();
    const diDt = this.getDiDt();
    const before2Hour = getDateBefore2Hour();

    let isConnected = true;
    if (aiDt < before2Hour && diDt < before2Hour) isConnected = false;

    for (const element of this.elements) {
      const stateDiv = element.querySelector('.state');
      const indicator = stateDiv && stateDiv.querySelector('div[key="is_longtime_ago_data"]');
      if (indicator) {
        indicator.className = `sq ${isConnected ? 'normal' : 'disorder'}`;
        const img = indicator.getElementsByTagName('img');
        if (img[0]) {
          img[0].src = isConnected ? '/images/mobile/icon_spread_green.svg' : '/images/mobile/icon_spread_gray.svg';
        }
      }
    }

    document.querySelector('.page_name .grid_wrap .sub_con_01').textContent =
      countAllRenderedDevices();
    document.querySelector('.page_name .grid_wrap .sub_con_02').textContent =
      countAllRenderedFaultDevices();
  }

  /**
   * 
   * @param {Object} data 
   * @param {number} data.i5_ph_val
   * @param {number} data.i5_cl_val
   * @param {number} data.i5_tu_val
   * @param {number} data.i5_ec_val
   * 
   * @param {number} data.ph_val
   * @param {number} data.cl_val
   * @param {number} data.tu_val
   * @param {number} data.ec_val
   * @param {number} data.watertemp_val
   * @param {number} data.color_val
   * @param {number} data.ph2_val
   * @param {number} data.cl2_val
   * @param {number} data.tu2_val
   * @param {number} data.ec2_val
   * @param {number} data.watertemp2_val
   * @param {number} data.color2_val
   * @param {number} data.sample_water_stts
   * @param {string} dt
   */
  updateAnalogData(data, dt) {
    const parsedDt = this._parseDt(dt);
    if (parsedDt <= this.getAiDt()) return false;
    this.setAiDt(parsedDt.getTime());

    if (data === null) {
      openFailPop(`${this.getSrn()}장치로부터 잘못된 형식의 아날로그 입력을 수신 받아 표시할 수 없는 데이터가 존재합니다.`);
      return false;
    }

    const deviceType = this.getDeviceType();

    if (deviceType === 'ADS') {
      const updateValue = (element, key, value) => {
        const targetElement = element.querySelector(`[key="${key}"].con`);
        if (targetElement) {
          targetElement.textContent = isValid(value) && value.toFixed(3) || '--';
        }
      };
      this.elements.forEach(element => {
        updateValue(element, 'i5_tu_val', data.i5_tu_val); // 탁도
        updateValue(element, 'i5_cl_val', data.i5_cl_val); // 잔류염소
        updateValue(element, 'i5_ph_val', data.i5_ph_val); // 수소이온
        updateValue(element, 'i5_ec_val', data.i5_ec_val); // 전기전도도
      });
    }
    else {
      const updateValue = (element, key, title, value) => {
        const targetElement = element.querySelector(`[key="${key}"].con`);
        if (targetElement) {
          targetElement.previousElementSibling.textContent = title;
          targetElement.textContent = isValid(value) && value.toFixed(3) || '--';
        }
      };
      this.elements.forEach(element => {
        let index = 0;
        if (data.ph_val !== undefined && index < 3) {
          updateValue(element, `sensor-${index + 1}`, this.UCXKeyToTitle['ph_val'], data.ph_val);
          index += 1;
        }
        if (data.cl_val !== undefined && index < 3) {
          updateValue(element, `sensor-${index + 1}`, this.UCXKeyToTitle['cl_val'], data.cl_val);
          index += 1;
        }
        if (data.tu_val !== undefined && index < 3) {
          updateValue(element, `sensor-${index + 1}`, this.UCXKeyToTitle['tu_val'], data.tu_val);
          index += 1;
        }
        if (data.ec_val !== undefined && index < 3) {
          updateValue(element, `sensor-${index + 1}`, this.UCXKeyToTitle['ec_val'], data.ec_val);
          index += 1;
        }
        if (data.watertemp_val !== undefined && index < 3) {
          updateValue(element, `sensor-${index + 1}`, this.UCXKeyToTitle['watertemp_val'], data.watertemp_val);
          index += 1;
        }
        if (data.color_val !== undefined && index < 3) {
          updateValue(element, `sensor-${index + 1}`, this.UCXKeyToTitle['color_val'], data.color_val);
          index += 1;
        }
        if (data.ph2_val !== undefined && index < 3) {
          updateValue(element, `sensor-${index + 1}`, this.UCXKeyToTitle['ph2_val'], data.ph2_val);
          index += 1;
        }
        if (data.cl2_val !== undefined && index < 3) {
          updateValue(element, `sensor-${index + 1}`, this.UCXKeyToTitle['cl2_val'], data.cl2_val);
          index += 1;
        }
        if (data.tu2_val !== undefined && index < 3) {
          updateValue(element, `sensor-${index + 1}`, this.UCXKeyToTitle['tu2_val'], data.tu2_val);
          index += 1;
        }
        if (data.ec2_val !== undefined && index < 3) {
          updateValue(element, `sensor-${index + 1}`, this.UCXKeyToTitle['ec2_val'], data.ec2_val);
          index += 1;
        }
        if (data.watertemp2_val !== undefined && index < 3) {
          updateValue(element, `sensor-${index + 1}`, this.UCXKeyToTitle['watertemp2_val'], data.watertemp2_val);
          index += 1;
        }
        if (data.color2_val !== undefined && index < 3) {
          updateValue(element, `sensor-${index + 1}`, this.UCXKeyToTitle['color2_val'], data.color2_val);
          index += 1;
        }
        if (data.sample_water_stts !== undefined && index < 3) {
          const targetElement = element.querySelector(`[key="sensor-${index + 1}"].con`);
          if (targetElement) {
            targetElement.previousElementSibling.textContent = this.UCXKeyToTitle['sample_water_stts'];
            targetElement.textContent = data.sample_water_stts ? '정상' : '체크';
            const parentLi = targetElement.closest('li') || null;
            if (parentLi) {
              data.sample_water_stts ? parentLi.classList.remove('chk_mark') : parentLi.classList.add('chk_mark');
            }
          }
          index += 1;
        }
      });
    }

    this.checkLongtimeAgo();

    return true;
  }

  /**
   * 
   * @param {Object} data 
   * @param {boolean} data.i5_sample_water_stts
   * @param {string} dt
   */
  updateDigitalData(data, dt) {
    const parsedDt = this._parseDt(dt);
    if (parsedDt <= this.getDiDt()) return false;
    this.setDiDt(parsedDt.getTime());

    if (data === null) {
      openFailPop(`${this.getSrn()}장치로부터 잘못된 형식의 디지털 입력을 수신 받아 표시할 수 없는 데이터가 존재합니다.`);
      return false;
    }

    this.elements.forEach(element => {
      // Flow 통신 상태 업데이트
      {
        const targetElement = element.querySelector(`[key="i5_sample_water_stts"].con`);
        if (targetElement) {
          targetElement.textContent = data.i5_sample_water_stts ? '정상' : '체크';
          const parentLi = targetElement.closest('li') || null;
          if (parentLi) {
            data.i5_sample_water_stts ? parentLi.classList.remove('chk_mark') : parentLi.classList.add('chk_mark');
          }
        }
      }
    });

    this.checkLongtimeAgo();

    return true;
  }
}

/**
 * 
 * @param {string} srn 
 * @returns 
 */
const getDeviceBySrn = (srn) => {
  const box = document.querySelectorAll(`.con_list .box[srn="${srn}"]`);

  return box.length > 0 ? new Device(Array.from(box)) : null;
};

const getDevices = () => {
  const boxes = document.querySelectorAll('.con_list .box[srn]');

  return Array.from(boxes).map(box => new Device(box));
};

class MarkerManager {
  static CENTER = kakao && new kakao.maps.LatLng(36.5, 127.5);
  static currentMark = null;
  static currentMarkClear() {
    if (MarkerManager.currentMark) {
      MarkerManager.currentMark.setImage(
        new kakao.maps.MarkerImage(
          MarkerManager.currentMark.imageSrc,
          new kakao.maps.Size(35, 35)
        )
      );
      const infoBox = document.querySelector('.map_layer_mk');
      infoBox.classList.remove('active');
      infoBox.innerHTML = '';
      MarkerManager.currentMark = null;
    }
  }

  constructor(map) {
    this.markers = new Map();
    this.clusterer = new kakao.maps.MarkerClusterer({
      map,
      averageCenter: true,
      minLevel: 10
    });
  }

  /**
   * 
   * @param {Device} device 
   * @param {boolean} [isBig=false] 
   * @returns 
   */
  static getMarkerImgSrc(device, isBig = false) {
    const status = device.isnotLongtimeAgoData();
    if (status === true) {
      return isBig ? '/images/mobile/icon_marker_green_big.svg' : '/images/mobile/icon_marker_green.svg';
    } else if (status === false) {
      return isBig ? '/images/mobile/icon_marker_orange_big.svg' : '/images/mobile/icon_marker_orange.svg';
    }
    return null;
  }

  addMarker(srn, marker) {
    this.markers.set(srn, marker);
    marker.inClusterer = true;
    if (currentStatus.areaFilter) {
      const device = getDeviceBySrn(srn) || {};
      if (currentStatus.areaFilter === device.getCity()) {
        this.clusterer.addMarker(marker);
      }
      else {
        marker.inClusterer = false;
        device.hide();
      }
    }
    else {
      this.clusterer.addMarker(marker);
    }
  }

  addMarkerInClusterer(srn) {
    const marker = this.markers.get(srn);
    if (!marker.inClusterer) {
      marker.inClusterer = true;
      this.clusterer.addMarker(marker);
    }
  }

  removeMarkerInClusterer(srn) {
    const marker = this.markers.get(srn);
    if (marker.inClusterer) {
      marker.inClusterer = false;
      this.clusterer.removeMarker(marker);
    }
  }

  getMarker(srn) {
    return this.markers.get(srn);
  }

  /**
   * 
   * @param {Device} device 
   */
  updateMarkerImgSrc(device) {
    const marker = this.getMarker(device.getSrn());
    if (marker) {
      const isBig = marker === MarkerManager.currentMark;
      const newImageSrc = MarkerManager.getMarkerImgSrc(device, isBig);
      const newImage = new kakao.maps.MarkerImage(
        newImageSrc,
        isBig ? new kakao.maps.Size(50, 50) : new kakao.maps.Size(35, 35)
      );
      marker.setImage(newImage);
      marker.imageSrc = newImageSrc;
    }
  }

  updateMarkerPosition(srn, lat, lng) {
    const marker = this.markers.get(srn);
    if (marker) {
      const newPosition = new kakao.maps.LatLng(lat, lng);
      marker.setPosition(newPosition);
    }
  }

  calculateBounds() {
    const bounds = new kakao.maps.LatLngBounds();
    const markers = this.clusterer.getMarkers();
    markers.forEach(marker => {
      bounds.extend(marker.getPosition());
    });

    if (!markers.length) {
      bounds.extend(MarkerManager.CENTER);
    }

    return bounds;
  }
}


const createMap = () => {
  if (!kakao) {
    // TODO: 추후 UI 처리 필요
    return;
  }

  const mapContainer = document.getElementById('map');
  const mapOption = {
    center: MarkerManager.CENTER,
    level: 4
  };

  const map = new kakao.maps.Map(mapContainer, mapOption);
  const markerManager = new MarkerManager(map);

  const devices = getDevices();
  devices.forEach(value => {
    const position = new kakao.maps.LatLng(value.getLat(), value.getLng());

    const imageSrc = MarkerManager.getMarkerImgSrc(value);

    const markerImage = new kakao.maps.MarkerImage(imageSrc, new kakao.maps.Size(35, 35));
    const marker = new kakao.maps.Marker({
      position,
      title: value.getAddress(),
      image: markerImage
    });
    marker.deviceSrn = value.getSrn();
    if (imageSrc) marker.imageSrc = imageSrc;

    kakao.maps.event.addListener(map, 'click', () => {
      if (MarkerManager.currentMark) {
        const originalImageSrc = MarkerManager.currentMark.imageSrc;
        MarkerManager.currentMark.setImage(new kakao.maps.MarkerImage(originalImageSrc, new kakao.maps.Size(35, 35)));

        MarkerManager.currentMark = null;
      }

      const infoBox = document.querySelector('.map_layer_mk');

      if (infoBox.innerHTML) {
        infoBox.classList.remove('active');
        infoBox.innerHTML = '';
      }
    });

    kakao.maps.event.addListener(marker, 'click', () => {
      if (MarkerManager.currentMark) {
        const originalImageSrc = MarkerManager.currentMark.imageSrc;
        MarkerManager.currentMark.setImage(new kakao.maps.MarkerImage(originalImageSrc, new kakao.maps.Size(35, 35)));
      }

      const newImageSrc = MarkerManager.getMarkerImgSrc(value, true);

      if (newImageSrc)
        marker.setImage(new kakao.maps.MarkerImage(newImageSrc, new kakao.maps.Size(50, 50)));

      MarkerManager.currentMark = marker;

      const infoBox = document.querySelector('.map_layer_mk'); // 정보를 표시할 HTML 요소
      infoBox.classList.add('active'); // 활성화 클래스 추가
      infoBox.innerHTML = '';
      infoBox.appendChild(value.getInnerHtml());
    });

    markerManager.addMarker(value.getSrn(), marker);
  });

  const bounds = markerManager.calculateBounds();
  map.setBounds(bounds);

  map.update = () => {
    map.relayout();
    getDevices().forEach(device => {
      if (currentStatus.faultFilter) {
        if (device.getFault()) {
          if (currentStatus.areaFilter && currentStatus.areaFilter !== device.getCity()) {
            device.hide();
            markerManager.removeMarkerInClusterer(device.getSrn());
          }
          else {
            device.show();
            markerManager.addMarkerInClusterer(device.getSrn());
          }
        }
        else {
          device.hide();
          markerManager.removeMarkerInClusterer(device.getSrn());
        }
      }
      else {
        if (currentStatus.areaFilter && currentStatus.areaFilter !== device.getCity()) {
          device.hide();
          markerManager.removeMarkerInClusterer(device.getSrn());
        }
        else {
          device.show();
          markerManager.addMarkerInClusterer(device.getSrn());
        }
      }

      device.checkLongtimeAgo();
    });
    map.setBounds(markerManager.calculateBounds());
    updateAlarmCount();

    document.querySelector('.page_name .grid_wrap .sub_con_01').textContent = countAllRenderedDevices();
    document.querySelector('.page_name .grid_wrap .sub_con_02').textContent = countAllRenderedFaultDevices();

    const noDataLayout = document.querySelector('.no_data_layout');
    noDataLayout && noDataLayout.remove();
    if (markerManager.markers.size !== undefined && !markerManager.clusterer.getMarkers().length) {
      document.querySelector('.con_list.text').insertAdjacentHTML('beforeend', NO_DATA);
    }
  };

  return { map, markerManager };
};

const checkTimer = setInterval(
  () => {
    const srns = getAllDeviceWithSrnAndType();
    for (const srn of srns) {
      const device = getDeviceBySrn(srn.srn);
      device.checkLongtimeAgo();
    }
    console.log('장치 통신상태 확인 완료');
  },
  10 * 60 * 1000 // 10분
);

const { map, markerManager } = createMap();
const type02Button = document.querySelector('.page_name.home_list .top_control .right_a > button.type02');
const tabControl = document.querySelector('.page_name.home_list .tab_control');
const contents_map = document.querySelector('.page_name.home_list .con_list.map');
const contents_text = document.querySelector('.page_name.home_list .con_list.text');
const buttonText = type02Button.querySelector('.text');
const buttonImage = type02Button.querySelector('i img');

type02Button.addEventListener('click', () => {
  if (contents_map.classList.contains('active')) {
    tabControl.style.display = 'none';
    contents_map.classList.remove('active');
    contents_text.classList.add('active'); // 텍스트 콘텐츠 활성화
    buttonText.textContent = '지도'; // 텍스트 변경
    buttonImage.src = '/images/mobile/icon_list.svg';
  } else {
    tabControl.style.display = 'flex';
    contents_map.classList.add('active'); // 지도 콘텐츠 활성화
    contents_text.classList.remove('active'); // 텍스트 콘텐츠 비활성화
    buttonText.textContent = '목록'; // 원래 텍스트로 복구
    buttonImage.src = '/images/mobile/icon_list_active.svg';
  }

  map.update();
});

const type01Button = document.querySelector('.page_name.home_list .top_control .right_a > button.type01');
type01Button.addEventListener('click', () => {
  MarkerManager.currentMarkClear();
  if (type01Button.classList.contains('active')) { // 장애 필터 해제
    type01Button.classList.remove('active');
    currentStatus.faultFilter = false;
  }
  else { // 장애 필터
    type01Button.classList.add('active');
    currentStatus.faultFilter = true;
  }

  urlManager.updateUrlParams({
    area: currentStatus.areaFilter,
    fault: currentStatus.faultFilter
  });

  map.update();
});

const regionFilter = document.querySelector('select[name=region-filter]');
regionFilter.addEventListener('change', () => {
  const checked = document.querySelector("select[name=region-filter] option:checked").value;

  if (checked === '$all') {
    currentStatus.areaFilter = null;
  }
  else {
    currentStatus.areaFilter = checked;
  }

  urlManager.updateUrlParams({
    area: currentStatus.areaFilter,
    fault: currentStatus.faultFilter
  });

  map.update();
});

// 구독된 장치에서 새로운 데이터 수신
socket.on("deviceData", (data) => {
  const device = getDeviceBySrn(data.srn);
  if (!device) {
    console.error(`Device data received without device serial number :`, data);
    return;
  }

  const deviceType = device.getDeviceType();
  if (
    !data.localEvent &&
    device.getDataStatus() !== 'steady' &&
    tdTypes[deviceType] &&
    tdTypes[deviceType].includes(data.event)
  ) {
    device.setDataStatus('steady');
  }

  let isUpdate = false;
  if (data.event === TargetDataType.ADS.AI) {
    isUpdate = device.updateAnalogData(data.data, data.dt);
  }
  else if (data.event === TargetDataType.ADS.DI) {
    isUpdate = device.updateDigitalData(data.data, data.dt);
  }
  else if (data.event.startsWith('Alarm/Monitor/')) {
    const rn = data.event.replace('Alarm/Monitor/', '').replace('/recog', '');
    if (data.event.endsWith('/recog')) {
      const srn = data.srn;
      const dataDt = parseDt(data.dt);
      if (currentAlarmObj[srn] && alarmStartDate <= dataDt) {
        if (!currentAlarmRecogObj[srn]) currentAlarmRecogObj[srn] = new Set();

        currentAlarmRecogObj[srn].add(rn);
        countAllAlarm();
      }
    }
    // else if (data.data && data.data.alarm_state === 0) {
    //   if (currentAlarmObj[data.srn]) {
    //     currentAlarmObj[data.srn].delete(rn);
    //   }
    //   if (currentAlarmRecogObj[data.srn]) {
    //     currentAlarmRecogObj[data.srn].delete(rn);
    //   }
    //   countAllAlarm();
    // }
  }
  else {
    if (!data.localEvent)
      console.error('Receipt of device data in an unexpected format :', data);
  }

  // map update
  if (isUpdate) {
    if (markerManager) {
      if (map && currentStatus.faultFilter) {
        if (device.getFault() && (!currentStatus.areaFilter || currentStatus.areaFilter === device.getCity())) {
          device.show();
          markerManager.addMarkerInClusterer(data.srn);
        }
        else {
          device.hide();
          markerManager.removeMarkerInClusterer(data.srn);
        }
      }
      markerManager.updateMarkerImgSrc(device);
    }
  }
});

const findLatestDate = () => {
  let latestDate = new Date(0);

  Object.values(currentAlarmObj).forEach(dateStr => {
    const date = new Date(dateStr);

    if (!isNaN(date) && date > latestDate) {
      latestDate = date;
    }
  });

  return latestDate;
};

socket.on(TargetDataType.ALARM_MONITORING, (recive) => {
  if (recive.type === 'sub') {
    const date = findLatestDate();
    socket.emit(
      TargetDataType.ALARM_MONITORING,
      {
        type: 'newAlarm',
        date: new Date(Number(date) + 1)
      }
    );
  }
  else if (recive.type === 'newAlarm') {
    for (const item of recive.data) {
      socket.emit("subToDevice", {
        srn: item.srn,
        tdType: TargetDataType.ADS.ALARM_MONITOR,
        detail: `${item.key}/recog`
      });

      if (!currentAlarmObj[item.srn]) {
        currentAlarmObj[item.srn] = new Set();
      }
      currentAlarmObj[item.srn].add(item.key);
    }

    countAllAlarm();
  }
});