import "/js/common/firebase.mjs";
import "/js/common/customSelect.mjs";
import { authenticatedFetch, getCsrfToken } from '/js/common/authenticatedFetch.mjs';
import {
  socket,
  TargetDataType,
} from "/js/common/socketClient.mjs";
import { RapidClickDetector } from '/js/common/rapidClickDetector.mjs';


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

const alarmPageSizeEle = document.getElementById('alarm-page-size');
const alarmPageSize = Number(alarmPageSizeEle.getAttribute('value'));

const alarmTotalCountEle = document.querySelector('.circle span[key="alarm-total-count"]');
let alarmTotalCount = Number(alarmTotalCountEle.textContent);

const alarmTotalPagesEle = document.querySelector('div[key="alarm-total-pages"]');
let alarmTotalPages = Number(alarmTotalPagesEle.textContent);

socket.on('connect', () => {
  socket.emit(TargetDataType.ALARM_MONITORING, 'sub');

  document.querySelectorAll('.table_wrap tbody tr[key]').forEach(item => {
    const srn = item.getAttribute('srn');
    const alarmId = item.getAttribute('key');
    const isClear = item.getAttribute('alarm_state') === '0';
    if (!isClear) {
      socket.emit("subToDevice", {
        srn,
        tdType: TargetDataType.ADS.ALARM_MONITOR,
        detail: alarmId
      });
      socket.emit("subToDevice", {
        srn,
        tdType: TargetDataType.ADS.ALARM_MONITOR,
        detail: `${alarmId}/recog`
      });
    }
  });
});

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
  _writeAlarmTime2(d) {
    const year = String(d.getFullYear()).slice(-2);
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');

    return `${year}/${month}/${day} ${hours}:${minutes}`;
  }

  getSrn() { return this._getAttribute("srn"); }
  getDeviceType() { return this._getAttribute("deviceType"); }
  getCity() { return this._getAttribute("city"); }
  getKey() { return this._getAttribute("key"); }
  getAlarmState() {
    const element = this.element.querySelector('td[key=alarm_state]');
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
    const element = this.element.querySelector('td[key=alarm_state]');
    const span = element.querySelector('span');
    element.classList = 'tag';

    const recogBtn = this.element.querySelector('[key="recog_btn"] button');
    if (state === 0) {
      element.classList.add('clear');
      span.textContent = '해제';
      recogBtn.classList.add('opacity');
      recogBtn.removeEventListener('click', alarmRecognitionAction);
    }
    else if (state === 1) {
      element.classList.add('occurrence_0');
      span.textContent = '발생';
      recogBtn.classList.remove('opacity');
    }
    else if (state === 2) {
      element.classList.add('occurrence_1');
      span.textContent = '발생';
      recogBtn.classList.remove('opacity');
    }
    else if (state === 3) {
      element.classList.add('recognition');
      span.textContent = '인식';
      recogBtn.classList.add('opacity');
      recogBtn.removeEventListener('click', alarmRecognitionAction);
    }
  }
  /**
   * 
   * @param {number} level 
   */
  setAlarmLevel(level) {
    const levelEle = this.element.querySelector('td[key=alarm_level] span');
    const datetimeEle = this.element.querySelector('td[key=alarm_datetime]');
    const alarmTypeEle = this.element.querySelector('td[key=alarm_type]');
    levelEle.textContent = level.toString();

    const color = alarmLevelToData[level].color;
    if (color) {
      levelEle.style.color = color;
      levelEle.style.border = `1px solid ${color}`;
      levelEle.style.padding = `3px 8px`;
      levelEle.style.width = `26px`;
      levelEle.style.display = `inline-block`;
      levelEle.style['border-radius'] = `7px`;
      datetimeEle.style.color = color;
      alarmTypeEle.style.color = color;
    }
  }
  setAlarmTime(occ, free = undefined) {
    const occTime = this._parseAlarmTime(occ);
    // const freeTime = this._parseAlarmTime(free || '');
    const element = this.element.querySelector('td[key=alarm_datetime]');
    // const innerHTML = `${this._writeAlarmTime(occTime)}${freeTime ? ' ~ ' + this._writeAlarmTime(freeTime) : ''}`;
    // element.innerHTML = innerHTML;
    element.innerHTML = this._writeAlarmTime2(occTime);
  }
  setAlarmItem(item) {
    const element = this.element.querySelector('td[key=alarm_item]');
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

/**
 * 
 * @param {Element} newItemElement 
 */
const insertItemInOrder = (newItemElement) => {
  const itemsContainer = document.querySelector('.table_wrap tbody');
  const existingItems = Array.from(itemsContainer.querySelectorAll('tr'));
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
};

/**
 * pageSize를 초과하는 가장 오래된 아이템들을 삭제하는 함수
 * @param {number} pageSize 유지할 최대 아이템 개수
 */
const removeOldItems = (pageSize) => {
  const itemsContainer = document.querySelector('.table_wrap tbody');
  const existingItems = Array.from(itemsContainer.querySelectorAll('tr'));

  if (existingItems.length <= pageSize) {
    return;
  }

  const itemsToRemove = existingItems.length - pageSize;

  for (let i = existingItems.length - 1; i >= existingItems.length - itemsToRemove; i--) {
    existingItems[i].remove();
  }
};

const formatStringDate = (s) => {
  const year = s.slice(2, 4);
  const month = s.slice(4, 6);
  const day = s.slice(6, 8);
  const hours = s.slice(8, 10);
  const minutes = s.slice(10, 12);

  return `${year}/${month}/${day} ${hours}:${minutes}`;
};

const formatStringDateForTitle = d =>
  [d.getFullYear(), d.getMonth() + 1, d.getDate()]
    .map(
      (v, i) => i ? v.toString().padStart(2, '0') : v
    )
    .join('.');

/**
 * 
 * @param {Object} data 
 * @param {string} data.key 
 * @param {string} data.deviceType 
 * @param {string} data.deviceTypeDescription 
 * @param {string} data.srn 
 * @param {string} data.city 
 * @param {string} data.address 
 * @param {string} data.alarm_item 
 * @param {number} data.alarm_type 
 * @param {string} data.alarm_type_description 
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
  const alarmItem = document.createElement('tr');
  alarmItem.classList.add("item");
  alarmItem.setAttribute("key", data.key);
  alarmItem.setAttribute("deviceType", data.deviceType);
  alarmItem.setAttribute("srn", data.srn);
  alarmItem.setAttribute("city", data.city);
  alarmItem.setAttribute("alarm_item", data.alarm_item);
  alarmItem.setAttribute("alarm_level", data.alarm_level);
  alarmItem.setAttribute("alarm_state", data.alarm_state);
  alarmItem.innerHTML = `
    <td key="device_type" class="borderLN">${data.deviceTypeDescription}</td>
    <td key="address" class="textAL">${data.address}</td>
    <td key="alarm_item">${data.alarm_occ_string}</td>
    <td key="alarm_datetime">${formatStringDate(data.alarm_occ_time)}</td>
    <td key="alarm_duration">${data.alarm_duration_time ? data.alarm_duration_time : '-'}</td>
    <td key="alarm_state" class="${tag}"><span>${tagText}</span></td>
    <td key="alarm_level"><span>${data.alarm_level}</span></td>
    <td key="alarm_type">${data.alarm_type_description} </td>
    <td key="alarm_value">${data.alarm_value}</td>
    <td key="alarm_origin">${data.alarm_origin}</td>
    <td key="recog_btn" class="borderRN">
      <button type="button" class="confirem_btn ${tagText === '발생' ? '' : 'opacity'}">
        확인
      </button>
    </td>
  `;

  const recogBtn = alarmItem.querySelector(`[key="recog_btn"] button:not(.opacity)`);
  recogBtn && recogBtn.addEventListener('click', alarmRecognitionAction);

  alarmItem.addEventListener('click', () => {
    const haveToToggle = !alarmItem.classList.contains('highlighted');
    document.querySelectorAll('.table_wrap tbody tr[key]')
      .forEach(item => item.classList.remove('highlighted'));

    if (haveToToggle) alarmItem.classList.toggle('highlighted');
  });
  new Alarm(alarmItem).update(data);

  insertItemInOrder(alarmItem);
  updateTitleLastDate(new Date(data.key));

  if (data.alarm_state === 1) {
    socket.emit("subToDevice", {
      srn: data.srn,
      tdType: TargetDataType.ADS.ALARM_MONITOR,
      detail: data.key
    });
    socket.emit("subToDevice", {
      srn: data.srn,
      tdType: TargetDataType.ADS.ALARM_MONITOR,
      detail: `${data.key}/recog`
    });
  }
};

const alarmRecognitionAction = (e) => {
  if (!confirm('경보를 확인하시겠습니까?')) return;
  const element = e.srcElement.closest('tr[key]');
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
        alarm.setAlarmState(3);
      }
      else
        alert('경보 인식 처리 중 일시적인 문제가 발생했습니다. 네트워크 확인 후 다시 시도해주세요.');
    })
    .catch(err => {
      alert('경보 인식 처리 중 일시적인 문제가 발생했습니다. 네트워크 확인 후 다시 시도해주세요.');
    });
};

/**
 * 
 * @param {string} srn 
 * @param {string} alarmId 
 */
const getAlarmItem = (srn, alarmId) => {
  const element = document.querySelector(`.table_wrap tbody tr[srn="${srn}"][key="${alarmId}"]`);
  return new Alarm(element);
};


const currentStatus = urlManager.getUrlParams();

const currentFilterOption = {
  city: '',
  levels: new Set(),
  items: new Set(),
};

const currentFilterOptionInit = () => {
  const checkedAlarmLevels = document.querySelectorAll('div.left_area input[name=type01]:checked');
  const alarmLevels = [];
  for (const checkAlarmLevel of checkedAlarmLevels) {
    const levelKey = checkAlarmLevel.getAttribute('key');
    if (levelKey === 'all') {
      alarmLevels.splice(0, alarmLevels.length);
      document.querySelectorAll('div.left_area input[name=type01]:not([key="all"])').
        forEach(elementWithoutAll => alarmLevels.push(elementWithoutAll.getAttribute('key')));
      break;
    }
    else {
      alarmLevels.push(checkAlarmLevel.getAttribute('key'));
    }
  }

  const alarmItems = [];
  const checkedAlarmEvents = document.querySelectorAll('div.left_area input[name=type02]:checked');
  for (const checkedAlarmEvent of checkedAlarmEvents) {
    alarmItems.push(checkedAlarmEvent.getAttribute('key'));
  }

  const checkedAlarmSystems = document.querySelectorAll('div.left_area input[name=type03]:checked');
  for (const checkedAlarmSystem of checkedAlarmSystems) {
    alarmItems.push(checkedAlarmSystem.getAttribute('key'));
  }

  currentFilterOption.levels = new Set(alarmLevels);
  currentFilterOption.items = new Set(alarmItems);
};

const debounce = (fn, delay = 800) => {
  let timeoutId;

  return (...args) => {
    clearTimeout(timeoutId);

    timeoutId = setTimeout(() => {
      fn.apply(null, args);
    }, delay);
  };
};

const filterSaveAction = (e) => {
  currentFilterOptionInit();
  if (currentFilterOption.items.size === 0 && currentFilterOption.levels.size === 0) {
    // TODO 여기에 사용자 메시지 추가, 경보 레벨과 경보 항목 둘 다 없으면 경보가 안날라온다는 확인 필요
  }
  else if (currentFilterOption.items.size === 0) {

  }
  else if (currentFilterOption.levels.size === 0) {

  }

  // levels + items 병합 (Set.union 미지원 브라우저 호환)
  currentStatus.keysFilter = Array.from(new Set([...currentFilterOption.levels, ...currentFilterOption.items]));
  // urlManager.updateUrlParams();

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
    .then((res) => {
      if (!res.ok) throw new Error('경보 설정 저장에 실패했습니다.');
      return res.json();
    })
    .then(() => {
      location.reload();
    })
    .catch((err) => {
      console.error('[alarm] filter save error:', err);
      alert('경보 항목 설정 저장에 실패했습니다. 다시 시도해 주세요.');
    });
};

const debouncedFilterSaveAction = debounce(filterSaveAction);

document.querySelectorAll('.page_name.alarm .box input[key][type="checkbox"]')
  .forEach(element => {
    element.addEventListener('change', debouncedFilterSaveAction);
  });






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

const findLatestDate = () => {
  const items = document.querySelectorAll('tr[key]');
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

const titleLastDateSpan = document.querySelector(`span[key="title-last-date"]`);
const updateTitleLastDate = (dt) => {
  const ds = formatStringDateForTitle(dt);
  titleLastDateSpan.textContent = ds;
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
      const page = Number(currentURL.searchParams.get('page') || 1);
      if (page === 1) {
        createAlarm(item); // TODO : 페이지가 1이 아닐때 다른 방법으로 알려줘야할듯
      }

      alarmTotalCount = alarmTotalCount + 1;
    }

    alarmTotalPages = parseInt((alarmTotalCount - 1) / alarmPageSize) + 1;
    alarmTotalPagesEle.textContent = alarmTotalPages;
    alarmTotalCountEle.textContent = alarmTotalCount;
    removeOldItems(alarmPageSize);
  }
});

currentFilterOptionInit();

document.querySelectorAll('.table_wrap tbody tr[key]').forEach(item => {
  const alarm = new Alarm(item);
  alarm.setAlarmLevel(alarm._getAttribute('alarm_level'));
  const recogBtn = alarm.element.querySelector(`[key="recog_btn"] button:not(.opacity)`);
  recogBtn && recogBtn.addEventListener('click', alarmRecognitionAction);

  item.addEventListener('click', () => {
    const haveToToggle = !item.classList.contains('highlighted');
    document.querySelectorAll('.table_wrap tbody tr[key]')
      .forEach(item => item.classList.remove('highlighted'));

    if (haveToToggle) item.classList.toggle('highlighted');
  });

  new RapidClickDetector(item, 2, 200);
  item.addEventListener('rapidclick', (e) => {
    const url = `/list/${alarm.getDeviceType()}/${alarm.getSrn()}`;
    location.href = url;
  });
});





document.querySelectorAll('.page_name.alarm .box.level input[key][type="checkbox"]')
  .forEach(element => {
    const key = element.getAttribute('key');
    element.addEventListener('change', e => {
      currentURL.searchParams.delete('page');
      
      if (key === 'all') {
        if (element.value) {
          document.querySelectorAll('.page_name.alarm .box.level input[type="checkbox"]:not([key="all"])').
            forEach(elementWithoutAll => elementWithoutAll.checked = false);
        }
      }
      else {
        let allChecked = true;
        document.querySelectorAll('.page_name.alarm .box.level input[type="checkbox"]:not([key="all"])').
          forEach(elementWithoutAll => allChecked &= elementWithoutAll.checked);

        const allCheckInput = document.querySelector('.page_name.alarm .box.level input[type="checkbox"][key="all"]');
        if (allCheckInput && allChecked != allCheckInput.checked) {
          allCheckInput.checked = allChecked;
          if (allChecked) {
            allCheckInput.dispatchEvent(new Event('change'));
          }
        }
      }
    });
  });


const currentURL = new URL(location.href);

document.querySelectorAll('button.title.menu_toggle_btn, button.box_top_tit')
  .forEach(element => {
    element.addEventListener('click', (e) => {
      element.classList.toggle('fold');

      const buttonId = element.id;
      if (!buttonId) return;

      const searchParams = currentURL.searchParams;

      const hasFoldClass = element.classList.contains('fold');
      searchParams.set(buttonId, hasFoldClass.toString());

      const newUrl = currentURL.pathname + '?' + searchParams.toString() + currentURL.hash;
      window.history.replaceState({}, '', newUrl);
    });
  });

const redirect = (url) => history.replaceState ?
  (history.replaceState(null, document.title, url), history.go(0)) :
  location.replace(url);

document.querySelector('button[key="left-refresh"]').addEventListener('click', () => {
  currentURL.searchParams.delete('page');

  const checkedAlarmLevels = document.querySelectorAll('div.left_area input[name=type01]:checked');
  const checkedAlarmEvents = document.querySelectorAll('div.left_area input[name=type02]:checked');
  const checkedAlarmSystems = document.querySelectorAll('div.left_area input[name=type03]:checked');
  checkedAlarmLevels.forEach(value => (value.checked = false));
  checkedAlarmEvents.forEach(value => (value.checked = false));
  checkedAlarmSystems.forEach(value => (value.checked = false));
  alarmDefaultFilter.forEach(filter => {
    const ele = document.querySelector(`.page_name.alarm .box input[key="${filter}"][type="checkbox"]`);
    if (ele) {
      ele.checked = true;
      ele.dispatchEvent(new Event('change'));
    }
  });

  debouncedFilterSaveAction();
});

const pagenationSt = document.querySelector('.pagination_st');
const pageLeftBtn = pagenationSt.querySelector('.arrow.left_move');
const pageInput = pagenationSt.querySelector('.pageInput');
const pageRightBtn = pagenationSt.querySelector('.arrow.right_move');
pageLeftBtn.addEventListener('click', () => {
  const page = Number(currentURL.searchParams.get('page') || 1);
  if (page > 1) currentURL.searchParams.set('page', page - 1);

  redirect(currentURL.toString());
});
pageInput.addEventListener('change', () => {
  const max = Number(pageInput.getAttribute('max') || 1);
  if (pageInput.value < 1 || pageInput.value > max) return;
  currentURL.searchParams.set('page', pageInput.value);

  redirect(currentURL.toString());
});
pageRightBtn.addEventListener('click', () => {
  const page = Number(currentURL.searchParams.get('page') || 1);
  const max = Number(pageInput.getAttribute('max') || 0);
  if (page < max) currentURL.searchParams.set('page', page + 1);

  redirect(currentURL.toString());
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

// document.querySelector('.turn_off_alarm').addEventListener('click', () => alert('기능 준비 중 입니다.'));