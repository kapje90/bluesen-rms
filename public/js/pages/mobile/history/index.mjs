import "/js/common/firebase.mjs";
import { authenticatedFetch } from '/js/common/authenticatedFetch.mjs';
import { loadingWrapCloseBtn, openLoading, closeLoading } from '/js/include/mobile/loading-wrap.mjs';
const alarmHistoryQueryParmas = JSON.parse(document.getElementById('alarm-history-query-params').getAttribute('value'));

const filterOpenBtn = document.querySelector('.top_menu .filter_wrap .filter_info');
const filterOpenBtnStartText = document.querySelector('.top_menu .filter_wrap .filter_info div[key=start]');
const filterOpenBtnEndText = document.querySelector('.top_menu .filter_wrap .filter_info div[key=end]');
const filterCountText = document.querySelector('.top_menu .filter_wrap .filter_btn .num');
const filterPlate = document.querySelector('.side_plate.history');
const filterCloseBtn = document.querySelector('.side_plate.history .close_btn');
const filterRefreshbtn = document.querySelector('.side_plate.history .refresh_btn');
const filterSaveBtn = document.querySelector('.side_plate.history .save_wrap .save');

const deviceTypeSelect = document.querySelector('.side_plate.history .item_wrap select[name="device-type"]');
const alarmLevelSelect = document.querySelector('.side_plate.history .item_wrap select[name="alarm-level"]');
const alarmTypeSelect = document.querySelector('.side_plate.history .item_wrap select[name="alarm-type"]');
const alarmStateSelect = document.querySelector('.side_plate.history .item_wrap select[name="alarm-state"]');
const alarmItemTypeSelect = document.querySelector('.side_plate.history .item_wrap select[name="alarm-item-type"]');
const installationAreaInput = document.querySelector('.side_plate.history .item_wrap input[key="installation-area"]');
const alarmMessageInput = document.querySelector('.side_plate.history .item_wrap input[key="alarm-message"]');

const PERIOD_BOX_SELECTOR = '.side_plate .in .item_wrap .item.period .right_c .floor01 .box';
const CUSTOM_PERIOD_BOX_SELECTOR = `${PERIOD_BOX_SELECTOR}.type04`;

const DEFAULT_ALARM_HISTORY_PEROID = Number(document.getElementById('DEFAULT_ALARM_HISTORY_PEROID').getAttribute('value'));
const alarmLevelToData = {};
document.getElementById('alarm-level-info').querySelectorAll('div').forEach(value => {
  alarmLevelToData[value.getAttribute('level')] = {
    color: value.getAttribute('color'),
  };
});
const alarmLevelColorApply = (element) => {
  const alarmLevel = element.querySelector('div[key=alarm_level]');
  const level = Number(alarmLevel.textContent);

  const color = alarmLevelToData[level].color;
  if (color) {
    const border = `1px solid ${color}`;
    alarmLevel.style.backgroundColor = color;
    alarmLevel.style.border = border;
    if (alarmLevel.previousElementSibling) {
      alarmLevel.previousElementSibling.style.border = border;
    }
  }
};

const pageNavigationEle = document.getElementById('page-navigation');
const pageNavigation = {
  page: Number(pageNavigationEle.getAttribute('page')),
  totalPages: Number(pageNavigationEle.getAttribute('totalPages')),
  start: pageNavigationEle.getAttribute('start'),
  end: pageNavigationEle.getAttribute('end'),
  loading: false,
  cancel: false,
};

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

const getDateByMonthPeriod = (date, period) => {
  const dateCopy = new Date(date);
  dateCopy.setMonth(date.getMonth() - period);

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

  fpstart.setDate(getDateByMonthPeriod(now, DEFAULT_ALARM_HISTORY_PEROID));
  fpend.setDate(now);

  document.querySelectorAll(PERIOD_BOX_SELECTOR).forEach(element => {
    element.classList.remove('active');

    if (element.classList.contains('type03')) element.classList.add('active');
  });

  deviceTypeSelect.value = '';
  alarmLevelSelect.value = '';
  alarmTypeSelect.value = '';
  alarmStateSelect.value = '';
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

filterOpenBtn.addEventListener('click', () => {
  filterPlate.classList.add('active');
  setTimeout(() => {
    filterPlate.classList.add('ani');
    history.pushState({ historyFilterPlate: true }, '');
    window.addEventListener('popstate', filterClose);
  }, 100);
});

filterCloseBtn.addEventListener('click', filterClose);

filterRefreshbtn.addEventListener('click', () => {
  resetSelectedFilter();
});

filterSaveBtn.addEventListener('click', (e) => {
  e.preventDefault();

  alarmHistoryQueryParmas.dt = deviceTypeSelect.value;
  alarmHistoryQueryParmas.al = alarmLevelSelect.value;
  alarmHistoryQueryParmas.at = alarmTypeSelect.value;
  alarmHistoryQueryParmas.as = alarmStateSelect.value;
  alarmHistoryQueryParmas.ait = alarmItemTypeSelect.value;
  alarmHistoryQueryParmas.ia = installationAreaInput.value;
  alarmHistoryQueryParmas.am = alarmMessageInput.value;
  alarmHistoryQueryParmas.sm = undefined;
  alarmHistoryQueryParmas.em = undefined;

  document.querySelectorAll(PERIOD_BOX_SELECTOR).forEach(element => {
    if (element.classList.contains('active')) {
      if (element.classList.contains('type01'))
        alarmHistoryQueryParmas.m = 1;
      else if (element.classList.contains('type02'))
        alarmHistoryQueryParmas.m = 6;
      else if (element.classList.contains('type03'))
        alarmHistoryQueryParmas.m = 12;
      else if (element.classList.contains('type04')) {
        alarmHistoryQueryParmas.sm = fpstart.selectedDates[0].toISOString();
        alarmHistoryQueryParmas.em = fpend.selectedDates[0].toISOString();
      }
    }
  });

  const url = new URL(`${location.origin}${location.pathname}`);
  Object
    .entries(alarmHistoryQueryParmas)
    .forEach(([key, value]) => {
      if (value !== undefined && value !== '') {
        url.searchParams.append(key, value);
      }
    });

  filterClose();
  if (history.replaceState) {
    history.replaceState(null, document.title, url.toString(0));
    history.go(0);
  }
  else {
    location.replace(url.toString(0));
  }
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
        period = 1;
      }
      else if (e.target.classList.contains('type02')) {
        period = 6;
      }
      else if (e.target.classList.contains('type03')) {
        period = 12;
      }

      const now = new Date();
      fpstart.setDate(getDateByMonthPeriod(now, period));
      fpend.setDate(now);
    }
  }
});

const isShowable = (element) => {
  let isShow = true;

  if (!isNaN(alarmHistoryQueryParmas.as) && alarmHistoryQueryParmas.as) {
    if (alarmHistoryQueryParmas.as === 1) {
      const classList = element.querySelector('div[key="alarm_state"]').classList;
      if (!(classList.contains('occurrence_0') || classList.contains('occurrence_1')))
        isShow = false;
    }
    else if (alarmHistoryQueryParmas.as === 2) {
      if (!element.querySelector('div[key="alarm_state"]').classList.contains('recognition'))
        isShow = false;
    }
  }
  if (isShow && alarmHistoryQueryParmas.ait) {
    if (element.getAttribute('alarm_item_type') !== alarmHistoryQueryParmas.ait)
      isShow = false;
  }
  if (isShow && alarmHistoryQueryParmas.ia) {
    if (!element.querySelector('span[key="address"]').textContent.includes(alarmHistoryQueryParmas.ia))
      isShow = false;
  }
  if (isShow && alarmHistoryQueryParmas.am) {
    if (!element.querySelector('div[key="alarm_item"]').textContent.includes(alarmHistoryQueryParmas.am))
      isShow = false;
  }

  return isShow;
};

let alarmCount = 0;
const alarmItemFilter = (item) => {
  // 일자, 장비타입, 경보레벨, 경보종류, 경보상태(해제, 발생)는 서버에서 필터링해줌,
  // 경보상태(인식), 경보원, 설치지역, 경보메세지는 사용자 클라이언트에서 필터링 해주어야함.
  const isShow = isShowable(item);

  if (isShow) {
    alarmLevelColorApply(item);

    item.style.display = '';
    alarmCount++;

    item.addEventListener('click', (e) => {
      const deviceType = item.getAttribute('deviceType');
      const srn = item.getAttribute('srn');
      const url = `/m/list/${deviceType}/${srn}`;
      window.location.href = url;
    });

    if (Object.keys(alarmHistoryQueryParmas).length) {
      filterCountText.innerHTML = `<strong>${alarmCount}</strong> 건`;
    }

    return item;
  }
  else {
    item.remove && item.remove();
  }
};

const contents = document.querySelector('.contents');
const itemWrapEle = contents.querySelector('.item_wrap');
itemWrapEle.querySelectorAll('.item').forEach(alarmItemFilter);

const parseDateTime = s => new Date(s.replace(/^(\d{4})(\d{2})(\d{2})(\d{2})(\d{2})(\d{2})$/, '$1-$2-$3T$4:$5:$6Z'));
const formatDate = d => d.toLocaleString('ko-KR', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
  .replace(/[\s,]/g, '')
  .replace(/(?<=\d{4}\.\d{2}\.\d{2}\.)/, ' ');


/**
 * 
 * @param {Object} item 
 * @param {string} item.name
 * @param {string} item.deviceSrn
 * @param {string} item.address
 * @param {string} item.type
 * @param {string} item.city
 * @param {string} item.source
 * @param {Array<string>} item.container
 * @param {string} item.date
 * @param {Object} item.data
 * @param {string} item.data.alarm_item
 * @param {number} item.data.alarm_type
 * @param {number} item.data.alarm_level
 * @param {number} item.data.alarm_value
 * @param {number} item.data.alarm_state
 * @param {string} item.data.alarm_occ_time
 * @param {string} item.data.alarm_occ_string
 * @param {string} item.data.alarm_free_string
 * @param {string} item.data.alarm_free_time
 * @param {string} item.data.alarm_duration_time
 * @param {string|false} item.recog
 * @returns 
 */
const createAlarmItemHtml = (item) => {
  const alarm_occ_string = item.data.alarm_occ_string;
  const alarm_occ_time = item.data.alarm_occ_time;
  const alarm_free_string = item.data.alarm_free_string;
  const alarm_free_time = item.data.alarm_free_time;
  const alarm_state = item.data.alarm_state;
  const alarm_level = item.data.alarm_level;
  let tag = 'occurrence_0';
  let tagText = '발생';
  if (alarm_state === 0) {
    tag = 'clear';
    tagText = '해제';
  }
  else if (item.recog) {
    tag = 'recognition';
    tagText = '인식';
  }
  else if (alarm_level !== 0) {
    tag = 'occurrence_1';
    tagText = '발생';
  }
  let alarm_datetime = formatDate(parseDateTime(alarm_occ_time));
  if (alarm_state === 0 && alarm_free_string) {
    alarm_datetime += `<br>${formatDate(parseDateTime(alarm_free_time))}`;
  }
  return `<div class="item" 
    key="${item.name}"
    deviceType="${item.type}" 
    srn="${item.deviceSrn}"
    city="${item.city}"
    alarm_item="${item.data.alarm_item}"
    alarm_item_type="${item.source}"
    alarm_level="${item.data.alarm_level}"
    alarm_state="${item.data.alarm_state}"
  >
    <div class="top_tit">
      <div key="alarm_item" class="left">${alarm_occ_string}</div>
      <div class="right">
        <span key="address">${item.address}</span> 
        <span class="tag">${item.type}</span>
      </div>
    </div>
    <div class="bottom_info">
      <div class="wrap left">
        <div key="alarm_state" class="tag ${tag}">${tagText}</div>
        <div key="alarm_datetime" class="date">${alarm_datetime}</div>
      </div>
      <div class="wrap right">
        <div class="text">경보레벨</div>
        <div key="alarm_level" class="num">${alarm_level}</div>
      </div>
    </div>
  </div>`;
};

const htmlToElement = (html) => {
  const div = document.createElement('div');
  div.innerHTML = html;
  return div.firstChild;
};

const loadMoreItems = async () => {
  if (pageNavigation.loading) return;
  pageNavigation.loading = true;
  openLoading('모든 데이터를 불러오는 중...');
  
  try {
    // 남은 페이지들에 대한 URL 배열 생성
    const remainingPages = Array.from(
      { length: pageNavigation.totalPages - pageNavigation.page },
      (_, i) => pageNavigation.page + i
    );

    // URL 생성 함수
    const createPageUrl = (page) => {
      const url = new URL(`${location.origin}/api/devices/history/alarm`);
      Object.entries(alarmHistoryQueryParmas).forEach(([key, value]) => {
        if (
          key === 'p' || key === 'sm' || key === 'em' ||
          key === 'ait' || key === 'ia' || key === 'am'
        ) return;
        if (key === 'as' && value === 2) return;

        if (value !== undefined && value !== '') {
          url.searchParams.append(key, value);
        }
      });
      url.searchParams.append('p', page);
      url.searchParams.append('sm', pageNavigation.start);
      url.searchParams.append('em', pageNavigation.end);
      return url.toString();
    };

    // 데이터 처리 함수
    const processData = (data) => {
      for (const item of data.data) {
        const html = createAlarmItemHtml(item);
        const element = htmlToElement(html);
        alarmLevelColorApply(element);
        const filterdElement = alarmItemFilter(element);
        if (filterdElement) {
          itemWrapEle.appendChild(filterdElement);
        }
      }
    };

    // 한 번에 처리할 최대 요청 수 (서버 부하 고려)
    const CHUNK_SIZE = 20;
    
    // chunks로 나누어 처리
    for (let i = 0; i < remainingPages.length && !pageNavigation.cancel; i += CHUNK_SIZE) {
      const chunk = remainingPages.slice(i, i + CHUNK_SIZE);
      const promises = chunk.map(async (page) => {
        const response = await authenticatedFetch(createPageUrl(page));
        if (!response.ok) {
          throw new Error(`Failed to fetch page ${page}`);
        }
        return response.json();
      });

      const results = await Promise.all(promises);
      results.forEach(resJson => processData(resJson.data));
      
      // 현재 진행상황 업데이트
      pageNavigation.page = chunk[chunk.length - 1] + 1;
    }
  } catch (error) {
    console.error('Error loading items:', error);
    // 에러 처리 로직 추가
  } finally {
    pageNavigation.loading = false;
    pageNavigation.cancel = false;
    closeLoading();
  }
};

contents.addEventListener('scroll', () => {
  if (contents.scrollHeight - contents.clientHeight <= contents.scrollTop + 5) {
    loadMoreItems();
  }
});

loadingWrapCloseBtn.addEventListener('click', (e) => {
  pageNavigation.cancel = true;
});

loadMoreItems();
