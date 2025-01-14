import "/js/common/firebase.mjs";
import "/js/common/customSelect.mjs";
import { authenticatedFetch } from '/js/common/authenticatedFetch.mjs';
import { loadingWrapCloseBtn, openLoading, closeLoading } from '/js/include/mobile/loading-wrap.mjs';
const alarmHistoryQueryParmas = JSON.parse(document.getElementById('alarm-history-query-params').getAttribute('value'));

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

    return item;
  }
  else {
    item.remove && item.remove();
  }
};

const contents = document.querySelector('.contents');
const itemWrapEle = contents.querySelector('.item_wrap');
itemWrapEle.querySelectorAll('.item').forEach(alarmItemFilter);