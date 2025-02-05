import "/js/common/firebase.mjs";
import "/js/common/customSelect.mjs";
import { authenticatedFetch, getCsrfToken } from '/js/common/authenticatedFetch.mjs';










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
    currentURL.searchParams.set('ia', leftOrganization.value);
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