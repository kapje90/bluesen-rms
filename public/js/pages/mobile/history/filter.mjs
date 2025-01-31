import "/js/common/firebase.mjs";
import "/js/common/customSelect.mjs";
import { openFailPop } from '/js/include/mobile/fail-pop.mjs';
const alarmHistoryQueryParmas = {};

const filterPlate = document.querySelector('.side_plate.history');
const filterCloseBtn = document.querySelector('.side_plate.history .close_btn');
const filterRefreshbtn = document.querySelector('.side_plate.history .refresh_btn');
const filterSaveBtn = document.querySelector('.side_plate.history .save_wrap .save');

const deviceTypeSelect = document.querySelector('.side_plate.history .item_wrap select[name="device-type"]');
const alarmLevelSelect = document.querySelector('.side_plate.history .item_wrap select[name="alarm-level"]');
const alarmTypeSelect = document.querySelector('.side_plate.history .item_wrap select[name="alarm-type"]');
const alarmStateSelect = document.querySelector('.side_plate.history .item_wrap div[key="alarm-state"]');
const alarmItemTypeSelect = document.querySelector('.side_plate.history .item_wrap select[name="alarm-item-type"]');
const installationAreaInput = document.querySelector('.side_plate.history .item_wrap input[key="installation-area"]');
const alarmMessageInput = document.querySelector('.side_plate.history .item_wrap input[key="alarm-message"]');

const PERIOD_BOX_SELECTOR = '.side_plate .in .item_wrap .item.period .right_c .floor01 .box';
const CUSTOM_PERIOD_BOX_SELECTOR = `${PERIOD_BOX_SELECTOR}.type04`;

const DEFAULT_ALARM_HISTORY_PEROID = Number(document.getElementById('DEFAULT_ALARM_HISTORY_PEROID').getAttribute('value'));

const handleDateChange = () => {
  document.querySelector(CUSTOM_PERIOD_BOX_SELECTOR).classList.add('active');
  document.querySelectorAll(PERIOD_BOX_SELECTOR).forEach(box => {
    if (!box.classList.contains('type04')) {
      box.classList.remove('active');
    }
  });
};

const defaultStartDate = new Date(document.getElementById('default-start-date').getAttribute('value'));
const defaultEndDate = new Date(document.getElementById('default-end-date').getAttribute('value'));
const commonFlatpickrConfig = {
  enableTime: true,
  time_24hr: false,
  dateFormat: "Y.m.d. H:i",
  locale: "ko",
  disableMobile: true,
  confirmIcon: "<i class='fa fa-check'></i>",
  confirmText: "확인",
  showAlways: false,
  plugins: [
    new confirmDatePlugin({
      confirmIcon: "<i class='fa fa-check'></i>",
      confirmText: "확인",
      showAlways: false,
    })
  ],
  onChange: handleDateChange
};

const getDateByPeriod = (date, period) => {
  if (!date || !(date instanceof Date)) {
    throw new Error('Invalid date input');
  }

  if (!period || typeof period !== 'object') {
    throw new Error('Period must be an object');
  }

  const dateCopy = new Date(date);
  dateCopy.setHours(0, 0, 0, 0)

  if ('months' in period) {
    dateCopy.setMonth(date.getMonth() - period.months);
  }

  if ('days' in period) {
    dateCopy.setDate(date.getDate() - period.days);
  }

  return dateCopy;
};

const fpstart = flatpickr(".date_custom01_start", {
  ...commonFlatpickrConfig,
  defaultDate: defaultStartDate
});

const fpend = flatpickr(".date_custom01_end", {
  ...commonFlatpickrConfig,
  defaultDate: defaultEndDate
});

const resetSelectedFilter = () => {
  const now = new Date();

  fpstart.setDate(getDateByPeriod(now, { days: DEFAULT_ALARM_HISTORY_PEROID }));
  fpend.setDate(now);

  document.querySelectorAll(PERIOD_BOX_SELECTOR).forEach(element => {
    element.classList.remove('active');

    if (element.classList.contains('type01')) element.classList.add('active');
  });

  deviceTypeSelect.value = '';
  alarmLevelSelect.value = '';
  alarmTypeSelect.value = '';
  alarmStateSelect.querySelectorAll('input').forEach(e => e.checked = true);
  alarmItemTypeSelect.value = '';
  installationAreaInput.value = '';
  alarmMessageInput.value = '';
};

const filterClose = (e) => {
  filterPlate.classList.remove('ani');
  setTimeout(() => {
    filterPlate.classList.remove('active');
    window.removeEventListener('popstate', filterClose);
    if (history.state && history.state.historyFilterPlate) history.back();
  }, 100);
};


filterCloseBtn.addEventListener('click', filterClose);

filterRefreshbtn.addEventListener('click', () => {
  resetSelectedFilter();
});

filterSaveBtn.addEventListener('click', (e) => {
  e.preventDefault();

  const alarmStateList = Array.from(alarmStateSelect.querySelectorAll('input[key]:checked')).map(e => e.getAttribute('key'));
  if(!alarmStateList.length) {
    return openFailPop('경보 상태를 선택해 주십시오.');
  }

  alarmHistoryQueryParmas.dt = deviceTypeSelect.value;
  alarmHistoryQueryParmas.al = alarmLevelSelect.value;
  alarmHistoryQueryParmas.at = alarmTypeSelect.value;
  alarmHistoryQueryParmas.as = alarmStateList;
  alarmHistoryQueryParmas.ait = alarmItemTypeSelect.value;
  alarmHistoryQueryParmas.ia = installationAreaInput.value;
  alarmHistoryQueryParmas.am = alarmMessageInput.value;
  alarmHistoryQueryParmas.sm = undefined;
  alarmHistoryQueryParmas.em = undefined;

  document.querySelectorAll(PERIOD_BOX_SELECTOR).forEach(element => {
    if (element.classList.contains('active')) {
      if (element.classList.contains('type01'))
        alarmHistoryQueryParmas.d = 7;
      else if (element.classList.contains('type02'))
        alarmHistoryQueryParmas.d = 15;
      else if (element.classList.contains('type03'))
        alarmHistoryQueryParmas.m = 1;
      else if (element.classList.contains('type04')) {
        alarmHistoryQueryParmas.sm = fpstart.selectedDates[0].toISOString();
        alarmHistoryQueryParmas.em = fpend.selectedDates[0].toISOString();
      }
    }
  });

  const url = new URL(`${location.origin}${location.pathname}`);
  const resultUrl = new URL(`${location.origin}${location.pathname}/result`);
  Object
    .entries(alarmHistoryQueryParmas)
    .forEach(([key, value]) => {
      if (value !== undefined && value !== '') {
        if (Array.isArray(value)) {
          value.forEach(v => {
            url.searchParams.append(key, v);
            resultUrl.searchParams.append(key, v);
          });
        }
        else {
          url.searchParams.append(key, value);
          resultUrl.searchParams.append(key, value);
        }
      }
    });
  const stringUrl = url.toString();
  if (history.replaceState) {
    history.replaceState(null, document.title, stringUrl);
    history.go(0);
  }
  else {
    location.replace(stringUrl);
  }
  window.location.href = resultUrl.toString();

});

// 기간 버튼 선택시
document.querySelector('.side_plate .in .item_wrap .item.period .right_c .floor01').addEventListener('click', (e) => {
  if (e.target.classList.contains('box')) {
    e.currentTarget.querySelectorAll('.box').forEach(box => {
      box.classList.remove('active');
    });
    e.target.classList.add('active');

    if (!e.target.classList.contains('type04')) {
      let period = null;
      if (e.target.classList.contains('type01')) {
        period = { days: 7 };
      }
      else if (e.target.classList.contains('type02')) {
        period = { days: 15 };
      }
      else if (e.target.classList.contains('type03')) {
        period = { months: 1 };
      }

      const now = new Date();
      fpstart.setDate(getDateByPeriod(now, period));
      fpend.setDate(now);
    }
  }
});