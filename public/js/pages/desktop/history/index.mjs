import "/js/common/firebase.mjs";
import "/js/common/customSelect.mjs";
import { authenticatedFetch } from '/js/common/authenticatedFetch.mjs';

const HISTORY_POPUP_TEMPLATE = document.getElementById('history-popup-template').cloneNode(true);

const alarmLevelToData = {};
document.getElementById('alarm-level-info').querySelectorAll('div').forEach(value => {
  alarmLevelToData[value.getAttribute('level')] = {
    color: value.getAttribute('color'),
  };
});

const dateObjToString = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  const hour = String(date.getHours()).padStart(2, '0');
  const minute = String(date.getMinutes()).padStart(2, '0');

  return `${year}.${month}.${day}. ${hour}:${minute}`;
};

const keyMappings = {
  'value': '데이터',
  'description': '설명',
  'city': '도시 명',
  'address': '상세 주소',
  'lat': '위도',
  'lng': '경도',
  'install_dt': '설치 일자',
  'user_list': '담당자',
  'oldValue': '수정 전',
  'newValue': '수정 후',
  'recog': '경보인식',
  'user_name': '사용자명',
  'recognition_time': '일시',
  'alarm_item': '경보항목',
  'alarm_enable': '경보여부',
  'alarm_type': '경보종류',
  'alarm_level': '경보레벨',
  'alarm_delay': '경보지연',
  'alarm_occ_string': '경보발생시 표시 문자열',
  'alarm_free_string': '경보해제시 표시 문자열',
  'hihi_value': 'HiHi 경계값',
  'high_value': 'high 경계값',
  'low_value': 'low 경계값',
  'lolo_value': 'LoLo 경계값',
  'changes': '변경사항',
  'added': '신규항목',
  'removed': '제거항목',
};

const parseISODate = (input) => {
  if (typeof input !== 'string') {
    return input;
  }

  const isoDatePattern = /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?(?:Z|[+-]\d{2}:?\d{2})?)?$/;

  if (isoDatePattern.test(input)) {
    const date = new Date(input);
    return isNaN(date.getTime()) ? input : dateObjToString(date);
  }

  return input;
};

const displayFormattedJSON = (data, container) => {
  const translateKey = (key) => {
    return keyMappings[key] || key;
  };

  const objectToHTML = (obj, isTopLevel = true) => {
    const ul = document.createElement('ul');
    ul.style.listStyle = 'none';

    if (!isTopLevel) {
      ul.style.border = '1px solid #ddd';
      ul.style.borderRadius = '4px';
      ul.style.padding = '15px';
      ul.style.margin = '8px 0';
    } else {
      ul.style.padding = '0';
      ul.style.margin = '8px 0';
    }

    for (const [key, value] of Object.entries(obj)) {
      const li = document.createElement('li');
      const translatedKey = translateKey(key);

      if (typeof value === 'object' && value !== null) {
        li.innerHTML = isNaN(translatedKey) ? `<strong>${translatedKey}:</strong>` : '';
        li.appendChild(objectToHTML(value, false));
      } else {
        const strong = isNaN(translatedKey) ? `<strong>${translatedKey}:</strong> ` : '';
        li.innerHTML = `${strong}${parseISODate(value)}`;
      }

      ul.appendChild(li);
    }

    return ul;
  };

  container.appendChild(objectToHTML(data));
};

const openEventPopup = (info, date) => {
  const popup = HISTORY_POPUP_TEMPLATE.cloneNode(true);

  popup.querySelector('td[key="date"]').textContent = date;
  popup.querySelector('td[key="address"]').textContent = info.target_device_address;
  popup.querySelector('td[key="name"]').textContent = info.user_name;
  popup.querySelector('td[key="event"]').textContent = info.type_description;
  displayFormattedJSON(info.action, popup.querySelector('td[key="description"]'));

  popup.querySelector('.right .close button').addEventListener('click', (e) => {
    popup.remove();
  });

  popup.style.display = 'flex';
  document.body.appendChild(popup);
};

document.querySelectorAll('.page_name.history .table_wrap tbody tr').forEach(tr => {
  const eventBtn = tr.querySelector('.event_btn');
  eventBtn && eventBtn.addEventListener('click', (e) => {
    const tdInfo = tr.querySelector('td[info]');
    const info = JSON.parse(tdInfo.getAttribute('info'));

    const tdDate = tr.querySelector('td[date]').getAttribute('date');
    const date = new Date(tdDate);

    openEventPopup(info, dateObjToString(date));
  });

  const levelEle = tr.querySelector('td[key=alarm_level] span');
  const datetimeEle = tr.querySelector('td[key=alarm_datetime]');
  const alarmTypeEle = tr.querySelector('td[key=alarm_type]');
  const eventBtnIconEle = alarmTypeEle.querySelector('i');
  const level = Number(levelEle.textContent);
  const color = alarmLevelToData[level].color;
  if (color) {
    levelEle.style.color = color;
    levelEle.style.border = `1px solid ${color}`;
    levelEle.style.padding = `3px 8px`;
    levelEle.style.width = `27px`;
    levelEle.style.display = `inline-block`;
    levelEle.style['border-radius'] = `7px`;
    datetimeEle.style.color = color;
    alarmTypeEle.style.color = color;
    eventBtnIconEle && (eventBtnIconEle.style.backgroundColor = color);
  }

  tr.addEventListener('click', () => {
    const haveToToggle = !tr.classList.contains('highlighted');
    document.querySelectorAll('.page_name.history .table_wrap tbody tr')
      .forEach(item => item.classList.remove('highlighted'));

    if (haveToToggle) tr.classList.toggle('highlighted');
  });
});

const excelDownloadBtn = document.getElementById('excel-download-btn');
const excelDownloadQuery = excelDownloadBtn.getAttribute('query');
excelDownloadBtn.addEventListener('click', (e) => {
  if (!confirm('경보 이력을 다운로드하시겠습니까?')) return;
  const url = `api/devices/history/alarm?${excelDownloadQuery}&mode=download`;
  const method = 'GET';

  authenticatedFetch(url, {
    method,
  })
    .then(async (response) => {
      if (!response.ok)
        throw new Error(JSON.stringify(await response.json()));

      const disposition = response.headers.get('Content-Disposition');
      let fileName = 'downloaded_file';
      if (disposition && disposition.indexOf('filename=') !== -1) {
        const matches = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
        if (matches != null && matches[1]) {
          fileName = decodeURIComponent(matches[1].replace(/['"]/g, ''));
        }
      }
      return response.blob().then(blob => ({ blob, fileName }));
    })
    .then(obj => {
      const url = window.URL.createObjectURL(obj.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = obj.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    })
    .catch(err => {
      console.error(err);
      alert('엑셀 다운로드 처리 중 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터에 문의해 주세요.');
    });
});



const currentURL = new URL(location.href);

const redirect = (url) => history.replaceState ?
  (history.replaceState(null, document.title, url), history.go(0)) :
  location.replace(url);



const leftAreaEle = document.querySelector('.left_area');
const leftPeriod = leftAreaEle.querySelector('div[key=left-period]');
const startMonthInputEle = leftPeriod.querySelector('input[key=start-month]');
const endMonthInputEle = leftPeriod.querySelector('input[key=end-month]');
const type01 = leftPeriod.querySelector('button.box.type01');
const type02 = leftPeriod.querySelector('button.box.type02');
const type03 = leftPeriod.querySelector('button.box.type03');
const type04 = leftPeriod.querySelector('button.box.type04');
type01.addEventListener('click', (e) => {
  currentURL.searchParams.delete('sm');
  currentURL.searchParams.delete('em');
  currentURL.searchParams.delete('m');
  currentURL.searchParams.set('d', 7);
  redirect(currentURL.toString());
});
type02.addEventListener('click', (e) => {
  currentURL.searchParams.delete('sm');
  currentURL.searchParams.delete('em');
  currentURL.searchParams.delete('m');
  currentURL.searchParams.set('d', 15);
  redirect(currentURL.toString());
});
type03.addEventListener('click', (e) => {
  currentURL.searchParams.delete('sm');
  currentURL.searchParams.delete('em');
  currentURL.searchParams.delete('d');
  currentURL.searchParams.set('m', 1);
  redirect(currentURL.toString());
});
type04.addEventListener('click', (e) => {
  currentURL.searchParams.delete('d');
  currentURL.searchParams.delete('m');
  type01.classList.remove('active');
  type02.classList.remove('active');
  type03.classList.remove('active');
  type04.classList.add('active');
});

const defaultStartDate = new Date(startMonthInputEle.value);
const defaultEndDate = new Date(endMonthInputEle.value);
let isDateChange = false;
const commonFlatpickrConfig = {
  enableTime: true,
  time_24hr: false,
  dateFormat: "Y.m.d. H:i",
  locale: "ko",
  disableMobile: true,
  confirmIcon: "<i class='fa fa-check'></i>",
  confirmText: "확인",
  showAlways: false,
  defaultDate: new Date(),
  plugins: [
    new confirmDatePlugin({
      confirmIcon: "<i class='fa fa-check'></i>",
      confirmText: "확인",
      showAlways: false,
    })
  ],
  onChange: () => {
    type04.click();
    isDateChange = true;
  },
  onClose: () => {
    if (isDateChange) {
      isDateChange = false;
      currentURL.searchParams.delete('d');
      currentURL.searchParams.delete('m');
      currentURL.searchParams.set('sm', startMonthInputEle.value);
      currentURL.searchParams.set('em', endMonthInputEle.value);
      redirect(currentURL.toString());
    }
  }
};
const fpstart = flatpickr("input[key=start-month]", {
  ...commonFlatpickrConfig,
  defaultDate: defaultStartDate
});

const fpend = flatpickr("input[key=end-month]", {
  ...commonFlatpickrConfig,
  defaultDate: defaultEndDate
});

const leftDeviceSrn = leftAreaEle.querySelector('select[name=left-device-srn]');
leftDeviceSrn.addEventListener('change', (e) => {
  if (leftDeviceSrn.value !== '')
    currentURL.searchParams.set('srn', leftDeviceSrn.value);
  else currentURL.searchParams.delete('srn');
  redirect(currentURL.toString());
});
const leftAlarmLevel = leftAreaEle.querySelector('select[name=left-alarm-level]');
leftAlarmLevel.addEventListener('change', (e) => {
  if (leftAlarmLevel.value !== '')
    currentURL.searchParams.set('al', leftAlarmLevel.value);
  else currentURL.searchParams.delete('al');
  redirect(currentURL.toString());
});
const leftAlarmType = leftAreaEle.querySelector('select[name=left-alarm-type]');
leftAlarmType.addEventListener('change', (e) => {
  if (leftAlarmType.value !== '')
    currentURL.searchParams.set('at', leftAlarmType.value);
  else currentURL.searchParams.delete('at');
  redirect(currentURL.toString());
});
const leftAlarmState = leftAreaEle.querySelector('div[key=left-alarm-state]');
const leftAlarmState1 = leftAlarmState.querySelector('input[type=checkbox][key="1"]');
const leftAlarmState2 = leftAlarmState.querySelector('input[type=checkbox][key="2"]');
const leftAlarmState0 = leftAlarmState.querySelector('input[type=checkbox][key="0"]');
const leftAlarmStateChange = (e) => {
  const value1 = leftAlarmState1.checked;
  const value2 = leftAlarmState2.checked;
  const value0 = leftAlarmState0.checked;

  const values = [];
  if (value0) values.push(0);
  if (value1) values.push(1);
  if (value2) values.push(2);

  currentURL.searchParams.delete('as');
  if (values.length < 3)
    values.forEach(v => currentURL.searchParams.append('as', v));

  redirect(currentURL.toString());
};
leftAlarmState1.addEventListener('change', leftAlarmStateChange);
leftAlarmState2.addEventListener('change', leftAlarmStateChange);
leftAlarmState0.addEventListener('change', leftAlarmStateChange);

const leftInstallationAddress = leftAreaEle.querySelector('input[key=installation-area]');
leftInstallationAddress.addEventListener('change', (e) => {
  if (leftInstallationAddress.value === '')
    currentURL.searchParams.delete('ia');
  else
    currentURL.searchParams.set('ia', leftInstallationAddress.value);
  redirect(currentURL.toString());
});
const leftAlarmMessage = leftAreaEle.querySelector('input[key=alarm-message]');
leftAlarmMessage.addEventListener('change', (e) => {
  if (leftAlarmMessage.value === '')
    currentURL.searchParams.delete('am');
  else
    currentURL.searchParams.set('am', leftAlarmMessage.value);
  redirect(currentURL.toString());
});

leftAreaEle.querySelector('button[key=left-refresh]').addEventListener('click', (e) => {
  currentURL.searchParams.delete('sm');
  currentURL.searchParams.delete('em');
  currentURL.searchParams.delete('m');
  currentURL.searchParams.delete('d');
  currentURL.searchParams.delete('srn');
  currentURL.searchParams.delete('al');
  currentURL.searchParams.delete('at');
  currentURL.searchParams.delete('as');
  currentURL.searchParams.delete('ia');
  currentURL.searchParams.delete('am');

  redirect(currentURL.toString());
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

// 문서에 단일 이벤트 리스너 추가
document.addEventListener('click', (e) => {
  // disabled 클래스를 가진 div 내부의 클릭인지 확인
  if (e.target.closest('label.disabled')) {
    e.preventDefault();
    e.stopPropagation();
  }
}, true);