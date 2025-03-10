import "/js/common/firebase.mjs";
import "/js/common/customSelect.mjs";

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
    // if (alarmLevel.previousElementSibling) {
    //   alarmLevel.previousElementSibling.style.border = border;
    // }
  }
};

const contents = document.querySelector('.contents');
const itemWrapEle = contents.querySelector('.item_wrap');
itemWrapEle.querySelectorAll('.item').forEach(alarmLevelColorApply);