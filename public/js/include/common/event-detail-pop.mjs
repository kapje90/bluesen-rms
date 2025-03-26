const EVEMT_DETAIL_TEMPLATE = document.getElementById('event-detail-template').cloneNode(true);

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

const translateKey = (key) => {
  return keyMappings[key] || key;
};

const getListContent = (value) => {
  const listContent = document.createElement('ul');
  listContent.className = 'list_con';

  if (typeof value === 'object' && value !== null) {
    let isPass = false;

    if (!!value.oldValue || !!value.removed) {
      isPass = true;

      const targetText = !!value.oldValue ? '수정 전:' : '제거항목:';
      const targetValue = !!value.oldValue ? value.oldValue : value.removed;

      const beforeItem = document.createElement('li');
      const beforeSpan = document.createElement('span');
      beforeSpan.className = 'con_tit tit_before';
      beforeSpan.textContent = targetText;
      beforeItem.appendChild(beforeSpan);

      if (typeof targetValue === 'object' && targetValue !== null) {
        const conList = createNestedList(targetValue);
        beforeItem.appendChild(conList);
      } else {
        beforeItem.appendChild(document.createTextNode(parseISODate(targetValue)));
      }

      listContent.appendChild(beforeItem);
    }
    if (!!value.newValue || !!value.added) {
      isPass = true;

      const targetText = !!value.newValue ? '수정 후:' : '신규항목:';
      const targetValue = !!value.newValue ? value.newValue : value.added;

      const afterItem = document.createElement('li');
      const afterSpan = document.createElement('span');
      afterSpan.className = 'con_tit tit_after';
      afterSpan.textContent = targetText;
      afterItem.appendChild(afterSpan);

      if (typeof targetValue === 'object' && targetValue !== null) {
        const conList = createNestedList(targetValue);
        afterItem.appendChild(conList);
      } else {
        afterItem.appendChild(document.createTextNode(parseISODate(targetValue)));
      }

      listContent.appendChild(afterItem);
    }

    if (!isPass) {
      const li = document.createElement('li');
      li.appendChild(createNestedList(value));

      listContent.appendChild(li);
    }
  }
  else {
    const item = document.createElement('li');
    const span = document.createElement('span');
    span.className = 'd_tit';
    item.appendChild(span);
    item.appendChild(document.createTextNode(parseISODate(value)));
    listContent.appendChild(item);
  }

  return listContent;
};

const displayFormattedJSON = (data, container) => {
  const ulContainer = document.createElement('ul');
  ulContainer.className = 'event_list';

  for (const [key, value] of Object.entries(data)) {
    const listBox = document.createElement('li');
    listBox.className = 'list_box';

    const divTitle = document.createElement('div');
    divTitle.className = 'list_tit';
    divTitle.textContent = translateKey(key);

    listBox.appendChild(divTitle);
    listBox.appendChild(getListContent(value));

    ulContainer.appendChild(listBox);
  }

  container.appendChild(ulContainer);
};

const createNestedList = (obj) => {
  const ul = document.createElement('ul');
  ul.className = 'con_list';

  if (Array.isArray(obj)) {
    obj.forEach(item => {
      const li = document.createElement('li');

      if (typeof item === 'object' && item !== null) {
        li.appendChild(createNestedList(item));
      } else {
        li.textContent = parseISODate(item);
      }

      ul.appendChild(li);
    });
  }
  else if (typeof obj === 'object' && obj !== null) {
    for (const [itemKey, itemValue] of Object.entries(obj)) {
      const li = document.createElement('li');

      if (typeof itemValue === 'object' && itemValue !== null) {
        const titleSpan = document.createElement('span');
        titleSpan.className = 'con_tit';
        titleSpan.textContent = keyMappings[itemKey] || itemKey;
        li.appendChild(titleSpan);
        li.appendChild(createNestedList(itemValue));
      }
      else {
        const titleSpan = document.createElement('span');
        titleSpan.className = 'd_tit';

        if (itemKey === 'oldValue' || itemKey === 'removed') {
          titleSpan.classList.add('con_tit');
          titleSpan.classList.add('tit_before');
        }
        else if (itemKey === 'newValue' || itemKey === 'added') {
          titleSpan.classList.add('con_tit');
          titleSpan.classList.add('tit_after');
        }

        titleSpan.textContent = `${keyMappings[itemKey] || itemKey}:`;

        li.appendChild(titleSpan);
        li.appendChild(document.createTextNode(parseISODate(itemValue)));
      }

      ul.appendChild(li);
    }
  }

  return ul;
};

let isPopupOpen = false
export const openEventDetailPopup = (info, date, isMobile = true) => {
  if(isPopupOpen) return;
  isPopupOpen = true;

  const popup = EVEMT_DETAIL_TEMPLATE.cloneNode(true);
  popup.removeAttribute('id');

  const close = (e) => {
    if (isMobile) {
      e.preventDefault();
      popup.classList.remove('ani');
      setTimeout(() => {
        popup.remove();
        isPopupOpen = false;
        window.removeEventListener('popstate', close);
      if (history.state && history.state.eventDetail) history.back();
      }, 100);
      
    }
    else {
      popup.remove();
      isPopupOpen = false;
    }
  };

  if (isMobile) {
    const mobileImg = popup.querySelector('img[key="mobile-img"]');
    mobileImg.style.display = '';
  }
  else {
    const desktopImg = popup.querySelector('img[key="desktop-img"]');
    desktopImg.style.display = '';
  }

  popup.querySelector('td[key="date"]').textContent = dateObjToString(date);
  popup.querySelector('td[key="address"]').textContent = info.target_device_address;
  popup.querySelector('td[key="name"]').textContent = info.user_name;
  popup.querySelector('td[key="event"]').textContent = info.type_description;
  displayFormattedJSON(info.action, popup.querySelector('td[key="description"]'));

  popup.querySelector('.right .close button').addEventListener('click', close);

  if (isMobile) {
    popup.classList.add('active');
    setTimeout(() => {
      popup.classList.add('ani');
      history.pushState({ eventDetail: true }, '');
      window.addEventListener('popstate', close);
    }, 100);
  }
  else
    popup.style.display = 'flex';

  document.body.appendChild(popup);
};

document.addEventListener('DOMContentLoaded', () => {
  if (history.state && history.state.eventDetail) {
    history.back();
  }
});