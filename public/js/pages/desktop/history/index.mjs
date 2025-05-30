import "/js/common/firebase.mjs";
import "/js/common/customSelect.mjs";
import { authenticatedFetch } from '/js/common/authenticatedFetch.mjs';
import { openEventDetailPopup } from '/js/include/common/event-detail-pop.mjs';

const alarmLevelToData = {};
document.getElementById('alarm-level-info').querySelectorAll('div').forEach(value => {
  alarmLevelToData[value.getAttribute('level')] = {
    color: value.getAttribute('color'),
  };
});

document.querySelectorAll('.page_name.history .table_wrap tbody tr').forEach(tr => {
  const eventBtn = tr.querySelector('.event_btn');
  eventBtn && eventBtn.addEventListener('click', (e) => {
    const tdInfo = tr.querySelector('td[info]');
    const info = JSON.parse(tdInfo.getAttribute('info'));

    const tdDate = tr.querySelector('td[date]').getAttribute('date');
    const date = new Date(tdDate);

    openEventDetailPopup(info, date, false);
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
  const url = `api/devices/history/alarm?${excelDownloadQuery}&mode=download&format=xlsx`;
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
  currentURL.searchParams.delete('page');
  
  currentURL.searchParams.delete('sm');
  currentURL.searchParams.delete('em');
  currentURL.searchParams.delete('m');
  currentURL.searchParams.set('d', 7);
  redirect(currentURL.toString());
});
type02.addEventListener('click', (e) => {
  currentURL.searchParams.delete('page');

  currentURL.searchParams.delete('sm');
  currentURL.searchParams.delete('em');
  currentURL.searchParams.delete('m');
  currentURL.searchParams.set('d', 15);
  redirect(currentURL.toString());
});
type03.addEventListener('click', (e) => {
  currentURL.searchParams.delete('page');

  currentURL.searchParams.delete('sm');
  currentURL.searchParams.delete('em');
  currentURL.searchParams.delete('d');
  currentURL.searchParams.set('m', 1);
  redirect(currentURL.toString());
});
type04.addEventListener('click', (e) => {
  currentURL.searchParams.delete('page');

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

      currentURL.searchParams.delete('page');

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
  currentURL.searchParams.delete('page');

  if (leftDeviceSrn.value !== '')
    currentURL.searchParams.set('srn', leftDeviceSrn.value);
  else currentURL.searchParams.delete('srn');
  redirect(currentURL.toString());
});
const leftAlarmLevel = leftAreaEle.querySelector('select[name=left-alarm-level]');
leftAlarmLevel.addEventListener('change', (e) => {
  currentURL.searchParams.delete('page');

  if (leftAlarmLevel.value !== '')
    currentURL.searchParams.set('al', leftAlarmLevel.value);
  else currentURL.searchParams.delete('al');
  redirect(currentURL.toString());
});
const leftAlarmType = leftAreaEle.querySelector('select[name=left-alarm-type]');
leftAlarmType.addEventListener('change', (e) => {
  currentURL.searchParams.delete('page');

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
  currentURL.searchParams.delete('page');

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
  currentURL.searchParams.delete('page');

  if (leftInstallationAddress.value === '')
    currentURL.searchParams.delete('ia');
  else
    currentURL.searchParams.set('ia', leftInstallationAddress.value);
  redirect(currentURL.toString());
});
const leftAlarmMessage = leftAreaEle.querySelector('input[key=alarm-message]');
leftAlarmMessage.addEventListener('change', (e) => {
  currentURL.searchParams.delete('page');

  if (leftAlarmMessage.value === '')
    currentURL.searchParams.delete('am');
  else
    currentURL.searchParams.set('am', leftAlarmMessage.value);
  redirect(currentURL.toString());
});

leftAreaEle.querySelector('button[key=left-refresh]').addEventListener('click', (e) => {
  currentURL.searchParams.delete('page');
  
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