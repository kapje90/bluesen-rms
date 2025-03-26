import "/js/common/firebase.mjs";
import "/js/common/customSelect.mjs";
import { openEventDetailPopup } from '/js/include/common/event-detail-pop.mjs';

const alarmLevelToData = {};
document.getElementById('alarm-level-info').querySelectorAll('div').forEach(value => {
  alarmLevelToData[value.getAttribute('level')] = {
    color: value.getAttribute('color'),
  };
});
const alarmLevelColorApply = (element) => {
  const alarmItem = element.querySelector('div[key=alarm_item]');
  alarmItem && alarmItem.addEventListener('click', (e) => {
    const divInfo = element.querySelector('div[info]');
    const info = JSON.parse(divInfo.getAttribute('info'));

    const divDate = element.querySelector('div[date]').getAttribute('date');
    const date = new Date(divDate);

    if (Object.keys(info).length)
      openEventDetailPopup(info, date);
  });

  const alarmLevel = element.querySelector('div[key=alarm_level]');
  const level = Number(alarmLevel.textContent);

  const color = alarmLevelToData[level].color;
  if (color) {
    const border = `1px solid ${color}`;
    alarmLevel.style.backgroundColor = color;
    alarmLevel.style.border = border;
    // if (alarmLevel.previousElementSibling) {
    //   alarmLevel.previousElementSibling.style.border = border;
    // }
  }
};

const contents = document.querySelector('.contents');
const itemWrapEle = contents.querySelector('.item_wrap');
itemWrapEle.querySelectorAll('.item').forEach(alarmLevelColorApply);