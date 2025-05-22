import "/js/common/firebase.mjs";
import "/js/common/customSelect.mjs";
import { authenticatedFetch, getCsrfToken } from '/js/common/authenticatedFetch.mjs';
import { RapidClickDetector } from '/js/common/rapidClickDetector.mjs';
import {
  socket,
  TargetDataType,
  isValid,
  parseDt
} from "/js/common/socketClient.mjs";

const urlManager = {
  DEFAULT_TYPE_LIST: ['ADS', 'DISPENSER', 'AQUA20005X', 'UCX', 'P2', 'P3', 'AQUA20006P'],
  UCX_TYPE_LIST: ['AQUA20005X', 'UCX', 'P2', 'P3', 'AQUA20006P'],
  getUrlParams() {
    const searchParams = new URLSearchParams(window.location.search);
    const typeList = searchParams.getAll('type');
    return {
      areaFilter: searchParams.get('area') || null,     // 지역 선택
      faultFilter: searchParams.get('fault') === 'true',// 장애 필터
      typeFilter: searchParams.get('type') === 'null' ?
        [] :
        typeList.length ? typeList : urlManager.DEFAULT_TYPE_LIST,   // 장치 타입
    };
  },

  updateUrlParams() {
    const searchParams = new URLSearchParams(window.location.search);
    const params = {
      area: currentStatus.areaFilter,
      fault: currentStatus.faultFilter,
      type: currentStatus.typeFilter,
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

    searchParams.delete('type');
    if (params.type.length && params.type.length < urlManager.DEFAULT_TYPE_LIST.length) {
      params.type.forEach(type => searchParams.append('type', type));
    } else if (params.type.length === 0) {
      searchParams.set('type', 'null');
    }

    const newUrl = `${window.location.pathname}${searchParams.toString() ? '?' + searchParams.toString() : ''}`;
    window.history.replaceState({}, '', newUrl);
  }
};

const currentStatus = urlManager.getUrlParams();

const getDateBefore2Hour = () => {
  const now = new Date();
  const twoPreviousHours = new Date(now.getTime() - (2 * 60 * 60 * 1000));
  return twoPreviousHours;
};

const getAllDeviceWithSrnAndType = () => {
  const deviceElements = document.querySelectorAll('.table_wrap tr[srn]');
  const srnList = Array.from(deviceElements)
    .map(element => ({
      srn: element.getAttribute('srn'),
      devicetype: element.getAttribute('devicetype'),
    }));

  return srnList;
};

const getFillterdDeviceSrns = () => {
  const deviceElements = document.querySelectorAll('.table_wrap tr[srn]');
  const srnList = Array.from(deviceElements)
    .filter(element => element.style.display !== 'none')
    .map(element => element.getAttribute('srn'));

  return srnList;
};

const currentAlarmListEle = document.getElementById('current-alarm-list');
const currentAlarmObj = JSON.parse(currentAlarmListEle.getAttribute('value'));
Object.entries(currentAlarmObj).forEach(([key, value]) => {
  currentAlarmObj[key] = new Set(value);
});
const currentAlarmRecogObj = {};

const debounce = (fn, delay = 300) => {
  let timeoutId;

  return (...args) => {
    clearTimeout(timeoutId);

    timeoutId = setTimeout(() => {
      fn.apply(null, args);
    }, delay);
  };
};

const alarmStartDateEle = document.getElementById('alarm-start-date');
const alarmStartDate = new Date(JSON.parse(alarmStartDateEle.getAttribute('value')));

const updateAlarmCount = () => {
  const srns = getFillterdDeviceSrns();
  const all = Object.entries(currentAlarmObj)
    .filter(([key, _]) => srns.includes(key))
    .map(([_, value]) => value.size)
    .reduce((a, v) => a + v, 0);
  const recog = Object.entries(currentAlarmRecogObj)
    .filter(([key, _]) => srns.includes(key))
    .map(([_, value]) => value.size)
    .reduce((a, v) => a + v, 0);

  document.querySelector('.tab_control div:nth-child(2) .con.type02').textContent = all;
  document.querySelector('.tab_control div:nth-child(2) .con.type01').textContent = recog;
};

const countAllAlarm = debounce(updateAlarmCount, 300);

const countAllRenderedDevices = () => document.querySelectorAll('.table_st01 tr[srn]:not([style*="display: none"])').length;

const countAllRenderedFaultDevices = () => {
  const deviceElements = document.querySelectorAll(
    '.table_st01 tr[srn]:not([style*="display: none"]) td[key="is_longtime_ago_data"] .deactive'
  );

  return deviceElements.length;
};

const srnList = getAllDeviceWithSrnAndType();
const tdTypes = {
  ADS: [
    TargetDataType.ADS.DI, // pc 통신 상태, 유량 상태
    TargetDataType.ADS.AI, // 탁도, 염소, 이온, 수온, 전기전도 값
  ],
  UCX: [TargetDataType.UCX.AI],
  AQUA20005X: [
    TargetDataType.AQUA20005X.DI,
    TargetDataType.AQUA20005X.AI
  ],
  AQUA20006P: [
    TargetDataType.AQUA20006P.DI,
    TargetDataType.AQUA20006P.AI
  ],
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
  /**
   * 
   * @param {|Element} element 
   */
  constructor(element) {
    this.element = element;
  }
  _getTextContent(q) { return this.element.querySelector(q).textContent; }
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

  getSrn() { return this.element.getAttribute("srn"); }
  getCity() { return this.element.getAttribute("city"); }
  getLat() { return parseFloat(this.element.getAttribute("lat")); }
  getLng() { return parseFloat(this.element.getAttribute("lng")); }
  getAddress() { return this._getTextContent('td[key="address"]'); }
  getDeviceType() { return this.element.getAttribute("deviceType"); }
  isnotLongtimeAgoData() {
    const td = this.element.querySelector('td[key="is_longtime_ago_data"]');
    const div = td.querySelector('div.communication');
    return !div.classList.contains('deactive');
  }
  getAiDt() { return Number(this.element.getAttribute("ai-dt") || '0'); }
  setAiDt(value) { this.element.setAttribute('ai-dt', value); }
  getDiDt() { return Number(this.element.getAttribute("di-dt") || '0'); }
  setDiDt(value) { this.element.setAttribute('di-dt', value); }
  getInnerHtml() { return this.element && this.element.cloneNode(true); }
  getFault() {
    return !this.isnotLongtimeAgoData();
  }
  hide() { this.element.style.display = 'none'; }
  show() { this.element.style.cssText = ''; }
  isShow() { return this.element.style?.display !== 'none'; }
  getDataStatus() { return this.element.getAttribute("data-status"); }
  setDataStatus(value) { this.element.setAttribute('data-status', value); }

  checkLongtimeAgo() {
    const aiDt = this.getAiDt();
    const diDt = this.getDiDt();

    const before2Hour = getDateBefore2Hour();

    let isConnected = true;
    if (aiDt < before2Hour && diDt < before2Hour) isConnected = false;

    const td = this.element.querySelector('td[key="is_longtime_ago_data"]');
    const div = td.querySelector('div.communication');
    div.classList = `in_text communication ${isConnected ? '' : 'deactive'}`;
    const img = div.querySelector('img');
    img.src = isConnected ? '/images/desktop/icon_spread_green.svg' : '/images/desktop/icon_spread_gray.svg';

    document.querySelector('.tab_control div:nth-child(1) .con.type01').textContent =
      countAllRenderedDevices();
    document.querySelector('.tab_control div:nth-child(1) .con.type02').textContent =
      countAllRenderedFaultDevices();
  }

  /**
   * 
   * @param {Object} data 
   * // 여기는 ADS
   * @param {number} data.i5_ph_val
   * @param {number} data.i5_cl_val
   * @param {number} data.i5_tu_val
   * @param {number} data.i5_ec_val
   * @param {number} data.i5_water_temp_val
   * @param {number} data.flowmeter_inst_val
   * @param {number} data.evalve_openrate_val
   * // 여기는 계측기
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

    const updateValue = (key, value, fixed = 3) => {
      const targetElement = this.element.querySelector(`td[key="${key}"]`);
      if (targetElement) {
        targetElement.textContent = isValid(value) && value.toFixed(fixed) || '--';
      }
    };

    // ADS
    if (data.i5_tu_val !== undefined)               // 탁도
      updateValue('i5_tu_val', data.i5_tu_val);
    if (data.i5_cl_val !== undefined)               // 잔류염소
      updateValue('i5_cl_val', data.i5_cl_val);
    if (data.i5_ph_val !== undefined)               // 수소이온
      updateValue('i5_ph_val', data.i5_ph_val);
    if (data.i5_ec_val !== undefined)               // 전기전도도
      updateValue('i5_ec_val', data.i5_ec_val, 2);
    if (data.i5_water_temp_val !== undefined)       // 수온
      updateValue('i5_water_temp_val', data.i5_water_temp_val, 2);
    if (data.flowmeter_inst_val !== undefined)      // 순시유량
      updateValue('flowmeter_inst_val', data.flowmeter_inst_val);
    if (data.evalve_openrate_val !== undefined)     // 개도율
      updateValue('evalve_openrate_val', data.evalve_openrate_val, 2);

    // 계측기, 추후 확정되면 작업 예정
    // if (data.ph_val !== undefined)
    //   updateValue();
    // if (data.cl_val !== undefined)
    //   updateValue();
    // if (data.tu_val !== undefined)
    //   updateValue();
    // if (data.ec_val !== undefined)
    //   updateValue();
    // if (data.watertemp_val !== undefined)
    //   updateValue();
    // if (data.color_val !== undefined)
    //   updateValue();
    // if (data.ph2_val !== undefined)
    //   updateValue();
    // if (data.cl2_val !== undefined)
    //   updateValue();
    // if (data.tu2_val !== undefined)
    //   updateValue();
    // if (data.ec2_val !== undefined)
    //   updateValue();
    // if (data.watertemp2_val !== undefined)
    //   updateValue();
    // if (data.color2_val !== undefined)
    //   updateValue();
    if (data.sample_water_stts !== undefined) {
      {
        const targetElement = this.element.querySelector(`td[key="i5_sample_water_stts"] .in_text`);
        if (targetElement) {
          targetElement.classList.remove('red');
          let tag = data.sample_water_stts ? 'blue' : 'red';

          targetElement.classList = `in_text ${tag}`;
          targetElement.textContent = data.sample_water_stts ? '정상' : '체크';
        }
      }
    }

    this.checkLongtimeAgo();

    return true;
  }

  /**
   * 
   * @param {Object} data 
   * @param {boolean} data.i5_sample_water_stts
   * @param {boolean} data.evalve_auto_stts
   * @param {boolean} data.evalve_manual_stts
   * @param {boolean} data.evalve_step_manual_stts
   * @param {string} dt
   */
  updateDigitalData(data, dt) {
    const parsedDt = this._parseDt(dt);
    if (parsedDt <= this.getDiDt()) return false;
    this.setDiDt(parsedDt.getTime());

    // Flow 상태 업데이트
    {
      const targetElement = this.element.querySelector(`td[key="i5_sample_water_stts"] .in_text`);
      if (targetElement) {
        targetElement.classList.remove('red');
        let tag = data.i5_sample_water_stts ? 'blue' : 'red';

        targetElement.classList = `in_text ${tag}`;
        targetElement.textContent = data.i5_sample_water_stts ? '정상' : '체크';
      }
    }

    // 운전 모드 설정
    {
      const targetElement = this.element.querySelector(`td[key="evalve_stts"] .in_text.operation`);
      let tag = '';
      let text = '--';
      if (data.evalve_auto_stts) {
        tag = 'automatic';
        text = '자동';
      }
      else if (data.evalve_manual_stts) {
        tag = 'manual';
        text = '수동';
      }
      else if (data.evalve_step_manual_stts) {
        tag = 'gaedo';
        text = '개도';
      }
      targetElement.classList = `in_text operation ${tag}`;
      targetElement.textContent = text;
    }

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
  const tr = document.querySelector(`.table_wrap tr[srn="${srn}"]`);

  return tr ? new Device(tr) : null;
};

const getDevices = () => {
  const trList = document.querySelectorAll('.table_wrap tr[srn]');

  return Array.from(trList).map(tr => new Device(tr));
};

class PolygonManager {
  static DEFAULT_COLOR = '#fff';
  static DEFAULT_STROKE_COLOR = '#044c7e';

  static areaMarkers = {};
  static areas = [];
  static polygonColors = {};
  static currentPolygon = null;
  static currentMark = null;

  constructor(map, markersData) {
    this.map = map;
    this.markersData = markersData;
    this._init();
  }

  _init() {
    fetch('/json/sido.json')
      .then(response => {
        if (!response.ok) {
          throw new Error();
        }
        return response.json();
      })
      .then(geojson => {
        const units = geojson.features;
        units.forEach((feature) => {
          const geometry = feature.geometry;
          const name = feature.properties.SIG_KOR_NM;

          const area = {
            name: name,
            path: null
          };

          if (geometry.type === 'Polygon') {
            area.path = feature.geometry.coordinates[0].map(coord => {
              return new kakao.maps.LatLng(coord[1], coord[0]);
            });
          } else if (geometry.type === 'MultiPolygon') {
            area.path = [];
            feature.geometry.coordinates.forEach(polygon => {
              const polygonPath = polygon[0].map(coord => {
                return new kakao.maps.LatLng(coord[1], coord[0]);
              });
              area.path.push(polygonPath);
            });
          }

          PolygonManager.areas.push(area);
        });

        PolygonManager.areas.forEach(area => {
          this.createPolygon(area);
          this.addMarkers(area);
        });

        this.map.update();
      })
      .catch(error => {
        console.error('JSON 데이터를 가져오는 중에 오류가 발생했습니다:', error);
      });
  }

  createPolygon(area) {
    PolygonManager.polygonColors[area.name] = PolygonManager.DEFAULT_COLOR;

    const polygon = new kakao.maps.Polygon({
      map: this.map,
      path: area.path,
      strokeWeight: 3,
      strokeColor: PolygonManager.DEFAULT_STROKE_COLOR,
      strokeOpacity: 0.8,
      fillColor: PolygonManager.polygonColors[area.name],
      fillOpacity: 0.3
    });

    // 폴리곤을 area 객체에 추가하여 저장
    area.polygon = polygon;

    // console.log(area);

    // 폴리곤 클릭 이벤트
    kakao.maps.event.addListener(polygon, 'click', () => {
      this.togglePolygonMarkers(area, polygon);
    });

    // 마커 개수 계산
    this.updateCustomOverlay(area);

    const areaSpecial = document.querySelector('.area_special');
    if (areaSpecial) {
      const parentOfParent = areaSpecial.parentElement.parentElement;
      parentOfParent.classList.add('noclick_parents');

      document.querySelectorAll('.area_special').forEach(ttt => {
        ttt.parentElement.classList.add('z_index0');
      });
    }

    // 커스텀 오버레이 클릭 이벤트
    document.addEventListener('click', (event) => {
      if (event.target.classList.contains('area_special')) {
        var areaName = event.target.textContent.split(' ')[0];
        if (area.name == areaName) {
          // alert(`${areaName} 마커..영역 영역이 클릭되었습니다. 함수실행`);
          this.togglePolygonMarkers(area, polygon);
        }
      }
    });

    if (currentStatus.areaFilter === area.name) this.togglePolygonMarkers(area, polygon);
  }

  updateCustomOverlay(area) {
    // 마커 개수 계산
    const areaMarkerData = this.markersData.find((markerData) => {
      return markerData.name === area.name;
    });
    const markers = areaMarkerData.markers.filter(marker => {
      const device = getDeviceBySrn(marker.srn);

      let isShow = true;
      if (currentStatus.faultFilter && !device.getFault()) isShow = false;
      else if (!currentStatus.typeFilter.length) isShow = false;
      else if (currentStatus.typeFilter.length && !currentStatus.typeFilter.includes(device.getDeviceType()))
        isShow = false;
      return isShow;
    });
    const markerCount = areaMarkerData ? markers.length : 0;
    const labelText = `${area.name} <span class="number">${markerCount}</span>`;
    areaMarkerData.ele.innerHTML = labelText;

    if (areaMarkerData) {
      // 폴리곤 중심에 텍스트 표시
      new kakao.maps.CustomOverlay({
        map: map,
        position: areaMarkerData.center,
        content: areaMarkerData.ele,
        zIndex: 100
      });
    }
  }

  togglePolygonMarkers(area, polygon) {
    if (PolygonManager.currentPolygon === polygon) {
      PolygonManager.areas.forEach(a => {
        if (a.polygon) {
          a.polygon.setOptions({ fillColor: PolygonManager.DEFAULT_COLOR });
          PolygonManager.polygonColors[a.name] = PolygonManager.DEFAULT_COLOR;
        }
      });
      document.querySelector('.page_name.dashboard .right_area .top_info .left_tit .sub span').textContent = '전체';
      PolygonManager.currentPolygon = null;
      currentStatus.areaFilter = null;
      urlManager.updateUrlParams();
      map.update();
      return;
    }

    const markers = PolygonManager.areaMarkers[area.name] || []; // 해당 지역의 마커 목록
    const element = document.querySelector('.page_name.dashboard .right_area .top_info .left_tit .sub span');

    if (element) {
      element.textContent = area.name;
    }
    // 다른 폴리곤들의 색상 초기화 및 마커 제거
    PolygonManager.areas.forEach(a => {
      if (a.name !== area.name) {
        // 폴리곤 색상 초기화
        if (a.polygon) {
          a.polygon.setOptions({ fillColor: PolygonManager.DEFAULT_COLOR });
          PolygonManager.polygonColors[a.name] = PolygonManager.DEFAULT_COLOR;
        }
      }
    });

    if (markers.length > 0) {
      markers.forEach(marker => marker.setMap(this.map));
    }

    polygon.setOptions({ fillColor: PolygonManager.DEFAULT_STROKE_COLOR });
    PolygonManager.polygonColors[area.name] = PolygonManager.DEFAULT_STROKE_COLOR;

    PolygonManager.currentPolygon = polygon;
    currentStatus.areaFilter = area.name;
    urlManager.updateUrlParams();
    this.map.update();
  }

  addMarkers(area) {
    const areaMarkerData = this.markersData.find(data => data.name === area.name);

    if (areaMarkerData) {
      PolygonManager.areaMarkers[area.name] = areaMarkerData.markers.map((markerData, index) => {
        // 초기 마커 이미지 설정
        const markerImageSrc = markerData.fault
          ? "/images/desktop/icon_marker_orange.svg"
          : "/images/desktop/icon_marker_green.svg";
        const markerImage = new kakao.maps.MarkerImage(markerImageSrc, new kakao.maps.Size(30, 30));

        // 마커 생성
        const marker = new kakao.maps.Marker({
          position: markerData.position,
          title: markerData.title,
          image: markerImage,
          map: map
        });
        marker.srn = markerData.srn; // 마커 ID 생성

        // 마커 클릭 시 지도 중심 이동 및 큰 이미지로 변경
        kakao.maps.event.addListener(marker, 'click', () => {
          // 동일 마커를 클릭하면 토글로 작동
          if (PolygonManager.currentMark === marker) {
            // 현재 활성화된 마커를 작은 이미지로 돌아가게 설정
            const smallMarkerImageSrc = markerData.fault
              ? "/images/desktop/icon_marker_orange.svg"
              : "/images/desktop/icon_marker_green.svg";
            const smallMarkerImage = new kakao.maps.MarkerImage(smallMarkerImageSrc, new kakao.maps.Size(30, 30));
            marker.setImage(smallMarkerImage);

            // 테이블 행 강조 해제
            const tableRows = document.querySelectorAll('.table_st01 tbody tr[srn]');
            tableRows.forEach(row => row.classList.remove('highlighted'));

            PolygonManager.currentMark = null; // 활성화된 마커 초기화
          }
          else {
            // 지도 중심 이동
            map.setCenter(marker.getPosition());
            map.setLevel(5);

            // 모든 마커를 작은 이미지로 초기화
            this.markersData.forEach(areaData => {
              areaData.markers.forEach(data => {
                const smallMarkerImageSrc = data.fault
                  ? "/images/desktop/icon_marker_orange.svg"
                  : "/images/desktop/icon_marker_green.svg";
                const smallMarkerImage = new kakao.maps.MarkerImage(smallMarkerImageSrc, new kakao.maps.Size(30, 30));
                const marker = PolygonManager.areaMarkers[areaData.name].find(marker => marker.srn === data.srn);
                if (marker)
                  marker.setImage(smallMarkerImage);
              });
            });

            // 클릭된 마커만 큰 이미지로 변경
            const bigMarkerImageSrc = markerData.fault
              ? "/images/desktop/icon_marker_orange_big.svg"
              : "/images/desktop/icon_marker_green_big.svg";
            const bigMarkerImage = new kakao.maps.MarkerImage(bigMarkerImageSrc, new kakao.maps.Size(40, 40));
            marker.setImage(bigMarkerImage);

            // 테이블 행 색상 초기화 후 클릭된 마커의 행만 파란색으로 변경
            const tableRows = document.querySelectorAll('.table_st01 tbody tr[srn]');
            tableRows.forEach(row => row.classList.remove('highlighted')); // 모든 행 초기화

            // 클릭된 마커와 일치하는 테이블 행 찾기
            const correspondingRow = Array.from(tableRows).find(row => {
              const device = new Device(row);
              return device.getSrn() === markerData.srn;
            });

            if (correspondingRow) {
              correspondingRow.classList.add('highlighted');
            }

            PolygonManager.currentMark = marker;
          }
        });

        return marker;
      });
    }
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
      return isBig ? '/images/desktop/icon_marker_green_big.svg' : '/images/desktop/icon_marker_green.svg';
    } else if (status === false) {
      return isBig ? '/images/desktop/icon_marker_orange_big.svg' : '/images/desktop/icon_marker_orange.svg';
    }
    return null;
  }

  /**
   * 
   * @param {Device} device 
   */
  updateMarkerImgSrc(device) {
    const srn = device.getSrn();
    const city = device.getCity();
    const marker = PolygonManager.areaMarkers[city]?.find(m => m.srn === srn);

    if (marker) {
      const isBig = marker === PolygonManager.currentMark;
      const newImageSrc = PolygonManager.getMarkerImgSrc(device, isBig);
      const newImage = new kakao.maps.MarkerImage(
        newImageSrc,
        isBig ? new kakao.maps.Size(50, 50) : new kakao.maps.Size(35, 35)
      );
      marker.setImage(newImage);
    }

    const markerData = this.markersData.find(markerData => markerData.name === city);
    if (markerData) {
      const marker = markerData.markers.find(marker => marker.srn === srn);
      if (marker) {
        marker.fault = device.getFault();
      }
    }
  }

  static resetPolygonsAndMarkers() {
    PolygonManager.areas.forEach(area => {
      if (area.polygon) {
        area.polygon.setOptions({ fillColor: PolygonManager.DEFAULT_COLOR });
        polygonColors[area.name] = PolygonManager.DEFAULT_COLOR;
      }

      // 마커 숨기기
      if (areaMarkers[area.name]) {
        areaMarkers[area.name].forEach(marker => marker.setMap(null));
      }
    });
  }
}

const createMap = () => {
  if (!kakao) {
    // TODO: 추후 UI 처리 필요
    return;
  }

  const mapContainer = document.getElementById('map');
  const mapOption = {
    center: new kakao.maps.LatLng(36.5, 127.5),
    level: 12
  };

  const map = new kakao.maps.Map(mapContainer, mapOption);
  map.mapOption = mapOption;

  const areaSpeicalEle = document.createElement('div');
  areaSpeicalEle.classList.add('area_special');
  const markersData = {
    '서울': { center: new kakao.maps.LatLng(37.5665, 126.9780), name: '서울', markers: [], ele: areaSpeicalEle.cloneNode(true) },
    '대구': { center: new kakao.maps.LatLng(35.8714, 128.6014), name: '대구', markers: [], ele: areaSpeicalEle.cloneNode(true) },
    '부산': { center: new kakao.maps.LatLng(35.1796, 129.0756), name: '부산', markers: [], ele: areaSpeicalEle.cloneNode(true) },
    '광주': { center: new kakao.maps.LatLng(35.1595, 126.8526), name: '광주', markers: [], ele: areaSpeicalEle.cloneNode(true) },
    '대전': { center: new kakao.maps.LatLng(36.3504, 127.3845), name: '대전', markers: [], ele: areaSpeicalEle.cloneNode(true) },
    '인천': { center: new kakao.maps.LatLng(37.4563, 126.7052), name: '인천', markers: [], ele: areaSpeicalEle.cloneNode(true) },
    '경기': { center: new kakao.maps.LatLng(37.365, 127.4052), name: '경기', markers: [], ele: areaSpeicalEle.cloneNode(true) },
    '전남': { center: new kakao.maps.LatLng(34.8201, 126.4633), name: '전남', markers: [], ele: areaSpeicalEle.cloneNode(true) },
    '울산': { center: new kakao.maps.LatLng(35.5630, 129.2404), name: '울산', markers: [], ele: areaSpeicalEle.cloneNode(true) },
    '세종': { center: new kakao.maps.LatLng(36.4798, 127.2895), name: '세종', markers: [], ele: areaSpeicalEle.cloneNode(true) },
    '강원': { center: new kakao.maps.LatLng(37.6034, 128.4154), name: '강원', markers: [], ele: areaSpeicalEle.cloneNode(true) },
    '충북': { center: new kakao.maps.LatLng(36.8714, 127.7428), name: '충북', markers: [], ele: areaSpeicalEle.cloneNode(true) },
    '충남': { center: new kakao.maps.LatLng(36.5437, 126.8062), name: '충남', markers: [], ele: areaSpeicalEle.cloneNode(true) },
    '전북': { center: new kakao.maps.LatLng(35.7236, 127.1152), name: '전북', markers: [], ele: areaSpeicalEle.cloneNode(true) },
    '경북': { center: new kakao.maps.LatLng(36.4823, 128.6932), name: '경북', markers: [], ele: areaSpeicalEle.cloneNode(true) },
    '경남': { center: new kakao.maps.LatLng(35.4313, 128.2269), name: '경남', markers: [], ele: areaSpeicalEle.cloneNode(true) },
    '제주': { center: new kakao.maps.LatLng(33.4960, 126.5736), name: '제주', markers: [], ele: areaSpeicalEle.cloneNode(true) },
  };

  const devices = getDevices();
  devices.forEach(value => {
    const city = value.getCity();
    const position = new kakao.maps.LatLng(value.getLat(), value.getLng());
    const info = markersData[city];
    if (info) {
      info.markers.push({
        position,
        fault: value.getFault(),
        title: value.getAddress(),
        srn: value.getSrn(),
      });
    }

    new RapidClickDetector(value.element, 2, 200);
    value.element.addEventListener('rapidclick', (e) => {
      const correspondingMarker = PolygonManager.areaMarkers[city]?.find(m => m.srn === value.getSrn());
      if (correspondingMarker) {
        var latLng = correspondingMarker.getPosition();
        map.setCenter(latLng);
        if (map.getLevel() > 5) map.setLevel(5);
        kakao.maps.event.trigger(correspondingMarker, 'click');
      }
    });
  });

  const polygonManager = new PolygonManager(map, Object.values(markersData));
  map.update = () => {
    map.relayout();
    getDevices().forEach(device => {
      let isShow = true;
      if (currentStatus.faultFilter && !device.getFault()) isShow = false;
      else if (currentStatus.areaFilter && currentStatus.areaFilter !== device.getCity()) isShow = false;
      else if (!currentStatus.typeFilter.length) isShow = false;
      else if (currentStatus.typeFilter.length && !currentStatus.typeFilter.includes(device.getDeviceType()))
        isShow = false;

      isShow ? device.show() : device.hide();
    });

    PolygonManager.areas.forEach(a => {
      polygonManager.updateCustomOverlay(a);
      if (PolygonManager.areaMarkers[a.name]) {
        PolygonManager.areaMarkers[a.name].forEach(marker => {
          const device = getDeviceBySrn(marker.srn);

          if (device.isShow())
            marker.setMap(map);
          else
            marker.setMap(null);
        });
      }
    });

    countAllAlarm();

    document.querySelector('.tab_control div:nth-child(1) .con.type01').textContent =
      countAllRenderedDevices();
    document.querySelector('.tab_control div:nth-child(1) .con.type02').textContent =
      countAllRenderedFaultDevices();
  };

  return { map, polygonManager };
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

const { map, polygonManager } = createMap();

window.addEventListener('resize', (e) => {
  map.relayout();
});

document.querySelector('.top_tab_btn .reduction_map_btn')
  .addEventListener('click', (e) => {
    map.setCenter(map.mapOption.center);
    map.setLevel(map.mapOption.level);
  });

document.querySelectorAll('.top_tab_btn .left label input[key]').forEach(element => {
  const getValue = (element) => {
    const key = element.getAttribute('key');
    const keySplit = key.split('-');
    let value = null;
    if (keySplit[keySplit.length - 1] === 'ads') value = ['ADS'];
    else if (keySplit[keySplit.length - 1] === 'dispenser') value = ['DISPENSER'];
    else if (keySplit[keySplit.length - 1] === 'aqua') value = urlManager.UCX_TYPE_LIST;
    return value;
  };

  element.addEventListener('change', (e) => {
    const elements = document.querySelectorAll('.top_tab_btn .left label input[key]:checked');
    currentStatus.typeFilter = Array.from(elements).map(element => getValue(element)).flat();

    let checkedDeviceTypeTitle = [];
    currentStatus.typeFilter.forEach(t => {
      if (t === 'ADS') checkedDeviceTypeTitle.push('ADS');
      else if (t === 'DISPENSER') checkedDeviceTypeTitle.push('음수기');
      else if (urlManager.UCX_TYPE_LIST.includes(t) && !checkedDeviceTypeTitle.includes('계측기'))
        checkedDeviceTypeTitle.push('계측기');
    });
    checkedDeviceTypeTitle = (
      checkedDeviceTypeTitle.length === urlManager.DEFAULT_TYPE_LIST.length ?
        '전체' :
        checkedDeviceTypeTitle.join(', ')
    );
    checkedDeviceTypeTitle ||= '없음';
    document.querySelector('.page_name.dashboard .right_area .top_info .left_tit .main').textContent = checkedDeviceTypeTitle;

    urlManager.updateUrlParams();
    map.update();
  });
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
  if (data.event === TargetDataType.ADS.DI) {
    isUpdate = device.updateDigitalData(data.data, data.dt);
  }
  else if (data.event === TargetDataType.ADS.AI) {
    isUpdate = device.updateAnalogData(data.data, data.dt);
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

  if (isUpdate && polygonManager) {
    if (map && currentStatus.faultFilter) {
      let isShow = true;
      if (currentStatus.faultFilter && !device.getFault()) isShow = false;
      else if (currentStatus.areaFilter && currentStatus.areaFilter !== device.getCity()) isShow = false;
      else if (!currentStatus.typeFilter.length) isShow = false;
      else if (currentStatus.typeFilter.length && !currentStatus.typeFilter.includes(device.getDeviceType()))
        isShow = false;

      isShow ? device.show() : device.hide();
    }
    polygonManager.updateMarkerImgSrc(device);
  }
});

map.update();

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