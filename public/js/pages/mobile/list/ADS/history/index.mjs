import "/js/common/firebase.mjs";
import { authenticatedFetch } from '/js/common/authenticatedFetch.mjs';
import { openLoading, closeLoading } from '/js/include/mobile/loading-wrap.mjs';

const deviceSrn = location.pathname.split('/')[4];

const pageNavigationEle = document.getElementById('page-navigation');
const pageNavigation = {
  page: Number(pageNavigationEle.getAttribute('page')),
  totalPages: Number(pageNavigationEle.getAttribute('totalPages')),
  start: pageNavigationEle.getAttribute('start'),
  end: pageNavigationEle.getAttribute('end'),
  loading: false
};

const alarmLevelToData = {};
document.getElementById('alarm-level-info').querySelectorAll('div').forEach(value => {
  alarmLevelToData[value.getAttribute('level')] = {
    color: value.getAttribute('color'),
  };
});
/**
 * 
 * @param {Element} element 
 */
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

const contents = document.querySelector('.contents');
const itemWrapEle = contents.querySelector('.item_wrap');
itemWrapEle.querySelectorAll('.item').forEach(item => alarmLevelColorApply(item));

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
  return `<div class="item" key="${item.name}">
    <div class="top_tit">
      <div key="alarm_item" class="left">${alarm_occ_string}</div>
      <div class="right"></div>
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
  if (pageNavigation.page >= pageNavigation.totalPages) return;
  pageNavigation.loading = true;
  openLoading('불러오는 중...', '닫기');

  try {
    const url = `/api/devices/history/alarm?p=${pageNavigation.page + 1}&ds=${deviceSrn}&sm=${pageNavigation.start}&em=${pageNavigation.end}`;
    const response = await authenticatedFetch(url);
    if (response.ok) {
      const resJson = await response.json();
      const data = resJson.data;

      pageNavigation.page = data.page;
      for (const item of data.data) {
        const html = createAlarmItemHtml(item);
        const element = htmlToElement(html);

        alarmLevelColorApply(element);

        itemWrapEle.appendChild(element);
      }
    }
  } finally {
    pageNavigation.loading = false;
    closeLoading();
  }
};

contents.addEventListener('scroll', () => {
  if (contents.scrollHeight - contents.clientHeight <= contents.scrollTop + 5) {
    loadMoreItems();
  }
});