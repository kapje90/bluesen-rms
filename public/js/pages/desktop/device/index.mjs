import "/js/common/firebase.mjs";
import "/js/common/customSelect.mjs";
import { authenticatedFetch, getCsrfToken } from '/js/common/authenticatedFetch.mjs';

const SIDO_PATTERNS = {
  '서울': ['서울특별시', '서울시', '서울'],
  '부산': ['부산광역시', '부산시', '부산'],
  '대구': ['대구광역시', '대구시', '대구'],
  '인천': ['인천광역시', '인천시', '인천'],
  '광주': ['광주광역시', '광주시', '광주'],
  '대전': ['대전광역시', '대전시', '대전'],
  '울산': ['울산광역시', '울산시', '울산'],
  '세종': ['세종특별자치시', '세종시', '세종'],

  '경기': ['경기도', '경기'],
  '강원': ['강원도', '강원'],
  '충북': ['충청북도', '충북'],
  '충남': ['충청남도', '충남'],
  '전북': ['전라북도', '전북'],
  '전남': ['전라남도', '전남'],
  '경북': ['경상북도', '경북'],
  '경남': ['경상남도', '경남'],
  '제주': ['제주특별자치도', '제주도', '제주']
};

function parseSido(address) {
  if (!address || typeof address !== 'string') {
    return null;
  }

  const cleanAddress = address.trim();
  for (const [sido, patterns] of Object.entries(SIDO_PATTERNS)) {
    for (const pattern of patterns) {
      if (cleanAddress.startsWith(pattern)) {
        return {
          sido: sido,
          originalPattern: pattern,
          restAddress: cleanAddress.slice(pattern.length).trim()
        };
      }
    }
  }

  return null;
}

class DeviceModal {
  static template = document.getElementById('device-popup-template').cloneNode(true);

  static UCX_TYPE_SERIES = ['UCX', 'P2', 'P3'];

  /**
   * 
   * @param {{
   *  modalType: "regist"|"edit",
   *  title: string,
   *  data: {
   *    idx: number,
   *    srn: string,
   *    deviceType: string,
   *    address: string,
   *    lat: number,
   *    lng: number,
   *    extra_json: Object<string, any>
   *    installDt: string,
   *    userList: Array<number>, 
   *  } | undefined
   * }} config 
   */
  constructor(config) {
    this.config = config;

    /**
     * @type {Element}
     */
    this.modal = DeviceModal.template.cloneNode(true);
    this.modal.removeAttribute('id');

    this.dateSelector = null;

    this.titleEle = this.modal.querySelector('.in .title_zone p[key=title]');
    this.closeBtnEle = this.modal.querySelector('.in .title_zone .close button');
    this.saveBtnEle = this.modal.querySelector('.save_btn button[type=submit]');

    this.infoWrapEle = this.modal.querySelector('.info_wrap');
    if (!this.infoWrapEle) {
      console.error('[DeviceModal] info_wrap 요소를 찾을 수 없습니다.');
    }
    this.deviceSrnEle = this.infoWrapEle?.querySelector('input[key=srn]');
    this.deviceTypeEle = this.infoWrapEle?.querySelector('select[name=deviceType]');
    this.deviceAddressEle = this.infoWrapEle?.querySelector('input[key=address]');
    this.deviceLatEle = this.infoWrapEle?.querySelector('input[key=lat]');
    this.deviceLngEle = this.infoWrapEle?.querySelector('input[key=lng]');
    this.operationTimeEle = this.infoWrapEle?.querySelector('div[key=operation_time]');
    this.operationStartTimeEle = this.infoWrapEle?.querySelector('input[key=operation_start_time]');
    this.operationEndTimeEle = this.infoWrapEle?.querySelector('input[key=operation_end_time]');
    this.deviceNameEle = this.infoWrapEle?.querySelector('input[key=device_name]');
    this.instrumentTypeEle = this.infoWrapEle?.querySelector('select[name=instrument_type]');
    this.boothTypeEle = this.infoWrapEle?.querySelector('select[name=booth_type]');
    this.parentAeNameEle = this.infoWrapEle?.querySelector('input[key=parent_ae_name]');
    this.deviceSensorNoEle = this.infoWrapEle?.querySelector('input[key=sensor_no]');
    this.deviceProtocolVersionEle = this.infoWrapEle?.querySelector('input[key=protocol_version]');
    this.deviceInstallDtEle = this.infoWrapEle?.querySelector('input[key=installDt]');
    this.deviceUserListEle = this.infoWrapEle?.querySelector('div[key=userList].chk_wrap');

    this.init();
  };


  init() {
    if (!this.titleEle) {
      console.error('[DeviceModal] titleEle 요소를 찾을 수 없습니다.');
      return;
    }
    this.titleEle.textContent = this.config.title;

    if (this.config.data) {
      if (this.deviceSrnEle) this.deviceSrnEle.value = this.config.data.srn;
      if (this.deviceTypeEle) this.deviceTypeEle.value = this.config.data.deviceType;
      if (this.deviceAddressEle) this.deviceAddressEle.value = this.config.data.address;
      if (this.deviceLatEle) this.deviceLatEle.value = this.config.data.lat;
      if (this.deviceLngEle) this.deviceLngEle.value = this.config.data.lng;
      if (this.deviceInstallDtEle) this.deviceInstallDtEle.value = this.config.data.installDt;
      if (Object.keys(this.config.data.extra_json)) {
        if (this.config.data.extra_json["device_name"] && this.deviceNameEle) {
          this.deviceNameEle.value = this.config.data.extra_json["device_name"];
        }
        if (this.config.data.extra_json["operation_start_time"] && this.operationStartTimeEle) {
          this.operationStartTimeEle.value = this.config.data.extra_json["operation_start_time"].replace(/(\d{2})(\d{2})/, '$1:$2');
        }
        if (this.config.data.extra_json["operation_end_time"] && this.operationEndTimeEle) {
          this.operationEndTimeEle.value = this.config.data.extra_json["operation_end_time"].replace(/(\d{2})(\d{2})/, '$1:$2');
        }
        if (this.config.data.extra_json["instrument_type"] && this.instrumentTypeEle) {
          this.instrumentTypeEle.value = this.config.data.extra_json["instrument_type"];
        }
        if (this.config.data.extra_json["booth_type"] && this.boothTypeEle) {
          this.boothTypeEle.value = this.config.data.extra_json["booth_type"];
        }
        if (this.config.data.extra_json["parent_ae_name"] && this.parentAeNameEle) {
          this.parentAeNameEle.value = this.config.data.extra_json["parent_ae_name"];
        }
        if (this.config.data.extra_json["sensor_no"] && this.deviceSensorNoEle) {
          this.deviceSensorNoEle.value = this.config.data.extra_json["sensor_no"];
        }
        if (this.config.data.extra_json["protocol_version"] && this.deviceProtocolVersionEle) {
          this.deviceProtocolVersionEle.value = this.config.data.extra_json["protocol_version"];
        }
      }

      if (this.deviceUserListEle && this.config.data.userList) {
        const targetUserIdxList = this.config.data.userList.map(key => `input[key="${key}"]`).join(', ');
        this.deviceUserListEle.querySelectorAll(targetUserIdxList).forEach(value => (value.checked = true));
      }
    }

    if (this.closeBtnEle) {
      this.closeBtnEle.addEventListener('click', () => this.close());
    }

    if (this.config.modalType === 'regist') {
      if (this.deviceInstallDtEle) {
        this.dateSelector = flatpickr(this.deviceInstallDtEle, {
          dateFormat: "Y. m. d",
          locale: "ko",
          defaultDate: new Date().toLocaleDateString(),
          disableMobile: true,
          onChange: function (selectedDates, dateStr, instance) {
            instance.element.value = dateStr;
          }
        });
      }
      if (this.deviceTypeEle) {
        this.deviceTypeEle.addEventListener('change', () => {
          this.elementChanger();
        });
      }
      if (this.saveBtnEle) {
        this.saveBtnEle.addEventListener('click', () => this.regist());
        this.saveBtnEle.textContent = '등록';
      }
    }
    else if (this.config.modalType === 'edit') {
      if (this.deviceSrnEle) this.deviceSrnEle.disabled = true;
      if (this.deviceTypeEle) this.deviceTypeEle.disabled = true;
      if (this.deviceInstallDtEle) {
        this.dateSelector = flatpickr(this.deviceInstallDtEle, {
          dateFormat: "Y. m. d",
          locale: "ko",
          defaultDate: this.deviceInstallDtEle.value,
          disableMobile: true,
          onChange: function (selectedDates, dateStr, instance) {
            instance.element.value = dateStr;
          }
        });
      }
      if (this.saveBtnEle) {
        this.saveBtnEle.addEventListener('click', () => this.save());
        this.saveBtnEle.textContent = '저장';
      }
    }

    this.elementChanger();

    this.modal.style.display = 'block';
    document.body.appendChild(this.modal);
  }

  elementChanger() {
    if (!this.deviceTypeEle) {
      console.warn('[DeviceModal] deviceTypeEle 요소를 찾을 수 없습니다.');
      return;
    }
    const operationTimeEleParent = this.operationTimeEle?.closest('li');
    const deviceNameEleParent = this.deviceNameEle?.closest('li');
    const instrumentTypeEleParent = this.instrumentTypeEle?.closest('li');
    const boothTypeEleParent = this.boothTypeEle?.closest('li');
    const parentAeNameEleParent = this.parentAeNameEle?.closest('li');
    const deviceSensorNoEleParent = this.deviceSensorNoEle?.closest('li');
    const deviceProtocolVersionEleParent = this.deviceProtocolVersionEle?.closest('li');
    const deviceType = this.deviceTypeEle.value;
    // DISPENSER도 SWF로 처리
    if (deviceType === "SWF" || deviceType === "DISPENSER") {
      if (operationTimeEleParent) operationTimeEleParent.style.display = '';
      if (deviceNameEleParent) deviceNameEleParent.style.display = '';
      if (instrumentTypeEleParent) instrumentTypeEleParent.style.display = '';
      if (boothTypeEleParent) boothTypeEleParent.style.display = '';
      if (parentAeNameEleParent) parentAeNameEleParent.style.display = '';
      if (deviceSensorNoEleParent) deviceSensorNoEleParent.style.display = 'none';
      if (deviceProtocolVersionEleParent) deviceProtocolVersionEleParent.style.display = '';
    }
    else if (DeviceModal.UCX_TYPE_SERIES.includes(deviceType)) {
      if (operationTimeEleParent) operationTimeEleParent.style.display = 'none';
      if (deviceNameEleParent) deviceNameEleParent.style.display = 'none';
      if (instrumentTypeEleParent) instrumentTypeEleParent.style.display = 'none';
      if (boothTypeEleParent) boothTypeEleParent.style.display = 'none';
      if (parentAeNameEleParent) parentAeNameEleParent.style.display = 'none';
      if (deviceSensorNoEleParent) deviceSensorNoEleParent.style.display = '';
      if (deviceProtocolVersionEleParent) deviceProtocolVersionEleParent.style.display = '';
    }
    else {
      if (operationTimeEleParent) operationTimeEleParent.style.display = 'none';
      if (deviceNameEleParent) deviceNameEleParent.style.display = 'none';
      if (instrumentTypeEleParent) instrumentTypeEleParent.style.display = 'none';
      if (boothTypeEleParent) boothTypeEleParent.style.display = 'none';
      if (parentAeNameEleParent) parentAeNameEleParent.style.display = 'none';
      if (deviceSensorNoEleParent) deviceSensorNoEleParent.style.display = 'none';
      if (deviceProtocolVersionEleParent) deviceProtocolVersionEleParent.style.display = 'none';
    }
  }

  close() {
    if (this.dateSelector)
      this.dateSelector.destroy();
    this.modal.remove();
  }

  save() {
    const { err, data } = this.parseData();
    if (err) {
      alert(err); // TODO : UI 수정
      return;
    }

    // DISPENSER를 SWF로 변환 (서버 라우터는 SWF만 처리)
    const deviceType = this.config.data.deviceType === 'DISPENSER' ? 'SWF' : this.config.data.deviceType;
    const url = `/api/devices/${deviceType}/${this.config.data.srn}`;
    const method = 'PUT';
    authenticatedFetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-Csrf-Token': getCsrfToken('csrf_access_token'),
      },
      body: JSON.stringify({
        // serial_number: data.srn,
        model_name: undefined,
        firmware_version: undefined,
        installation_date: data.installDt,
        city: data.city.sido,
        address: data.address,
        latitude: data.lat,
        longitude: data.lng,
        user_list: data.userList,
        ...data.extra_json,
      }),
    })
      .then(response => {
        return response.json();
      })
      .then(data => {
        if (data.data) {
          location.reload();
        }
        else
          alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
      })
      .catch(err => {
        alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
      });
  }

  regist() {
    const { err, data } = this.parseData();
    if (err) {
      alert(err); // TODO : UI 수정
      return;
    }

    const url = `/api/devices/${data.deviceType}`;
    const method = 'POST';

    // 날짜 형식 변환: "2026. 01. 13" -> Date 객체
    let installationDate = data.installDt;
    if (installationDate) {
      // "2026. 01. 13" 형식을 "2026-01-13" 형식으로 변환
      const dateStr = installationDate.replace(/\./g, '-').replace(/\s/g, '');
      const dateObj = new Date(dateStr);
      if (!isNaN(dateObj.getTime())) {
        installationDate = dateObj.toISOString();
      } else {
        // 날짜 파싱 실패 시 현재 날짜 사용
        installationDate = new Date().toISOString();
      }
    } else {
      installationDate = new Date().toISOString();
    }

    // city가 null인 경우 처리
    if (!data.city || !data.city.sido) {
      alert('설치 장소로부터 시/도를 확인할 수 없습니다.');
      return;
    }

    // 요청 본문 구성 (undefined 필드 제거)
    const requestBody = {
      serial_number: data.srn,
      installation_date: installationDate,
      city: data.city.sido,
      address: data.address,
      latitude: parseFloat(data.lat),
      longitude: parseFloat(data.lng),
      user_list: data.userList,
      ...data.extra_json,
    };

    // undefined 필드 제거
    Object.keys(requestBody).forEach(key => {
      if (requestBody[key] === undefined) {
        delete requestBody[key];
      }
    });

    // 요청 데이터 로깅
    console.log('[장치 등록 요청]', {
      url: url,
      method: method,
      requestBody: requestBody
    });

    authenticatedFetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-Csrf-Token': getCsrfToken('csrf_access_token'),
      },
      body: JSON.stringify(requestBody),
    })
      .then(async response => {
        const data = await response.json();
        if (!response.ok) {
          // HTTP 에러 상태 코드
          const errorMsg = data.msg || data.message || `서버 오류가 발생했습니다. (${response.status})`;
          console.error('[장치 등록 실패]', {
            status: response.status,
            statusText: response.statusText,
            url: url,
            requestBody: requestBody,
            responseData: data
          });

          // Joi 검증 에러인 경우 상세 메시지 표시
          if (response.status === 400 && data.msg && typeof data.msg === 'object') {
            const validationErrors = [];
            if (data.msg.body) {
              data.msg.body.forEach(err => {
                validationErrors.push(`${err.path.join('.')}: ${err.message}`);
              });
            }
            if (data.msg.query) {
              data.msg.query.forEach(err => {
                validationErrors.push(`query.${err.path.join('.')}: ${err.message}`);
              });
            }
            if (data.msg.params) {
              data.msg.params.forEach(err => {
                validationErrors.push(`params.${err.path.join('.')}: ${err.message}`);
              });
            }
            if (validationErrors.length > 0) {
              alert(`장치 등록에 실패했습니다.\n\n검증 오류:\n${validationErrors.join('\n')}`);
              return;
            }
          }

          alert(`장치 등록에 실패했습니다.\n\n오류: ${errorMsg}\n코드: ${data.code || 'N/A'}`);
          return;
        }
        if (data.state === 'success' || data.data) {
          location.reload();
        } else {
          const errorMsg = data.msg || data.message || '알 수 없는 오류가 발생했습니다.';
          console.error('[장치 등록 실패]', data);
          alert(`장치 등록에 실패했습니다.\n\n오류: ${errorMsg}\n코드: ${data.code || 'N/A'}`);
        }
      })
      .catch(err => {
        console.error('[장치 등록 예외]', err);
        alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.\n\n네트워크 연결을 확인하거나 브라우저 콘솔을 확인해주세요.');
      });
  }

  static delete(deviceType, srn, noCheck = false) {
    if (!noCheck && !confirm('장치 삭제시에 장치의 모든 데이터가 삭제됩니다. 계속 진행하시겠습니까?')) return;

    const url = `/api/devices/${deviceType}/${srn}`;
    const method = 'DELETE';

    return authenticatedFetch(url, {
      method,
      headers: {
        'X-Csrf-Token': getCsrfToken('csrf_access_token'),
      }
    })
      .then(response => {
        return response.json();
      })
      .then(data => {
        if (data.data) {
          if (!noCheck)
            location.reload();
        }
        else
          alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
      })
      .catch(err => {
        alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
      });
  }

  parseData() {
    const createErr = (text) => ({ err: text, data: {} });

    const srn = this.deviceSrnEle.value;
    const deviceType = this.deviceTypeEle.value;
    const address = this.deviceAddressEle.value;
    const city = parseSido(address);
    const lat = this.deviceLatEle.value;
    const lng = this.deviceLngEle.value;
    const operation_start_time = this.operationStartTimeEle.value;
    const operation_end_time = this.operationEndTimeEle.value;
    const device_name = this.deviceNameEle.value;
    const instrument_type = this.instrumentTypeEle.value;
    const booth_type = this.boothTypeEle.value;
    const parent_ae_name = this.parentAeNameEle.value;
    const sensor_no = this.deviceSensorNoEle.value;
    const protocol_version = this.deviceProtocolVersionEle.value;
    const installDt = this.deviceInstallDtEle.value;
    const userList = [];
    const extra_json = {};
    this.deviceUserListEle.querySelectorAll('input[type=checkbox]:checked').forEach(
      value => userList.push(Number(value.getAttribute('key')))
    );

    if (!srn) return createErr('일련번호를 입력해주세요.');
    if (this.config.modalType == 'regist' && !/^[A-Z]{3}-[0-9]{2}-[0-9]{3}$/.test(srn))
      return createErr('일련번호는 [대문자 알파벳 3자리]-[2자리년도]-[3자리일련번호] 형식으로 이루어 져야 합니다.');
    if (!deviceType) return createErr('장치 타입을 선택해 주세요.');
    if (!address) return createErr('설치장소를 입력해주세요.');
    if (!city) return createErr('설치 장소로 부터 시/도를 확인할 수 없습니다.');
    if (!lat) return createErr('위도를 입력해주세요.');
    if (!lng) return createErr('경도를 입력해주세요.');
    // DISPENSER를 SWF로 변환
    const normalizedDeviceType = deviceType === "DISPENSER" ? "SWF" : deviceType;
    if (normalizedDeviceType === "SWF") {
      if (!device_name) return createErr('장치 별칭을 입력해주세요.');
      if (!protocol_version) return createErr('프로토콜 버전을 입력해주세요.');

      extra_json.device_name = device_name;
      extra_json.instrument_type = instrument_type;
      extra_json.booth_type = booth_type;
      extra_json.parent_ae_name = parent_ae_name;
      extra_json.operation_start_time = operation_start_time.replace(':', '');
      extra_json.operation_end_time = operation_end_time.replace(':', '');
      extra_json.protocol_version = protocol_version;
    }
    if (DeviceModal.UCX_TYPE_SERIES.includes(normalizedDeviceType)) {
      if (sensor_no < 1) return createErr('센서개수를 입력해주세요.');
      if (!protocol_version) return createErr('프로토콜 버전을 입력해주세요.');

      extra_json.sensor_no = sensor_no;
      extra_json.protocol_version = protocol_version;
    }
    if (!installDt) return createErr('등록일자를 선택해주세요.');

    return {
      err: null,
      data: {
        srn, deviceType: normalizedDeviceType, address, city, lat, lng, installDt, userList, extra_json
      }
    };
  }
}

const deviceRegistBtn = document.getElementById('device-regist-btn');
deviceRegistBtn.addEventListener('click', (e) => {
  new DeviceModal({
    modalType: "regist",
    title: '장치 등록',
  });
});

const deviceListItems = document.querySelectorAll('tbody[key=device-list] tr[key=device-list-item]');
const getDeviceValue = (element, key) => element.querySelector(`td[key=${key}]`).getAttribute('value');
for (const deviceListItem of deviceListItems) {
  const deviceEditBtn = deviceListItem.querySelector('.edit_btn');
  const deviceRemoveBtn = deviceListItem.querySelector('.remove_btn');

  const extra_json = getDeviceValue(deviceListItem, 'extra_json');
  const deviceName = getDeviceValue(deviceListItem, 'device_name');
  const data = {
    idx: Number(getDeviceValue(deviceListItem, 'idx')),
    srn: getDeviceValue(deviceListItem, 'srn'),
    deviceType: getDeviceValue(deviceListItem, 'deviceType'),
    device_name: deviceName,
    address: getDeviceValue(deviceListItem, 'address'),
    lat: Number(getDeviceValue(deviceListItem, 'lat')),
    lng: Number(getDeviceValue(deviceListItem, 'lng')),
    extra_json: extra_json ? JSON.parse(extra_json) : {},
    installDt: getDeviceValue(deviceListItem, 'install_dt'),
    userList: getDeviceValue(deviceListItem, 'userList').split(', ').map(value => Number(value)),
  };

  deviceEditBtn.addEventListener('click', () => {
    new DeviceModal({
      modalType: 'edit',
      title: '장치 수정',
      data
    });
  });

  deviceRemoveBtn.addEventListener('click', () => {
    DeviceModal.delete(data.deviceType, data.srn);
  });

  deviceListItem.addEventListener('click', () => {
    const haveToToggle = !deviceListItem.classList.contains('highlighted');
    deviceListItems.forEach(item => item.classList.remove('highlighted'));

    if (haveToToggle) deviceListItem.classList.toggle('highlighted');
  });
}

const selectDeviceObject = {};
const totalCheckbox = document.querySelector('th:has(.total_chk input)');
const eachCheckboxes = document.querySelectorAll('td:has(.each_chk input)');
totalCheckbox.addEventListener('click', (e) => {
  e.preventDefault();
  const totalInput = e.currentTarget.querySelector('.total_chk input');
  totalInput.checked = !totalInput.checked;

  eachCheckboxes.forEach(checkbox => {
    const eachInput = checkbox.querySelector('.each_chk input');
    eachInput.checked = totalInput.checked;
  });
});
eachCheckboxes.forEach(checkbox => {
  const checkboxParent = checkbox.parentElement;
  const srnEle = checkboxParent.querySelector('td[key="srn"]');
  const deviceTypeEle = checkboxParent.querySelector('td[key="deviceType"]');
  const srn = srnEle.getAttribute('value');
  const deviceType = deviceTypeEle.getAttribute('value');
  checkbox.addEventListener('click', (e) => {
    e.stopPropagation();
    const eachInput = e.currentTarget.querySelector('.each_chk input');
    eachInput.checked = !eachInput.checked;
    if (eachInput.checked)
      selectDeviceObject[srn] = deviceType;
    else
      delete selectDeviceObject[srn];


    const allChecked = Array.from(eachCheckboxes)
      .map(cb => cb.querySelector('.each_chk input'))
      .every(cb => cb.checked);

    totalCheckbox.querySelector('.total_chk input').checked = allChecked;
  });
});

const selectDeleteBtn = document.getElementById('select-delete-btn');
selectDeleteBtn.addEventListener('click', async (e) => {
  const selectDeviceObjectList = Object.entries(selectDeviceObject);

  if (selectDeviceObjectList.length === 0) {
    return alert('삭제할 항목을 선택해 주십시오.');
  }

  if (!confirm(`${selectDeviceObjectList.length}개의 장치를 삭제하시면 해당 장치의 모든 데이터가 삭제됩니다. 계속 진행하시겠습니까?`)) return;

  const deletePromises = selectDeviceObjectList.map(async ([srn, deviceType]) => {
    try {
      await DeviceModal.delete(deviceType, srn, true);
      return { success: true, srn };
    } catch (error) {
      return { success: false, srn };
    }
  });

  const results = await Promise.all(deletePromises);

  const successfulItems = results.filter(result => result.success);
  const failedItems = results.filter(result => !result.success);

  if (failedItems.length > 0) {
    const failedSrns = failedItems.map(item => item.srn).join(', ');
    alert(`다음 항목의 삭제 처리 중 일시적인 문제가 발생했습니다.  잠시 후 다시 시도해주세요. : ${failedSrns}`);
  }

  if (successfulItems.length > 0) {
    window.location.reload();
  }
});

const codeToMsgBody = {
  ERR_CTR_DVCS_IDX_005: '알수없는 장치타입',
  ERR_CTR_DVCS_IDX_006: '일시적인 문제 발생',
  ERR_CTR_DVCS_IDX_007: '알수없는 도시 정보',
  ERR_CTR_DVCS_IDX_008: '알수없는 범위의 위도 또는 경보 값',
  ERR_CTR_DVCS_IDX_012: '알수없는 형식의 장치 일련번호 형식',
  ERR_CTR_DVCS_IDX_013: '이미 등록된 장치',
  ERR_CTR_DVCS_IDX_013: '잘못된 센서개수',
};
const bulkRegistBtn = document.getElementById('bulk-regist-btn');
const bulkRegistBtnSpan = bulkRegistBtn.querySelector('span');
const bulkRegistInput = document.getElementById('bulk-regist-input');
bulkRegistBtn.addEventListener('click', async (e) => {
  bulkRegistInput.setAttribute('accept', '.xlsx,.csv');
  bulkRegistInput.setAttribute('type', 'file');

  bulkRegistInput.click();
});
bulkRegistInput.addEventListener('change', async (e) => {
  if (!bulkRegistInput.files || bulkRegistInput.files.length === 0) {
    return;
  }

  const file = bulkRegistInput.files[0];
  const formData = new FormData();
  formData.append('file', file);

  const fileExt = file.name.split('.').pop().toLowerCase();
  if (fileExt !== 'xlsx' && fileExt !== 'csv') {
    alert('xlsx 또는 csv 파일만 업로드 가능합니다.');
    bulkRegistInput.value = '';
    return;
  }

  try {
    bulkRegistBtn.disabled = true;
    bulkRegistBtnSpan.textContent = '업로드 중...';

    const url = `/api/devices/bulk`;
    const response = await authenticatedFetch(url, {
      method: 'POST',
      headers: {
        'X-Csrf-Token': getCsrfToken('csrf_access_token'),
      },
      body: formData
    });

    const data = await response.json();
    if (!response.ok) {
      if (data.code === 'ERR_CTR_DVCS_IDX_002')
        alert('XLSX와 CSV 파일을 업로드해 주세요. 이외의 파일은 지원하지 않습니다.');
      else if (data.code === 'ERR_CTR_DVCS_IDX_004')
        alert('장치 등록에 필요한 필드 중 일부가 없습니다. 파일을 확인해 주세요.');
      else if (data.code === 'ERR_CTR_DVCS_IDX_005')
        alert('찾을 수 없는 장치 타입이 포함되어 있습니다. 파일을 확인해 주세요.');
      else if (data.code === 'ERR_CTR_DVCS_IDX_007')
        alert('도시 정보를 파악할 수 없는 설치 위치 정보가 포함되어 있습니다. 파일을 확인해 주세요.');
      else if (data.code === 'ERR_CTR_DVCS_IDX_008')
        alert('위도 또는 경도의 값을 확인할 수 없습니다. 위도는 -90 ~ 90, 경도는 -180 ~ 180 사이의 값이어야 합니다. 파일을 확인해 주세요.');
      else if (data.code === 'ERR_CTR_DVCS_IDX_010')
        alert('등록이 가능한 형식의 장치 정보들을 찾을 수 없습니다. 파일을 확인해 주세요.');
      else if (data.code === 'ERR_CTR_DVCS_IDX_011')
        alert('장치 등록에 필요한 헤더 중 일부가 없습니다. 파일을 확인해 주세요.');
      else if (data.code === 'ERR_CTR_DVCS_IDX_012')
        alert('일련번호는 [대문자 알파벳 3자리]-[2자리년도]-[3자리일련번호] 형식으로 이루어 져야 합니다. 파일을 확인해 주세요.');
      else if (data.code === 'ERR_CTR_DVCS_IDX_013')
        alert('이미 등록된 장치가 존재합니다. 파일을 확인해 주세요.');
      else if (data.code === 'ERR_CTR_DVCS_IDX_014')
        alert('잘못된 센서개수가 포함되어 있습니다. 파일을 확인해 주세요.');
      else
        alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요. 문제가 계속되면 고객센터에 문의해 주세요.');
      throw new Error(`서버 응답 오류: ${response.status}`);
    }


    const msgSummary = `전체: ${data.data.total}, 성공: ${data.data.success}, 실패: ${data.data.failed}`;
    const msgBody = data.data.details.failed.map(fail => `${fail.serial_number}: ${codeToMsgBody[fail.code] || '일시적인 문제 발생'}`);
    alert(`파일 업로드가 완료되었습니다.\n\n${msgSummary}${msgBody.length ? '\n' + msgBody.join('\n') : ''}`);

    window.location.reload();
  } catch (err) {
    console.error('업로드 오류:', err);
  } finally {
    bulkRegistBtn.disabled = false;
    bulkRegistInput.value = '';
    bulkRegistBtnSpan.textContent = '장비 일괄등록';
  }
});

const excelDownloadBtn = document.getElementById('excel-download-btn');
const excelDownloadQuery = excelDownloadBtn.getAttribute('query');
excelDownloadBtn.addEventListener('click', (e) => {
  if (!confirm('장치 리스트를 다운로드하시겠습니까?')) return;
  const url = `api/devices?${excelDownloadQuery}&mode=download&format=xlsx`;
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

// URL 업데이트 헬퍼 함수
const updateURL = (updates) => {
  const url = new URL(location.href);
  url.searchParams.delete('page'); // 페이지는 항상 1로 리셋

  // 업데이트 적용
  Object.keys(updates).forEach(key => {
    const value = updates[key];
    if (value && value.trim && value.trim()) {
      url.searchParams.set(key, value.trim());
    } else if (value && !value.trim) {
      url.searchParams.set(key, value);
    } else {
      url.searchParams.delete(key);
    }
  });

  return url;
};

const redirect = (url) => history.replaceState ?
  (history.replaceState(null, document.title, url), history.go(0)) :
  location.replace(url);

// 필터 이벤트 핸들러 설정 함수 (이벤트 위임 사용)
const setupFilterHandlers = () => {
  const leftAreaEle = document.querySelector('.left_area');
  if (!leftAreaEle) {
    console.warn('[필터] left_area 요소를 찾을 수 없습니다.');
    return;
  }

  // 이벤트 위임으로 모든 select와 input 처리
  leftAreaEle.addEventListener('change', (e) => {
    const target = e.target;

    // 장치 타입 필터 (체크박스) - 다중 선택
    if (target.name === 'left-deviceType') {
      const url = new URL(location.href);
      url.searchParams.delete('page');

      const checkboxes = leftAreaEle.querySelectorAll('input[name="left-deviceType"]:checked');
      const types = Array.from(checkboxes).map(cb => cb.value);

      if (types.length > 0) {
        url.searchParams.set('deviceType', types.join(','));
      } else {
        url.searchParams.set('deviceType', '_NONE_');
      }

      console.log('[필터] 장치타입 변경:', { value: types, url: url.toString() });
      redirect(url.toString());
      return;
    }

    // 선택박스 필터의 경우: 먼저 모든 필터를 초기화한 후 선택한 필터만 적용
    if (target.tagName === 'SELECT') {
      // 모든 필터 파라미터 초기화
      const url = new URL(location.href);
      url.searchParams.delete('page');
      url.searchParams.delete('deviceSrn');
      url.searchParams.delete('deviceType');
      url.searchParams.delete('targetUser');
      url.searchParams.delete('address');

      // 선택한 필터만 적용
      if (target.name === 'left-srn') {
        const srnValue = target.value ? target.value.trim() : '';
        if (srnValue) {
          url.searchParams.set('deviceSrn', srnValue);
        }
        console.log('[필터] 장치 S/N 변경:', { value: srnValue, url: url.toString() });
      } else if (target.name === 'left-deviceType') {
        const typeValue = target.value ? target.value.trim() : '';
        if (typeValue) {
          url.searchParams.set('deviceType', typeValue);
        }
        console.log('[필터] 장치타입 변경:', { value: typeValue, url: url.toString() });
      } else if (target.name === 'left-user') {
        const userValue = target.value ? target.value.trim() : '';
        if (userValue) {
          url.searchParams.set('targetUser', userValue);
        }
        console.log('[필터] 담당자 변경:', { value: userValue, url: url.toString() });
      }

      redirect(url.toString());
      return;
    }

    // 설치 지역 필터 (입력 필드) - 다른 필터와 함께 사용 가능
    if (target.getAttribute('key') === 'left-address') {
      const addressValue = target.value ? target.value.trim() : '';
      const url = updateURL({ address: addressValue });
      console.log('[필터] 설치 지역 변경:', { value: addressValue, url: url.toString() });
      redirect(url.toString());
      return;
    }
  });

  // 설치 지역 입력 필드 - Enter 키 처리
  const leftAddress = leftAreaEle.querySelector('input[key=left-address]');
  if (leftAddress) {
    leftAddress.addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        e.target.dispatchEvent(new Event('change', { bubbles: true }));
      }
    });
  }

  // 커스텀 셀렉트가 있는 경우를 위한 처리
  // 커스텀 셀렉트는 내부의 실제 select 요소에 change 이벤트를 발생시키므로
  // 위의 이벤트 위임으로 처리 가능
};

// DOM 로드 완료 후 실행
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupFilterHandlers);
} else {
  // 이미 로드된 경우 즉시 실행
  setupFilterHandlers();
}

// 초기화 버튼 이벤트 핸들러
const setupRefreshButton = () => {
  const leftAreaEle = document.querySelector('.left_area');
  if (!leftAreaEle) return;

  const refreshBtn = leftAreaEle.querySelector('button[key=left-refresh]');
  if (refreshBtn) {
    refreshBtn.addEventListener('click', (e) => {
      const url = updateURL({});
      url.searchParams.delete('deviceSrn');
      url.searchParams.delete('deviceType');
      url.searchParams.delete('targetUser');
      url.searchParams.delete('address');

      console.log('[필터] 초기화:', { url: url.toString() });
      redirect(url.toString());
    });
  }
};

// 초기화 버튼도 DOM 로드 후 설정
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', setupRefreshButton);
} else {
  setupRefreshButton();
}



const pagenationSt = document.querySelector('.pagination_st');
const pageLeftBtn = pagenationSt.querySelector('.arrow.left_move');
const pageInput = pagenationSt.querySelector('.pageInput');
const pageRightBtn = pagenationSt.querySelector('.arrow.right_move');
pageLeftBtn.addEventListener('click', () => {
  const url = new URL(location.href);
  const page = Number(url.searchParams.get('page') || 1);
  if (page > 1) {
    url.searchParams.set('page', page - 1);
    redirect(url.toString());
  }
});
pageInput.addEventListener('change', () => {
  const url = new URL(location.href);
  const max = Number(pageInput.getAttribute('max') || 1);
  if (pageInput.value >= 1 && pageInput.value <= max) {
    url.searchParams.set('page', pageInput.value);
    redirect(url.toString());
  }
});
pageRightBtn.addEventListener('click', () => {
  const url = new URL(location.href);
  const page = Number(url.searchParams.get('page') || 1);
  const max = Number(pageInput.getAttribute('max') || 0);
  if (page < max) {
    url.searchParams.set('page', page + 1);
    redirect(url.toString());
  }
});