import { authenticatedFetch, getCsrfToken } from '/js/common/authenticatedFetch.mjs';
// import { RapidClickDetector } from '/js/common/rapidClickDetector.mjs';
import { openLoading, closeLoading } from '/js/include/mobile/loading-wrap.mjs';
import { openFailPop } from '/js/include/mobile/fail-pop.mjs';
import "/js/common/firebase.mjs";

const MODAL_TEMPLATE = document.getElementById('base-setting-alarm-template-modal').cloneNode(true);

const alarmInfoBtns = document.getElementsByClassName('btn_move');

const getDeviceSrn = () => {
  const pathname = window.location.pathname;
  const pathSegments = pathname.split('/');
  const deviceSrn = pathSegments[4];
  return deviceSrn;
};

const isInt = (n) => n % 1 === 0

/**
 * 
 * @param {Element} modal 
 */
const parseModalData = (modal) => {
  const alarm_item_ele = modal.querySelector(`select[name=alarm_item]`);
  const alarm_enable_ele = modal.querySelector(`select[name=alarm_enable]`);
  const alarm_type_ele = modal.querySelector(`select[name=alarm_type]`);
  const alarm_level_ele = modal.querySelector(`select[name=alarm_level]`);
  const alarm_occ_string_ele = modal.querySelector(`input[key=alarm_occ_string]`);
  const alarm_delay_ele = modal.querySelector(`input[key=alarm_delay]`);
  const alarm_free_string_ele = modal.querySelector(`input[key=alarm_free_string]`);
  const hihi_value_ele = modal.querySelector(`input[key=hihi_value]`);
  const high_value_ele = modal.querySelector(`input[key=high_value]`);
  const low_value_ele = modal.querySelector(`input[key=low_value]`);
  const lolo_value_ele = modal.querySelector(`input[key=lolo_value]`);

  const data = {};
  const err = null;
  data.alarm_item = alarm_item_ele.value;
  data.alarm_enable = alarm_enable_ele.value === 'Y' ? true : false;
  data.alarm_type = alarm_type_ele.value;
  data.alarm_level = alarm_level_ele.value;
  data.alarm_occ_string = alarm_occ_string_ele.value;
  data.alarm_delay = alarm_delay_ele.value;
  data.alarm_free_string = alarm_free_string_ele.value;
  data.hihi_value = hihi_value_ele.value;
  data.high_value = high_value_ele.value;
  data.low_value = low_value_ele.value;
  data.lolo_value = lolo_value_ele.value;

  // TODO : DB에서 필터하는 것 고려
  if (alarm_level_ele.disabled || !data.alarm_item.includes('_')) data.alarm_level = 0;

  if (data.alarm_item === '$none') return { data, err: '경보 항목을 선택해 주세요.' };
  if (!data.alarm_occ_string) return { data, err: '경보 문자열을 입력해 주세요.' };
  if (!data.alarm_free_string) return { data, err: '해제 문자열을 입력해 주세요.' };
  if (data.alarm_delay < 0) return { data, err: '경보 지연(초)은 0보다 크거나 같아야 합니다.' };
  if (data.alarm_type === '$none') return { data, err: '경보 종류를 선택해 주세요.' };
  // if (data.hihi_value < 0) return { data, err: 'HiHi는 0보다 크거나 같아야 합니다.' };
  // if (data.high_value < 0) return { data, err: 'High는 0보다 크거나 같아야 합니다.' };
  // if (data.low_value < 0) return { data, err: 'Low는 0보다 크거나 같아야 합니다.' };
  // if (data.lolo_value < 0) return { data, err: 'LoLo는 0보다 크거나 같아야 합니다.' };
  // if (!isInt(data.hihi_value)) return { data, err: 'HiHi는 정수값이어야 합니다.' };
  // if (!isInt(data.high_value)) return { data, err: 'High는 정수값이어야 합니다.' };
  // if (!isInt(data.low_value)) return { data, err: 'Low는 정수값이어야 합니다.' };
  // if (!isInt(data.lolo_value)) return { data, err: 'LoLo는 정수값이어야 합니다.' };

  return { data, err };
};

const createAlarmSetting = (modal, close) => {
  const { data, err } = parseModalData(modal);
  if (err) {
    openFailPop(err);
    return;
  }
  const deviceSrn = getDeviceSrn();
  const url = `/api/devices/ADS/${deviceSrn}/Alarm/Setting`;
  const method = 'POST';

  openLoading('저장 요청을 보내고 있는 중 입니다.', '닫기');
  authenticatedFetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'X-Csrf-Token': getCsrfToken('csrf_access_token'),
    },
    body: JSON.stringify(data),
  })
    .then(response => {
      closeLoading();
      return response.json();
    })
    .then(data => {
      if (data.data) {
        close({
          closeAction: () => {
            history.replaceState ? (history.replaceState(null, document.title, location.href), history.go(0)) : location.replace(location.href);
          }
        });
      }
      else {
        if (data.code === 'ERR_CTR_DVCS_ALRM_006') openFailPop('알수없는 경보 항목.');
        else if (data.code === 'ERR_CTR_DVCS_ALRM_007') openFailPop('알수없는 경보 종류.');
        else if (data.code === 'ERR_CTR_DVCS_ALRM_008') openFailPop('알수없는 경보 레벨');
        else if (data.code === 'ERR_CTR_DVCS_ALRM_011') openFailPop('선택한 경보 종류는 해당 경보 항목과 연관되지 않습니다.');
        else if (data.code === 'ERR_CTR_DVCS_ALRM_012') openFailPop('선택한 경보 종류는 무조건 경보 레밸이 0이어야 합니다.');
        else if (data.code === 'ERR_SRV_AUTH_018') openFailPop('권한이 없습니다.');
        else if (data.msg && data.msg.body) openFailPop('경보 항목, 경보 종류, 경보 문자열 및 해제문자열은 필수 값이고 HiHi, High, Low, LoLo는 경보항목의 데이터 범위를 넘으면 안됩니다.');
        else
          openFailPop('실패하였습니다');
      }
    })
    .catch(err => {
      openFailPop('실패하였습니다. 잠시 후 다시 시도해주세요.');
    });
};

const updateAlarmSetting = (modal, close) => {
  const { data, err } = parseModalData(modal);
  if (err) {
    openFailPop(err);
    return;
  }
  const deviceSrn = getDeviceSrn();
  const rn = modal.getAttribute('rn');
  const url = `/api/devices/ADS/${deviceSrn}/Alarm/Setting/${rn}`;
  const method = 'PUT';

  openLoading('저장 요청을 보내고 있는 중 입니다.', '닫기');
  authenticatedFetch(url, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'X-Csrf-Token': getCsrfToken('csrf_access_token'),
    },
    body: JSON.stringify(data),
  })
    .then(response => {
      closeLoading();
      return response.json();
    })
    .then(data => {
      if (data.data) {
        close({
          closeAction: () => {
            history.replaceState ? (history.replaceState(null, document.title, location.href), history.go(0)) : location.replace(location.href);
          }
        });
      }
      else {
        if (data.code === 'ERR_CTR_DVCS_ALRM_006') openFailPop('알수없는 경보 항목.');
        else if (data.code === 'ERR_CTR_DVCS_ALRM_007') openFailPop('알수없는 경보 종류.');
        else if (data.code === 'ERR_CTR_DVCS_ALRM_008') openFailPop('알수없는 경보 레벨');
        else if (data.code === 'ERR_CTR_DVCS_ALRM_011') openFailPop('선택한 경보 종류는 해당 경보 항목과 연관되지 않습니다.');
        else if (data.code === 'ERR_CTR_DVCS_ALRM_012') openFailPop('선택한 경보 종류는 무조건 경보 레밸이 0이어야 합니다.');
        else if (data.code === 'ERR_SRV_AUTH_018') openFailPop('권한이 없습니다.');
        else if (data.msg && data.msg.body) openFailPop('경보 항목, 경보 종류, 경보 문자열 및 해제문자열은 필수 값이고 HiHi, High, Low, LoLo는 경보항목의 데이터 범위를 넘으면 안됩니다.');
        else
          openFailPop('실패하였습니다');
      }
    })
    .catch(err => {
      openFailPop('실패하였습니다. 잠시 후 다시 시도해주세요.');
    });
};

const deleteAlarmSetting = (modal, close) => {
  const deviceSrn = getDeviceSrn();
  const rn = modal.getAttribute('rn');
  const url = `/api/devices/ADS/${deviceSrn}/Alarm/Setting/${rn}`;
  const method = 'DELETE';

  openLoading('삭제 요청을 보내고 있는 중 입니다.', '닫기');
  authenticatedFetch(url, {
    method,
    headers: {
      'X-Csrf-Token': getCsrfToken('csrf_access_token'),
    },
  })
    .then(response => {
      closeLoading();
      return response.json();
    })
    .then(data => {
      if (data.data) {
        close({
          closeAction: () => location.reload()
        });
      }
      else {
        if (data.code === 'ERR_SRV_AUTH_018') openFailPop('권한이 없습니다.');
        else openFailPop('실패하였습니다. 잠시 후 다시 시도해주세요.');
      }
    })
    .catch(err => {
      openFailPop('실패하였습니다. 잠시 후 다시 시도해주세요.');
    });
};

/**
 * 
 * @param {"alert_add"|"alert_information"} usage 
 * @param {Object|null} data 
 */
const openModal = (usage, data) => {
  if (document.querySelector('.side_plate.active.alert_information, .side_plate.active.alert_add'))
    return;
  const modal = MODAL_TEMPLATE.cloneNode(true);
  modal.removeAttribute('id');
  modal.classList.add(usage);
  modal.classList.add('active');

  /**
   * @type {HTMLSelectElement}
   */
  const title = modal.querySelector(`div[key="title"]`);
  const alarm_item_ele = modal.querySelector(`select[name=alarm_item]`);
  const alarm_enable_ele = modal.querySelector(`select[name=alarm_enable]`);
  const alarm_type_ele = modal.querySelector(`select[name=alarm_type]`);
  const alarm_level_ele = modal.querySelector(`select[name=alarm_level]`);
  const alarm_occ_string_ele = modal.querySelector(`input[key=alarm_occ_string]`);
  const alarm_delay_ele = modal.querySelector(`input[key=alarm_delay]`);
  const alarm_free_string_ele = modal.querySelector(`input[key=alarm_free_string]`);
  const hihi_value_ele = modal.querySelector(`input[key=hihi_value]`);
  const high_value_ele = modal.querySelector(`input[key=high_value]`);
  const low_value_ele = modal.querySelector(`input[key=low_value]`);
  const lolo_value_ele = modal.querySelector(`input[key=lolo_value]`);

  const alarmTypeFilter = () => {
    let optionDataType = null;
    if (alarm_item_ele.value) {
      const option = alarm_item_ele.querySelector(`[value="${alarm_item_ele.value}"]`);
      optionDataType = option.getAttribute('dtype');
    }

    alarm_type_ele.querySelectorAll('option').forEach(optionEle => {
      if (!optionDataType || optionEle.value === '$none' || optionEle.getAttribute('dtype') === optionDataType)
        optionEle.disabled = false;
      else
        optionEle.disabled = true;
    });
  };

  const alarmLevelFilter = () => {
    let optionType = null;
    if (alarm_item_ele.value) {
      const option = alarm_item_ele.querySelector(`[value="${alarm_item_ele.value}"]`);
      optionType = option.getAttribute('type');
    }

    if (optionType === '2') alarm_level_ele.disabled = true;
    else alarm_level_ele.disabled = false;

    alarm_type_ele.querySelectorAll('option').forEach(optionEle => {
      if (!optionType || optionEle.value === '$none' || optionEle.getAttribute('dtype') === optionType)
        optionEle.disabled = false;
      else
        optionEle.disabled = true;
    });
  };

  const alaryTypeDefaultMsg = () => {
    if (alarm_item_ele.value) {
      const option = alarm_item_ele.querySelector(`[value="${alarm_item_ele.value}"]`);
      alarm_occ_string_ele.value = `${option.textContent} 이상`;
      alarm_free_string_ele.value = `${option.textContent} 해제`;
    }
  };

  const inputValueFilter = () => {
    let optionInfo = {};
    if (alarm_type_ele.value !== '$none') {
      const option = alarm_type_ele.querySelector(`[value="${alarm_type_ele.value}"]`);
      optionInfo.dtype = option.getAttribute('dtype');
      optionInfo.atype = option.value;
    }

    modal.querySelectorAll('input[dtype]').forEach(optionEle => {
      const dtype = optionEle.getAttribute('dtype');
      const atypes = optionEle.getAttribute('atypes');
      if (!dtype || optionEle.value === '$none' || (dtype === optionInfo.dtype) && atypes.includes(optionInfo.atype))
        optionEle.disabled = false;
      else
        optionEle.disabled = true;
    });
  };

  if (usage === 'alert_information') {
    modal.setAttribute('rn', data.rn);
    modal.setAttribute('lt', data.lt);

    alarm_item_ele.value = data.alarm_item;
    alarm_enable_ele.value = data.alarm_enable ? 'Y' : 'N';
    alarm_type_ele.value = data.alarm_type;
    alarm_level_ele.value = data.alarm_level;
    alarm_occ_string_ele.value = data.alarm_occ_string;
    alarm_delay_ele.value = data.alarm_delay;
    alarm_free_string_ele.value = data.alarm_free_string;
    hihi_value_ele.value = data.hihi_value;
    high_value_ele.value = data.high_value;
    low_value_ele.value = data.low_value;
    lolo_value_ele.value = data.lolo_value;

    alarmTypeFilter();
    inputValueFilter();
  }
  else {
    title.textContent = '경보 추가';
    const saveWrap = modal.querySelector('.save_wrap .inner');
    saveWrap.lastChild.remove();
  }

  alarm_item_ele.addEventListener('change', () => {
    alarm_type_ele.value = '$none';
    alarmLevelFilter();
    alarmTypeFilter();
    alaryTypeDefaultMsg();
    inputValueFilter();
  });

  alarm_type_ele.addEventListener('change', () => {
    hihi_value_ele.value = 0;
    high_value_ele.value = 0;
    low_value_ele.value = 0;
    lolo_value_ele.value = 0;
    inputValueFilter();
  });

  const close = (e) => {
    modal.classList.remove('ani');
    setTimeout(() => {
      modal.classList.remove('active');
      window.removeEventListener('popstate', close);
      if (history.state && history.state.modal) history.back();
      modal.remove();

      if (e.closeAction) {
        e.closeAction();
      }
    }, 100);
  };

  const closebtn = modal.querySelector('.close_btn');
  closebtn.addEventListener('click', close);

  const saveBtn = modal.querySelector('.save');
  saveBtn.addEventListener('click', (e) => {
    e.preventDefault();
    if (usage === 'alert_add') {
      createAlarmSetting(modal, close);
    }
    else if (usage === 'alert_information') {
      updateAlarmSetting(modal, close);
    }
  });
  const removeBtn = modal.querySelector('.remove');
  removeBtn && removeBtn.addEventListener('click', (e) => {
    e.preventDefault();
    if (usage === 'alert_information') {
      deleteAlarmSetting(modal, close);
    }
  });


  inputValueFilter();
  document.body.appendChild(modal);
  setTimeout(() => {
    modal.classList.add('ani');
    history.pushState({ modal: true }, '');
    window.addEventListener('popstate', close);
  }, 100); // 100ms 지연
};

for (const btn of alarmInfoBtns) {
  const alarmSetting = btn.closest('.div_tr');
  btn.addEventListener('click', (e) => {
    const data = {
      rn: alarmSetting.getAttribute('rn'),
      lt: alarmSetting.getAttribute('lt'),
      alarm_item: alarmSetting.getAttribute('alarm_item'),
      alarm_enable: alarmSetting.getAttribute('alarm_enable') === "true",
      alarm_level: Number(alarmSetting.getAttribute('alarm_level')),
      alarm_occ_string: alarmSetting.getAttribute('alarm_occ_string'),
      alarm_type: Number(alarmSetting.getAttribute('alarm_type')),
      alarm_delay: Number(alarmSetting.getAttribute('alarm_delay')),
      alarm_free_string: alarmSetting.getAttribute('alarm_free_string'),
      hihi_value: Number(alarmSetting.getAttribute('hihi_value')),
      high_value: Number(alarmSetting.getAttribute('high_value')),
      low_value: Number(alarmSetting.getAttribute('low_value')),
      lolo_value: Number(alarmSetting.getAttribute('lolo_value')),
    };
    openModal('alert_information', data);
  });

  // TODO: 개발자 전용 프로덕션에서는 사용하면 안됨
  // const debugEle = alarmSetting.querySelector('.div_td');
  // const _ = new RapidClickDetector(debugEle);
  // debugEle.addEventListener('rapidclick', (e) => {
  //   const deviceSrn = getDeviceSrn();
  //   const url = `/api/devices/ADS/${deviceSrn}/Alarm/Alert`;
  //   const method = 'POST';
  //   const data = {
  //     alarm_item: alarmSetting.getAttribute('alarm_item'),
  //     alarm_enable: Boolean(alarmSetting.getAttribute('alarm_enable')),
  //     alarm_level: Number(alarmSetting.getAttribute('alarm_level')),
  //     alarm_occ_string: alarmSetting.getAttribute('alarm_occ_string'),
  //     alarm_type: Number(alarmSetting.getAttribute('alarm_type')),
  //     alarm_delay: Number(alarmSetting.getAttribute('alarm_delay')),
  //     alarm_free_string: alarmSetting.getAttribute('alarm_free_string'),
  //     hihi_value: Number(alarmSetting.getAttribute('hihi_value')),
  //     high_value: Number(alarmSetting.getAttribute('high_value')),
  //     low_value: Number(alarmSetting.getAttribute('low_value')),
  //     lolo_value: Number(alarmSetting.getAttribute('lolo_value')),
  //   };
  //   authenticatedFetch(url, {
  //     method,
  //     headers: {
  //       'Content-Type': 'application/json',
  //       'X-Csrf-Token': getCsrfToken('csrf_access_token'),
  //     },
  //     body: JSON.stringify(data),
  //   })
  //     .then(response => {
  //       return response.json();
  //     })
  //     .then(json => {
  //       if (json.data) {
  //         openFailPop('성공');
  //       }
  //       else {
  //         openFailPop('실패');
  //       }
  //     })
  //     .catch(err => {

  //     });
  // });
};


const alarmAddBtn = document.querySelector('.add_btn');
alarmAddBtn.addEventListener('click', () => {
  openModal('alert_add');
});