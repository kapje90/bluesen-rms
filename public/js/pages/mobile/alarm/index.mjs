// TODO : 노티 받으면 알람 추가하는거 구현해야함

import "/js/common/firebase.mjs";
import "/js/common/customSelect.mjs";
import { authenticatedFetch, getCsrfToken } from '/js/common/authenticatedFetch.mjs';
import { openLoading, closeLoading } from '/js/include/mobile/loading-wrap.mjs';
import { openFailPop } from '/js/include/mobile/fail-pop.mjs';
import {
  socket,
  TargetDataType,
} from "/js/common/socketClient.mjs";

const filterOpenBtn = document.querySelector('.filter_open_btn');
const filterPlate = document.querySelector('.side_plate.alarm');
const filterCloseBtn = document.querySelector('.side_plate.alarm .close_btn');
const filterRefreshbtn = document.querySelector('.side_plate.alarm .refresh_btn');
const filterSaveBtn = document.querySelector('.side_plate.alarm .save_wrap .save');

const alarmLevelToData = {};
document.getElementById('alarm-level-info').querySelectorAll('div').forEach(value => {
  alarmLevelToData[value.getAttribute('level')] = {
    color: value.getAttribute('color'),
  };
});

let alarmDefaultFilter = [];
const alarmDefaultFilterEle = document.getElementById('alarm-default-filter');
if (alarmDefaultFilterEle) {
  const raw = alarmDefaultFilterEle.getAttribute('value');
  if (raw) {
    try {
      alarmDefaultFilter = JSON.parse(raw);
    } catch (err) { console.error(err); }
  }
}

const observers = new Set();

socket.on('connect', () => {
  socket.emit(TargetDataType.ALARM_MONITORING, 'sub');

  document.querySelectorAll('.contents .item_wrap .item').forEach(item => {
    const srn = item.getAttribute('srn');
    const alarmId = item.getAttribute('key');
    const deviceType = item.getAttribute('deviceType');
    const isClear = item.getAttribute('alarm_state') === '0';
    if (!observers.has(`${srn}/${alarmId}`)) {
      if (isClear) {
        observers.add(`${srn}/${alarmId}`);
      }
      else {
        socket.emit("subToDevice", {
          srn,
          tdType: TargetDataType[deviceType].ALARM_MONITOR,
          detail: alarmId
        });
        socket.emit("subToDevice", {
          srn,
          tdType: TargetDataType[deviceType].ALARM_MONITOR,
          detail: `${alarmId}/recog`
        });
      }
    }
  });
});

// const observer = new IntersectionObserver(
//   (entries) => {
//     entries.forEach(entry => {
//       const srn = entry.target.getAttribute('srn');
//       const alarmId = entry.target.getAttribute('key');
//       if (entry.isIntersecting) {
//         if (!observers.has(`${srn}/${alarmId}`)) {
//           socket.emit("subToDevice", {
//             srn,
//             tdType: TargetDataType.ADS.ALARM_MONITOR,
//             detail: alarmId
//           });
//           socket.emit("subToDevice", {
//             srn,
//             tdType: TargetDataType.ADS.ALARM_MONITOR,
//             detail: `${alarmId}/recog`
//           });
//         }
//       }
//     });
//   },
//   {
//     root: null,
//     rootMargin: '0px',
//     threshold: 0.1
//   }
// );

// 요청에 대한 응답: 성공
socket.on("success", (data) => {
  if (data.event === 'subToDevice') {
    const request = data.request;
    if (request) {
      if (request.detail) {
        socket.emit("requestData", {
          srn: request.srn,
          tdType: request.tdType,
          detail: request.detail,
        });
        observers.add(`${request.srn}/${request.detail}`);
      }
      else {
        console.log('디테일 없음');
      }
    }
  }
  console.log('socket response succes', data);
});

// 요청에 대한 응답: 실패
socket.on("error", (data) => {
  console.error("socket response error", data);
});

const urlManager = {
  getUrlParams() {
    const searchParams = new URLSearchParams(window.location.search);
    return {
      keysFilter: searchParams.getAll('keys') || null,
    };
  },

  updateUrlParams() {
    const searchParams = new URLSearchParams(window.location.search);
    const params = {
      keys: currentStatus.keysFilter,
    };

    searchParams.delete('keys');
    params.keys && params.keys.forEach((v) => {
      searchParams.append('keys', v);
    });

    const newUrl = `${window.location.pathname}${searchParams.toString() ? '?' + searchParams.toString() : ''}`;
    window.history.replaceState({}, '', newUrl);
  }
};

const currentStatus = urlManager.getUrlParams();

class Alarm {
  /**
   * 
   * @param {Element} element
   */
  constructor(element) {
    this.element = element;
  }
  _setAttribute(attr, value) { this.element.setAttribute(attr, value); }
  _getAttribute(attr) { return this.element.getAttribute(attr); }
  _getTextContent(query) {
    const element = this.element.querySelector(query);
    return (element && element.textContent) || '';
  }
  _parseDt(s) {
    if (!s || s.length !== 15) return null;
    return new Date(Date.UTC(
      Number(s[0] + s[1] + s[2] + s[3]),
      Number(s[4] + s[5]) - 1,
      Number(s[6] + s[7]),
      Number(s[9] + s[10]),
      Number(s[11] + s[12]),
      Number(s[13] + s[14])
    ));
  }
  _parseAlarmTime(s) {
    if (!s || s.length !== 14) return null;
    return new Date(s.replace(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/, '$1-$2-$3T$4:$5:$6'));
  }
  _writeAlarmTime(d) {
    return d.toLocaleString('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
      .replace(/[\s,]/g, '')
      .replace(/(?<=\d{4}\.\d{2}\.\d{2}\.)/, ' ');
  }
  _removeRecogBtn() {
    const checkBtn = this.element.querySelector('.bottom_info .recognition_btn');
    if (checkBtn) checkBtn.remove();
  }
  _createRecogBtn() {
    const bottomInfo = this.element.querySelector('.bottom_info');
    const checkBtn = bottomInfo.querySelector('.recognition_btn');
    if (checkBtn) checkBtn.remove();

    const button = document.createElement('button');
    button.setAttribute('type', 'button');
    button.classList = 'recognition_btn';
    button.textContent = '인식';

    button.addEventListener('click', alarmRecognitionAction);

    bottomInfo.appendChild(button);
  }

  getSrn() { return this._getAttribute("srn"); }
  getDeviceType() { return this._getAttribute("deviceType"); }
  getCity() { return this._getAttribute("city"); }
  getKey() { return this._getAttribute("key"); }
  getAlarmState() {
    const element = this.element.querySelector('button[key=alarm_state]');
    if (element.classList.contains('clear')) return 0;
    if (element.classList.contains('occurrence_0')) return 1;
    if (element.classList.contains('occurrence_1')) return 2;
    if (element.classList.contains('recognition')) return 3;
    return 1;
  }
  /**
   * 
   * @param {0|1|2|3} state 0: 해제, 1: 발생, 2: 발생, 3: 인식
   */
  setAlarmState(state) {
    const element = this.element.querySelector('button[key=alarm_state]');
    element.classList = 'tag';
    if (state === 0) {
      element.classList.add('clear');
      element.textContent = '해제';
      // this._removeRecogBtn();
    }
    else if (state === 1) {
      element.classList.add('occurrence_0');
      element.textContent = '발생';
      // this._createRecogBtn();
    }
    else if (state === 2) {
      element.classList.add('occurrence_1');
      element.textContent = '발생';
      // this._createRecogBtn();
    }
    else if (state === 3) {
      element.classList.add('recognition');
      element.textContent = '인식';
      // this._removeRecogBtn();
    }
  }
  /**
   * 
   * @param {number} level 
   */
  setAlarmLevel(level) {
    const element = this.element.querySelector('div[key=alarm_level]');
    element.textContent = level.toString();

    const color = alarmLevelToData[level].color;
    if (color) {
      const border = `1px solid ${color}`;
      element.style.backgroundColor = color;
      element.style.border = border;
      // if (element.previousElementSibling) {
      //   element.previousElementSibling.style.border = border;
      // }
    }
  }
  setAlarmTime(occ, free = undefined) {
    const occTime = this._parseAlarmTime(occ);
    const freeTime = this._parseAlarmTime(free || '');
    const element = this.element.querySelector('div[key=alarm_datetime]');
    const innerHTML = `${this._writeAlarmTime(occTime)}${freeTime ? '<br>' + this._writeAlarmTime(freeTime) : ''}`;
    element.innerHTML = innerHTML;
  }
  setAlarmItem(item) {
    const element = this.element.querySelector('div[key=alarm_item]');
    element.textContent = item;
  }

  /**
   * 
   * @param {Object} data 
   * @param {string} data.alarm_item 
   * @param {number} data.alarm_type 
   * @param {number} data.alarm_level 
   * @param {number} data.alarm_value 
   * @param {number} data.alarm_state 
   * @param {string} data.alarm_occ_time 
   * @param {string} data.alarm_occ_string 
   * @param {string} data.alarm_free_time 
   * @param {string} data.alarm_free_string 
   * @param {string} data.alarm_duration_time 
   */
  update(data) {
    const currentState = this.getAlarmState();
    if (data.alarm_item) {
      this.setAlarmItem(data.alarm_state === 1 ? data.alarm_occ_string : data.alarm_free_string);
      this.setAlarmLevel(data.alarm_level);
      if (data.alarm_state === 0)
        this.setAlarmState(0);
      else if (data.alarm_level === 0 && currentState !== 3)
        this.setAlarmState(1);
      else if (currentState !== 3)
        this.setAlarmState(2);

      this.setAlarmTime(data.alarm_occ_time, data.alarm_state === 0 ? data.alarm_free_time : undefined);

      this._setAttribute('alarm_item', data.alarm_item);
      this._setAttribute('alarm_level', data.alarm_level);
      this._setAttribute('alarm_state', data.alarm_state);
    }
    else {
      if (currentState !== 0) {
        this.setAlarmState(3);
      }
    }
  }
}

function insertItemInOrder(newItemElement) {
  const itemsContainer = document.querySelector('.contents .item_wrap');
  const existingItems = Array.from(itemsContainer.querySelectorAll('.item'));
  const newItemKey = new Date(newItemElement.getAttribute('key'));

  let left = 0;
  let right = existingItems.length - 1;

  while (left <= right) {
    const mid = Math.floor((left + right) / 2);
    const midKey = new Date(existingItems[mid].getAttribute('key'));

    if (newItemKey > midKey) {
      right = mid - 1;
    } else {
      left = mid + 1;
    }
  }

  if (left < existingItems.length) {
    itemsContainer.insertBefore(newItemElement, existingItems[left]);
  } else {
    itemsContainer.appendChild(newItemElement);
  }
}

/**
 * 
 * @param {Object} data 
 * @param {string} data.key 
 * @param {string} data.deviceType 
 * @param {string} data.srn 
 * @param {string} data.city 
 * @param {string} data.address 
 * @param {string} data.alarm_item 
 * @param {number} data.alarm_level 
 * @param {number} data.alarm_state 
 * @param {string} data.alarm_occ_string 
 * @param {string} data.alarm_occ_time 
 * @param {string} data.alarm_free_string 
 * @param {string} data.alarm_free_time 
 * @param {boolean} data.alarm_recog 
 */
const createAlarm = (data) => {
  const isRecog = data.alarm_recog;
  let tag = 'occurrence_0';
  let tagText = '발생';
  if (data.alarm_state === 0) {
    tag = 'clear';
    tagText = '해제';
  }
  else if (isRecog) {
    tag = 'recognition';
    tagText = '인식';
  }
  else if (data.alarm_level !== 0) {
    tag = 'occurrence_1';
    tagText = '발생';
  }
  const alarmItem = document.createElement('div');
  alarmItem.classList.add("item");
  alarmItem.setAttribute("key", data.key);
  alarmItem.setAttribute("deviceType", data.deviceType);
  alarmItem.setAttribute("srn", data.srn);
  alarmItem.setAttribute("city", data.city);
  alarmItem.setAttribute("alarm_item", data.alarm_item);
  alarmItem.setAttribute("alarm_level", data.alarm_level);
  alarmItem.setAttribute("alarm_state", data.alarm_state);
  alarmItem.innerHTML = `<div class="top_tit">
    <div key="alarm_item" class="left">
      ${data.alarm_state === 1 ? data.occ_string : data.free_string}
    </div>
    <div class="right">
      <div key="address" class="adr_wrap">${data.address}</div>
      <div key="alarm_level" class="num">${data.alarm_level}</div>
    </div>
  </div>
  <div class="bottom_info">
    <div class="wrap left">
      <button type="button" key="alarm_state" class="tag ${tag}">
        ${tagText}
      </button>
      <div key="alarm_datetime" class="date">
        
      </div>
    </div>
    <div class="wrap right">
      <div class="move_arrow_wrap">
        <a href="/m/list/${data.deviceType}/${data.srn}">
          <img src="/images/mobile/icon_alert_arrow.svg" alt="">
        </a>
      </div>
    </div>
  </div>`;

  // alarmItem.addEventListener('click', alarmItemClick);
  const recogBtn = alarmItem.querySelector('.tag.occurrence_0, .tag.occurrence_1')
  if (recogBtn) {
    recogBtn.addEventListener('click', alarmRecognitionAction);
    recogBtn.click();
  }
  new Alarm(alarmItem).update(data);

  insertItemInOrder(alarmItem);

  if (data.alarm_state === 1) {
    socket.emit("subToDevice", {
      srn: data.srn,
      tdType: TargetDataType[data.deviceType].ALARM_MONITOR,
      detail: data.key
    });
    socket.emit("subToDevice", {
      srn: data.srn,
      tdType: TargetDataType[data.deviceType].ALARM_MONITOR,
      detail: `${data.key}/recog`
    });
  }
};

const autoAalarmRecognitionAction = (element) => {
  const alarm = new Alarm(element);
  const alarmState = alarm.getAlarmState();
  if (alarmState === 0 || alarmState === 3) return;

  const url = `/api/devices/${alarm.getDeviceType()}/${alarm.getSrn()}/Alarm/${alarm.getKey()}/recog`;
  const method = 'POST';
  authenticatedFetch(url, {
    method,
    headers: {
      'X-Csrf-Token': getCsrfToken('csrf_access_token'),
    }
  })
    .then(response => {
      return response.json();
    })
    .then(data => {
      if (data.data) {
        alarm.element.classList.remove('active');
        alarm.setAlarmState(3);
      }
    })
    .catch(err => {
      // openFailPop('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
    });
};

const alarmRecognitionAction = (e) => {
  const element = e.srcElement.closest('.item');
  const alarm = new Alarm(element);
  const alarmState = alarm.getAlarmState();
  if (alarmState === 0 || alarmState === 3) return;

  const url = `/api/devices/${alarm.getDeviceType()}/${alarm.getSrn()}/Alarm/${alarm.getKey()}/recog`;
  const method = 'POST';
  openLoading('요청 전송 중 입니다.');
  authenticatedFetch(url, {
    method,
    headers: {
      'X-Csrf-Token': getCsrfToken('csrf_access_token'),
    }
  })
    .then(response => {
      closeLoading();
      return response.json();
    })
    .then(data => {
      if (data.data) {
        alarm.element.classList.remove('active');
        alarm.setAlarmState(3);
      }
      else
        openFailPop('경보 인식 처리 중 일시적인 문제가 발생했습니다. 네트워크 확인 후 다시 시도해주세요.');
    })
    .catch(err => {
      openFailPop('경보 인식 처리 중 일시적인 문제가 발생했습니다. 네트워크 확인 후 다시 시도해주세요.');
    });
};

/**
 * 
 * @param {string} srn 
 * @param {string} alarmId 
 */
const getAlarmItem = (srn, alarmId) => {
  const element = document.querySelector(`.contents .item_wrap .item[srn="${srn}"][key="${alarmId}"]`);
  return new Alarm(element);
};

const currentFilterOption = {
  city: '',
  levels: new Set(),
  items: new Set(),
};

const currentFilterOptionInit = () => {
  const checkedAlarmLevels = document.querySelectorAll('.side_plate.alarm .item_wrap .item01 input[name=type01]:checked');
  const alarmLevels = [];
  for (const checkAlarmLevel of checkedAlarmLevels) {
    alarmLevels.push(checkAlarmLevel.getAttribute('key'));
  }

  const alarmItems = [];
  const checkedAlarmEvents = document.querySelectorAll('.side_plate.alarm .item_wrap .item02 input[name=type02]:checked');
  for (const checkedAlarmEvent of checkedAlarmEvents) {
    alarmItems.push(checkedAlarmEvent.getAttribute('key'));
  }

  const checkedAlarmSystems = document.querySelectorAll('.side_plate.alarm .item_wrap .item03 input[name=type03]:checked');
  for (const checkedAlarmSystem of checkedAlarmSystems) {
    alarmItems.push(checkedAlarmSystem.getAttribute('key'));
  }

  currentFilterOption.levels = new Set(alarmLevels);
  currentFilterOption.items = new Set(alarmItems);
};


// const alarmFilter = () => {
//   document.querySelectorAll('.contents .item_wrap .item').forEach(item => {
//     const alarm = new Alarm(item);

//     item.style.display = '';
//     if (currentFilterOption.city) {
//       if (currentFilterOption.city !== alarm.getCity())
//         item.style.display = 'none';
//     }

//     if (currentFilterOption.levels.size) {
//       const alarmLevel = alarm._getAttribute('alarm_level');

//       if (!currentFilterOption.levels.has(alarmLevel))
//         item.style.display = 'none';
//     }

//     if (currentFilterOption.items.size) {
//       const alarmItem = alarm._getAttribute('alarm_item');

//       if (!currentFilterOption.items.has(alarmItem))
//         item.style.display = 'none';
//     }
//   });
// };

const filterClose = (e) => {
  filterPlate.classList.remove('ani');
  setTimeout(() => {
    filterPlate.classList.remove('active');
    window.removeEventListener('popstate', filterClose);
    if (history.state && history.state.alarmFilterPlate) history.back();
  }, 100);
};

filterOpenBtn.addEventListener('click', () => {
  filterPlate.classList.add('active');
  setTimeout(() => {
    filterPlate.classList.add('ani');
    history.pushState({ alarmFilterPlate: true }, '');
    window.addEventListener('popstate', filterClose);
  }, 100);
});

filterCloseBtn.addEventListener('click', filterClose);

filterRefreshbtn.addEventListener('click', () => {
  const checkedAlarmLevels = document.querySelectorAll('.side_plate.alarm .item_wrap .item01 input[name=type01]:checked');
  const checkedAlarmEvents = document.querySelectorAll('.side_plate.alarm .item_wrap .item02 input[name=type02]:checked');
  const checkedAlarmSystems = document.querySelectorAll('.side_plate.alarm .item_wrap .item03 input[name=type03]:checked');
  checkedAlarmLevels.forEach(value => (value.checked = false));
  checkedAlarmEvents.forEach(value => (value.checked = false));
  checkedAlarmSystems.forEach(value => (value.checked = false));
  alarmDefaultFilter.forEach(filter => {
    const ele = document.querySelector(`.side_plate.alarm .item_wrap input[key="${filter}"]`);
    if (ele) ele.checked = true;
  });
});

filterSaveBtn.addEventListener('click', (e) => {
  e.preventDefault();

  currentFilterOptionInit();
  if (currentFilterOption.items.size === 0 && currentFilterOption.levels.size === 0) {
    // TODO 여기에 사용자 메시지 추가, 경보 레벨과 경보 항목 둘 다 없으면 경보가 안날라온다는 확인 필요
  }
  else if (currentFilterOption.items.size === 0) {

  }
  else if (currentFilterOption.levels.size === 0) {

  }

  openLoading('경보 필터 정보를 저장하는 중입니다.');

  currentStatus.keysFilter = Array.from(currentFilterOption.levels.union(currentFilterOption.items));
  urlManager.updateUrlParams();
  // alarmFilter();

  // document.querySelector('div.full_menu_wrap > div > div.icon_area > div > a:nth-child(2)')
  //   .href = window.location.pathname + window.location.search;

  const method = 'POST';
  const url = '/api/auth/settings/alarm';
  authenticatedFetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'X-Csrf-Token': getCsrfToken('csrf_access_token'),
    },
    body: JSON.stringify(currentStatus.keysFilter)
  })
    .then(() => {
      closeLoading();
      filterClose();
      location.reload();
    });
});

const alarmItemClick = (e) => {
  if (e.target.classList.contains('recognition_btn')) return;
  const tag = e.currentTarget.querySelector('button[key="alarm_state"].tag');
  if (tag.classList.contains('occurrence_0') || tag.classList.contains('occurrence_1')) {
    e.currentTarget.classList.toggle('active');
  }
};

// 모든 알람 아이템에 observer 적용
document.querySelectorAll('.contents .item_wrap .item').forEach(item => {
  // observer.observe(item);
  // item.addEventListener('click', alarmItemClick);

  const recogBtn = item.querySelector('.tag.occurrence_0, .tag.occurrence_1');
  if (recogBtn) {
    autoAalarmRecognitionAction(item);
    recogBtn.addEventListener('click', alarmRecognitionAction);
  }
});

// window.addEventListener('beforeunload', () => {
//   // observer.disconnect();
// });

// 구독된 장치에서 새로운 데이터 수신
socket.on("deviceData", (data) => {
  /**
   * @type {string}
   */
  const event = data.event;
  if (event.startsWith('Alarm/Monitor/')) {
    const alarmId = event.replace('Alarm/Monitor/', '').split('/')[0];
    if (alarmId) {
      const alarm = getAlarmItem(data.srn, alarmId);
      alarm.update(data.data);
    }
  }
});


const cityFilter = document.querySelector('select[name=city-filter]');
cityFilter.addEventListener('change', () => {
  const checked = document.querySelector("select[name=city-filter] option:checked").value;
  currentFilterOption.city = checked;

  // alarmFilter();
});

const findLatestDate = () => {
  const items = document.querySelectorAll('.item');
  let latestDate = new Date(0);
  let latestDateStr = '';
  let latestItem = null;

  items.forEach(item => {
    let dateStr;
    let date;

    const keyAttr = item.getAttribute('key');
    const parsedKeyAttr = new Date(keyAttr);
    if (!isNaN(parsedKeyAttr)) {
      dateStr = keyAttr;
      date = parsedKeyAttr;
    } else {
      const dateElement = item.querySelector('[key="alarm_datetime"]');
      if (dateElement) {
        dateStr = dateElement.textContent;
        date = new Date(dateStr);
      }
    }

    if (date && date > latestDate) {
      latestDate = date;
      latestDateStr = dateStr;
      latestItem = item;
    }
  });

  return {
    dateStr: latestDateStr,
    item: latestItem,
    date: latestDate
  };
};

socket.on(TargetDataType.ALARM_MONITORING, (recive) => {
  if (recive.type === 'sub') {
    const result = findLatestDate();
    if (result.item) {
      socket.emit(
        TargetDataType.ALARM_MONITORING,
        {
          type: 'newAlarm',
          date: new Date(Number(result.date) + 1)
        }
      );
    }
  }
  else if (recive.type === 'newAlarm') {
    for (const item of recive.data) {
      createAlarm(item);
    }
    // alarmFilter();

    const method = 'DELETE';
    const url = '/api/devices/history/alarm/count';
    authenticatedFetch(url, {
      method,
      headers: {
        'X-Csrf-Token': getCsrfToken('csrf_access_token'),
      }
    });
  }
});

currentStatus.keysFilter.forEach(key => {
  const ele = document.querySelector(`.side_plate.alarm input[key="${key}"]`);
  if (ele) ele.checked = true;
});
currentFilterOptionInit();
// alarmFilter();

if (history.state && history.state.alarmFilterPlate) history.back();

document.querySelectorAll('.contents .item_wrap .item').forEach(item => {
  const alarm = new Alarm(item);
  alarm.setAlarmLevel(alarm._getAttribute('alarm_level'));
});










const alarmItem = document.querySelector('.alarm_item');
const allBtn = alarmItem.querySelector('.all_close_btn');
const listWrap = alarmItem.querySelector('.list_wrap');

function slideToggle(element, duration = 300, callback) {
    if (element.style.display === 'none' || window.getComputedStyle(element).display === 'none') {
        slideDown(element, duration, callback);
    } else {
        slideUp(element, duration, callback);
    }
}

function slideUp(element, duration = 300, callback) {
    element.style.transition = `height ${duration}ms ease, opacity ${duration}ms ease`;
    element.style.overflow = 'hidden';
    element.style.height = element.offsetHeight + 'px';
    element.style.opacity = '1';
    
    // 다음 프레임에서 애니메이션 시작
    requestAnimationFrame(() => {
        element.style.height = '0px';
        element.style.opacity = '0';
    });
    
    const cleanup = () => {
        element.style.display = 'none';
        element.style.removeProperty('height');
        element.style.removeProperty('opacity');
        element.style.removeProperty('overflow');
        element.style.removeProperty('transition');
        if (callback) callback();
    };
    
    element.addEventListener('transitionend', cleanup, { once: true });
    // fallback for safety
    setTimeout(cleanup, duration + 50);
}

function slideDown(element, duration = 300, callback) {
    element.style.display = 'block';
    element.style.height = '0px';
    element.style.opacity = '0';
    element.style.overflow = 'hidden';
    
    const targetHeight = element.scrollHeight;
    element.style.transition = `height ${duration}ms ease, opacity ${duration}ms ease`;
    
    // 다음 프레임에서 애니메이션 시작
    requestAnimationFrame(() => {
        element.style.height = targetHeight + 'px';
        element.style.opacity = '1';
    });
    
    const cleanup = () => {
        element.style.removeProperty('height');
        element.style.removeProperty('opacity');
        element.style.removeProperty('overflow');
        element.style.removeProperty('transition');
        if (callback) callback();
    };
    
    element.addEventListener('transitionend', cleanup, { once: true });
    // fallback for safety
    setTimeout(cleanup, duration + 50);
}

function updateAllToggleText() {
    const visibleBoxes = alarmItem.querySelectorAll('.box_wrap');
    const isAnyOpen = Array.from(visibleBoxes).some(box => 
        window.getComputedStyle(box).display !== 'none' && box.offsetHeight > 0
    );
    
    const spanElement = allBtn.querySelector('span');
    spanElement.textContent = isAnyOpen ? '닫기' : '열기';
    listWrap.classList.toggle('active', isAnyOpen);
}

// 개별 토글 - 이벤트 위임 사용
alarmItem.addEventListener('click', function(e) {
    if (e.target.closest('.box_top_tit')) {
        const btn = e.target.closest('.box_top_tit');
        const boxWrap = btn.closest('.box_outer_wrap').querySelector('.box_wrap');
        
        // 현재 상태 확인 (닫히는 중인지 열리는 중인지)
        const isCurrentlyVisible = window.getComputedStyle(boxWrap).display !== 'none' && boxWrap.offsetHeight > 0;
        
        slideToggle(boxWrap, 300, () => {
            // 애니메이션 완료 후 상태에 따라 클래스 설정
            if (isCurrentlyVisible) {
                // 닫혔으므로 active 제거
                btn.classList.remove('active');
            } else {
                // 열렸으므로 active 추가
                btn.classList.add('active');
            }
            updateAllToggleText();
        });
    }
});

// 전체 열기/닫기 토글
allBtn.addEventListener('click', function() {
    const spanText = allBtn.querySelector('span').textContent;
    const isOpen = spanText === '닫기';
    
    const allBoxWraps = alarmItem.querySelectorAll('.box_wrap');
    const allBoxTitles = alarmItem.querySelectorAll('.box_top_tit');
    
    let completedAnimations = 0;
    const totalAnimations = allBoxWraps.length;
    
    const onAnimationComplete = () => {
        completedAnimations++;
        if (completedAnimations === totalAnimations) {
            updateAllToggleText();
        }
    };
    
    if (isOpen) {
        allBoxWraps.forEach(box => {
            slideUp(box, 300, onAnimationComplete);
        });
        allBoxTitles.forEach(title => title.classList.remove('active'));
    } else {
        allBoxWraps.forEach(box => {
            slideDown(box, 300, onAnimationComplete);
        });
        allBoxTitles.forEach(title => title.classList.add('active'));
    }
});

// 초기 상태 반영
updateAllToggleText();