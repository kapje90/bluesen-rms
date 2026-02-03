import "/js/common/firebase.mjs";
// import "/js/common/customSelect.mjs";
import { authenticatedFetch, getCsrfToken } from '/js/common/authenticatedFetch.mjs';

class UserModal {
  static template = document.getElementById('user-popup-template').cloneNode(true);

  /**
   * 
   * @param {{
   *  modalType: "regist"|"edit",
   *  title: string,
   *  data: {
   *    idx: number,
   *    name: string,
   *    organization: string,
   *    r_idx: number,
   *    email: string,
   *    parent_idx: number,
   *    phone: string,
   *    permissionList: Array<number>, 
   *  } | undefined
   * }} config 
   */
  constructor(config) {
    this.config = config;

    /**
     * @type {Element}
     */
    this.modal = UserModal.template.cloneNode(true);
    this.modal.removeAttribute('id');

    this.dateSelector = null;

    this.titleEle = this.modal.querySelector('.in .title_zone p[key=title]');
    this.closeBtnEle = this.modal.querySelector('.in .title_zone .close button');
    this.saveBtnEle = this.modal.querySelector('.save_btn button[type=submit]');

    this.infoWrapEle = this.modal.querySelector('.info_wrap');
    this.userNameEle = this.infoWrapEle.querySelector('input[key=name]');
    this.userOrganizationEle = this.infoWrapEle.querySelector('input[key=organization]');
    this.userSubAccountStatusEle = this.infoWrapEle.querySelector('li[key="subAccountStatus"]');
    this.userAccountStatusEle = this.infoWrapEle.querySelector('input[key="accountStatus"]');
    this.userHigherAccountStatusEle = this.infoWrapEle.querySelector('li[key="higherAccountsStatus"]');
    this.userHigherAccountsEle = this.infoWrapEle.querySelector('select[name="higherAccounts"]');
    this.userEmailRowEle = this.infoWrapEle.querySelector('li[key="email"]');
    this.userEmailFirstEle = this.infoWrapEle.querySelector('input[key=emailFirst]');
    this.userEmailLastEle = this.infoWrapEle.querySelector('input[key=emailLast]');
    this.userPhoneFirstEle = this.infoWrapEle.querySelector('input[key=phoneFirst]');
    this.userPhoneMiddleEle = this.infoWrapEle.querySelector('input[key=phoneMiddle]');
    this.userPhoneLastEle = this.infoWrapEle.querySelector('input[key=phoneLast]');
    this.userRoleEle = this.infoWrapEle.querySelector('select[name=userRole]');
    this.userPermissionListEle = this.infoWrapEle.querySelector('div[key=permissionList].chk_wrap');

    this.init();
  };


  init() {
    this.titleEle.textContent = this.config.title;

    if (this.config.data) {
      const _emailPartials = this.config.data.email.split('@');
      const emailPartials = [_emailPartials.slice(0, _emailPartials.length - 1).join('@'), _emailPartials[_emailPartials.length - 1]];
      const phonePartials = this.config.data.phone.split('-');

      this.userNameEle.value = this.config.data.name;
      this.userOrganizationEle.value = this.config.data.organization;
      this.userAccountStatusEle.checked = this.config.data.parent_idx ? true : false;
      this.userEmailFirstEle.value = emailPartials[0];
      this.userEmailLastEle.value = emailPartials[1];
      this.userPhoneFirstEle.value = phonePartials[0];
      this.userPhoneMiddleEle.value = phonePartials[1];
      this.userPhoneLastEle.value = phonePartials[2];
      this.userRoleEle.value = this.config.data.r_idx;

      if (this.config.data.parent_idx) {
        this.userHigherAccountsEle.value = this.config.data.parent_idx;
        this.userEmailRowEle.style.display = 'none';
        this.userHigherAccountStatusEle.style.display = 'flex';
      }

      const targetPermissionIdxList = this.config.data.permissionList.map(key => `input[key="${key}"]`).join(', ');
      this.userPermissionListEle.querySelectorAll(targetPermissionIdxList).forEach(value => (value.checked = true));

      const role = this.userRoleEle.value;
      if (role) {
        this.userPermissionListEle.querySelectorAll(`input[key]`).forEach(e => {
          const rolesString = e.getAttribute('roles');
          const roles = rolesString.length ? rolesString.split(',') : [];
          const label = e.closest('label');
          if (label) {
            if (roles.includes(role))
              label.classList.remove('disabled');
            else label.classList.add('disabled');
          }
        });
      }
    }

    this.userRoleEle.addEventListener('change', () => {
      const role = this.userRoleEle.value;
      if (!role) return;

      this.userPermissionListEle.querySelectorAll(`input[key]`).forEach(e => {
        const rolesString = e.getAttribute('roles');
        const roles = rolesString.length ? rolesString.split(',') : [];
        const label = e.closest('label');
        if (label) {
          if (roles.includes(role))
            label.classList.remove('disabled');
          else {
            label.classList.add('disabled');
            const checkbox = label.querySelector('input[type="checkbox"]');
            checkbox ? checkbox.checked = false : undefined;
          }
        }
      });
    });

    this.closeBtnEle.addEventListener('click', () => this.close());

    if (this.config.modalType === 'regist') {
      this.userAccountStatusEle.addEventListener('change', () => {
        if (this.userAccountStatusEle.checked) {
          this.userEmailRowEle.style.display = 'none';
          this.userHigherAccountStatusEle.style.display = 'flex';
        }
        else {
          this.userEmailRowEle.style.display = '';
          this.userHigherAccountStatusEle.style.display = 'none';
        }
      });

      this.saveBtnEle.addEventListener('click', () => this.regist());
      this.saveBtnEle.textContent = '등록';
    }
    else if (this.config.modalType === 'edit') {
      this.userAccountStatusEle.disabled = true;

      this.saveBtnEle.addEventListener('click', () => this.save());
      this.saveBtnEle.textContent = '저장';
    }

    this.modal.style.display = 'block';
    document.body.appendChild(this.modal);
  }

  close() {
    this.modal.remove();
  }

  save() {
    const { err, data } = this.parseData();
    if (err) {
      alert(err); // TODO : UI 수정
      return;
    }

    const url = `/api/users/${this.config.data.idx}`;
    const method = 'PUT';
    const body = {
      name: data.name,
      organization: data.organization,
      phone: data.phone,
      role: data.role,
      permissions: data.permissionList,
    };
    if (data.email) body.email = data.email;
    if (data.parentIdx) body.parentIdx = data.parentIdx;
    authenticatedFetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-Csrf-Token': getCsrfToken('csrf_access_token'),
      },
      body: JSON.stringify(body),
    })
      .then(response => {
        return response.json();
      })
      .then(data => {
        if (data.data) {
          location.reload();
        }
        else {
          if (data.code === 'ERR_CTR_USRS_006') alert('사용자 관리 권한이 있는 관리자는 수정할 수 없습니다. 최고 관리자 권한으로 시도해 주세요.');
          else if (data.code === 'ERR_CTR_USRS_002') alert('사용자 등급을 찾을 수 없습니다. 다시 시도해 주세요.');
          else if (data.code === 'ERR_CTR_USRS_004') alert('최고 관리자 등급은 수정할 수 없습니다.');
          else if (data.code === 'ERR_CTR_USRS_006') alert('수정할 수 없는 사용자 입니다.');
          else if (data.code === 'ERR_CTR_USRS_007') alert('서버에 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터에 문의해 주세요.');
          else if (data.code === 'ERR_CTR_USRS_009') alert('사용자 등급에 맞지 않는 권한 설정 또는 서버와의 오류로 실패했습니다. 다시 시도해 주세요.');
          else if (data.code === 'ERR_CTR_USRS_010') alert('올바르지 않은 상위계정을 선택하였습니다. 다시 시도해 주세요.');
          else if (data.code === 'ERR_CTR_USRS_011') alert('이미 등록된 이메일 입니다. 다른 이메일로 다시 시도해 주세요.');
          else if (data.code === 'ERR_CTR_USRS_012') alert('"사용자 관리" 권한은 하위계정에선 선택할 수 없습니다.');
          else if (data.code === 'ERR_CTR_USRS_001') alert('서버에 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터에 문의해 주세요.');
          else alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
        }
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

    const url = `/api/users/`;
    const method = 'POST';
    const body = {
      name: data.name,
      organization: data.organization,
      phone: data.phone,
      role: data.role,
      permissions: data.permissionList,
    };
    if (data.email) body.email = data.email;
    if (data.parentIdx) body.parentIdx = data.parentIdx;
    authenticatedFetch(url, {
      method,
      headers: {
        'Content-Type': 'application/json',
        'X-Csrf-Token': getCsrfToken('csrf_access_token'),
      },
      body: JSON.stringify(body),
    })
      .then(response => {
        return response.json();
      })
      .then(data => {
        if (data.data) {
          location.reload();
        }
        else {
          if (data.code === 'ERR_CTR_USRS_002') alert('사용자 등급을 찾을 수 없습니다. 다시 시도해 주세요.');
          else if (data.code === 'ERR_CTR_USRS_004') alert('최고관리자는 등록할 수 없습니다.');
          else if (data.code === 'ERR_CTR_USRS_007') alert('서버에 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터에 문의해 주세요.');
          else if (data.code === 'ERR_CTR_USRS_009') alert('사용자 등급에 맞지 않는 권한 설정 또는 서버와의 오류로 실패했습니다. 다시 시도해 주세요.');
          else if (data.code === 'ERR_CTR_USRS_010') alert('올바르지 않은 상위계정을 선택하였습니다. 다시 시도해 주세요.');
          else if (data.code === 'ERR_CTR_USRS_011') alert('이미 등록된 이메일 입니다. 다른 이메일로 다시 시도해 주세요.');
          else if (data.code === 'ERR_CTR_USRS_012') alert('"사용자 관리" 권한은 하위계정에선 선택할 수 없습니다.');
          else if (data.code === 'ERR_CTR_USRS_001') alert('서버에 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터에 문의해 주세요.');
          else alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
        }
      })
      .catch(err => {
        alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
      });
  }

  static delete(idx, noCheck = false) {
    if (!noCheck && !confirm('사용자 삭제시에 사용자의 모든 데이터가 삭제됩니다. 계속 진행하시겠습니까?')) return;

    const url = `/api/users/${idx}`;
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
        else {
          if (data.code === 'ERR_CTR_USRS_006') alert('사용자 관리 권한이 있는 관리자는 삭제할 수 없습니다. 최고 관리자 권한으로 시도해 주세요.');
          else if (data.code === 'ERR_CTR_USRS_001') alert('서버에 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터에 문의해 주세요.');
          else alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
        }
      })
      .catch(err => {
        alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요.');
      });

  }

  parseData() {
    const createErr = (text) => ({ err: text, data: {} });

    const name = this.userNameEle.value.trim();
    const organization = this.userOrganizationEle.value.trim();
    const emailFirst = this.userEmailFirstEle.value.trim();
    const emailLast = this.userEmailLastEle.value.trim();
    const phoneFirst = this.userPhoneFirstEle.value.trim();
    const phoneMiddle = this.userPhoneMiddleEle.value.trim();
    const phoneLast = this.userPhoneLastEle.value.trim();
    const role = Number(this.userRoleEle.value);
    const parentIdx = this.userHigherAccountsEle.value;

    const permissionList = [];
    this.userPermissionListEle.querySelectorAll('input[type=checkbox]:checked').forEach(
      value => permissionList.push(Number(value.getAttribute('key')))
    );

    if (!name) return createErr('사용자 성함을 입력해 주세요.');
    if (!organization) return createErr('조직의 명칭을 입력해 주세요.');
    if (this.config.modalType === 'regist') {
      if (this.userAccountStatusEle.checked) {
        if (!parentIdx) return createErr('상위 계정을 선택해 주세요.');
        if (isNaN(parentIdx)) return createErr('올바른 상위 계정을 선택해 주세요.');
      }
    }
    if (!this.userAccountStatusEle.checked) {
      if (!emailFirst) return createErr('이메일 앞부분을 입력해 주세요');
      if (!/^[a-zA-Z0-9._-]+$/.test(emailFirst))
        return createErr('올바른 형식의 이메일 앞부분을 입력해 주세요');
      if (!emailLast) return createErr('이메일 뒷부분을 입력해 주세요.');
      if (!/^[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(emailLast))
        return createErr('올바른 형식의 이메일 뒷부분을 입력해 주세요');
    }
    if (!phoneFirst) return createErr('휴대폰 앞자리를 입력해 주세요.');
    if (!/^[0-9]{3}$/.test(phoneFirst))
      return createErr('올바른 형식의 휴대폰 앞자리를 입력해 주세요.');
    if (!phoneMiddle) return createErr('휴대폰 중간자리을 입력해 주세요.');
    if (!/^[0-9]{4}$/.test(phoneMiddle))
      return createErr('올바른 형식의 휴대폰 중간자리을 입력해 주세요.');
    if (!phoneLast) return createErr('휴대폰 뒷자리를 입력해 주세요');
    if (!/^[0-9]{4}$/.test(phoneLast))
      return createErr('올바른 형식의 휴대폰 뒷자리를 입력해 주세요.');
    if (!role) return createErr('사용자 등급을 선택해 주세요.');

    return {
      err: null,
      data: {
        name, organization,
        email: this.userAccountStatusEle.checked ? null : `${emailFirst}@${emailLast}`,
        phone: `${phoneFirst}-${phoneMiddle}-${phoneLast}`,
        role,
        permissionList,
        parentIdx: this.userAccountStatusEle.checked ? Number(parentIdx) : null,
      }
    };
  }
}

const userRegistBtn = document.getElementById('user-regist-btn');
userRegistBtn.addEventListener('click', (e) => {
  new UserModal({
    modalType: "regist",
    title: '사용자 등록',
  });
});

const userListItems = document.querySelectorAll('tbody[key=user-list] tr[key=user-list-item]');
const getUserValue = (element, key) => element.querySelector(`td[key=${key}]`).getAttribute('value');
const getUserParentIdx = (element) => element.querySelector('td[parent-idx]')?.getAttribute('parent-idx');
for (const userListItem of userListItems) {
  const userEditBtn = userListItem.querySelector('.edit_btn');
  const userRemoveBtn = userListItem.querySelector('.remove_btn');
  const parent_idx = getUserParentIdx(userListItem);

  const data = {
    idx: Number(getUserValue(userListItem, 'idx')),
    name: getUserValue(userListItem, 'name'),
    organization: getUserValue(userListItem, 'organization'),
    r_idx: Number(getUserValue(userListItem, 'r_idx')),
    email: getUserValue(userListItem, 'email'),
    parent_idx: parent_idx ? Number(parent_idx) : undefined,
    phone: getUserValue(userListItem, 'phone'),
    permissionList: getUserValue(userListItem, 'permissionList').split(', ').map(value => Number(value)),
  };

  userListItem.addEventListener('click', () => {
    const haveToToggle = !userListItem.classList.contains('highlighted');
    userListItems.forEach(item => item.classList.remove('highlighted'));

    if (haveToToggle) userListItem.classList.toggle('highlighted');
  });

  userEditBtn.addEventListener('click', () => {
    new UserModal({
      modalType: 'edit',
      title: '사용자 수정',
      data
    });
  });

  userRemoveBtn.addEventListener('click', () => {
    UserModal.delete(data.idx);
  });
}

const selectUserObject = {};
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
  const idxEle = checkboxParent.querySelector('td[key="idx"]');
  const nameEle = checkboxParent.querySelector('td[key="name"]');
  const idx = idxEle.getAttribute('value');
  const name = nameEle.getAttribute('value');
  checkbox.addEventListener('click', (e) => {
    e.stopPropagation();
    const eachInput = e.currentTarget.querySelector('.each_chk input');
    eachInput.checked = !eachInput.checked;
    if (eachInput.checked)
      selectUserObject[idx] = name;
    else
      delete selectUserObject[idx];

    const allChecked = Array.from(eachCheckboxes)
      .map(cb => cb.querySelector('.each_chk input'))
      .every(cb => cb.checked);

    totalCheckbox.querySelector('.total_chk input').checked = allChecked;
  });
});

const selectDeleteBtn = document.getElementById('select-delete-btn');
selectDeleteBtn.addEventListener('click', async (e) => {
  const selectUserObjectList = Object.entries(selectUserObject);

  if (selectUserObjectList.length === 0) {
    return alert('삭제할 항목을 선택해 주십시오.');
  }

  if (!confirm(`${selectUserObjectList.length}명의 사용자를 삭제하시면 해당 사용자의 모든 데이터가 삭제됩니다. 계속 진행하시겠습니까?`)) return;

  const deletePromises = selectUserObjectList.map(async ([idx, name]) => {
    try {
      await UserModal.delete(idx, true);
      return { success: true, idx, name };
    } catch (error) {
      return { success: false, idx, name };
    }
  });

  const results = await Promise.all(deletePromises);

  const successfulItems = results.filter(result => result.success);
  const failedItems = results.filter(result => !result.success);

  if (failedItems.length > 0) {
    const failedNames = failedItems.map(item => item.name).join(', ');
    alert(`다음 항목의 삭제 처리 중 일시적인 문제가 발생했습니다.  잠시 후 다시 시도해주세요. : ${failedNames}`);
  }

  if (successfulItems.length > 0) {
    window.location.reload();
  }
});

const codeToMsgBody = {
  ERR_CTR_USRS_002: '알 수 없는 사용자 등급',
  ERR_CTR_USRS_004: '등록할 수 없는 사용자 등급',
  ERR_CTR_USRS_011: '이미 등록된 사요앚',
  ERR_CTR_USRS_013: '잘못된 파일',
  ERR_CTR_USRS_014: '필수 필드 부재',
  ERR_CTR_USRS_016: '잘못된 상위계정 선택',
  ERR_CTR_USRS_018: '등록가능한 사용자 정보 부재',
  ERR_CTR_USRS_019: '필수 헤더 부재',
  ERR_CTR_USRS_020: '잘못된 상위계정 선택',
  ERR_CTR_USRS_021: '잘못된 전화번호 서식',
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

    const url = `/api/users/bulk`;
    const response = await authenticatedFetch(url, {
      method: 'POST',
      headers: {
        'X-Csrf-Token': getCsrfToken('csrf_access_token'),
      },
      body: formData
    });

    const data = await response.json();
    if (!response.ok) {
      if (data.code === 'ERR_CTR_USRS_002')
        alert('알 수 없는 사용자 등급이 존재합니다. 파일을 확인해 주세요.');
      else if (data.code === 'ERR_CTR_USRS_004')
        alert('최고 관리자 등급은 등록할 수 없습니다. 파일을 확인해 주세요.');
      else if (data.code === 'ERR_CTR_USRS_011')
        alert('이미 등록된 사용자가 존재합니다. 파일을 확인해 주세요.');
      else if (data.code === 'ERR_CTR_USRS_013')
        alert('XLSX와 CSV 파일을 업로드해 주세요. 이외의 파일은 지원하지 않습니다.');
      else if (data.code === 'ERR_CTR_USRS_014')
        alert('사용자 등록에 필요한 필드 중 일부가 없습니다. 파일을 확인해 주세요.');
      else if (data.code === 'ERR_CTR_USRS_016')
        alert('찾을 수 없는 상위 계정의 이메일이 존재합니다. 파일을 확인해 주세요.');
      else if (data.code === 'ERR_CTR_USRS_018')
        alert('등록이 가능한 형식의 사용자 정보들을 찾을 수 없습니다. 파일을 확인해 주세요.');
      else if (data.code === 'ERR_CTR_USRS_019')
        alert('사용자 등록에 필요한 헤더 중 일부가 없습니다. 파일을 확인해 주세요.');
      else if (data.code === 'ERR_CTR_USRS_020')
        alert('상위 계정으로 선택한 계정에 사용자 관리 권한이 존재하지 않습니다. 파일을 확인하여 다른 사용자 이메일로 수정해 주세요.');
      else if (data.code === 'ERR_CTR_USRS_021')
        alert('유효하지 않은 전화번호 형식이 포함되어 있습니다. 01X-XXXX-XXXX 형식이어야 합니다. 파일을 확인해 주세요.');
      else
        alert('일시적인 문제가 발생했습니다. 잠시 후 다시 시도해주세요. 문제가 계속되면 고객센터에 문의해 주세요.');
      throw new Error(`서버 응답 오류: ${response.status}`);
    }

    const msgSummary = `전체: ${data.data.total}, 성공: ${data.data.success}, 실패: ${data.data.failed}`;
    const msgBody = data.data.details.failed.map(fail => `${fail.name}: ${codeToMsgBody[fail.code] || '일시적인 문제 발생'}`);
    alert(`파일 업로드가 완료되었습니다.\n\n${msgSummary}${msgBody.length ? '\n' + msgBody.join('\n') : ''}`);

    window.location.reload();
  } catch (err) {
    console.error('업로드 오류:', err);
  } finally {
    bulkRegistBtn.disabled = false;
    bulkRegistInput.value = '';
    bulkRegistBtnSpan.textContent = '사용자 일괄등록';
  }
});

const excelDownloadBtn = document.getElementById('excel-download-btn');
const excelDownloadQuery = excelDownloadBtn.getAttribute('query');
excelDownloadBtn.addEventListener('click', (e) => {
  if (!confirm('사용자 리스트를 다운로드하시겠습니까?')) return;
  const url = `api/users?${excelDownloadQuery}&mode=download&format=xlsx`;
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

const currentURL = new URL(location.href);

const redirect = (url) => history.replaceState ?
  (history.replaceState(null, document.title, url), history.go(0)) :
  location.replace(url);

const leftAreaEle = document.querySelector('.left_area');
if (leftAreaEle) {
  const leftRole = leftAreaEle.querySelector('select[name=left-role]');
  leftRole?.addEventListener('change', (e) => {
    currentURL.searchParams.delete('page');

    currentURL.searchParams.set('role', leftRole.value);
    redirect(currentURL.toString());
  });

  leftAreaEle.addEventListener('change', (e) => {
    if (e.target.name === 'left-organization') {
      currentURL.searchParams.delete('page');

      const checkboxes = leftAreaEle.querySelectorAll('input[name="left-organization"]:checked');
      const orgs = Array.from(checkboxes).map(cb => cb.value);

      if (orgs.length > 0) {
        currentURL.searchParams.set('organization', orgs.join(','));
      } else {
        currentURL.searchParams.set('organization', '_NONE_');
      }
      redirect(currentURL.toString());
    }
  });

  const leftName = leftAreaEle.querySelector('input[key=left-name]');
  leftName?.addEventListener('change', (e) => {
    currentURL.searchParams.delete('page');

    currentURL.searchParams.set('name', leftName.value);
    redirect(currentURL.toString());
  });

  const leftAddress = leftAreaEle.querySelector('input[key=left-address]');
  leftAddress?.addEventListener('change', (e) => {
    currentURL.searchParams.delete('page');

    currentURL.searchParams.set('deviceAddress', leftAddress.value);
    redirect(currentURL.toString());
  });

  leftAreaEle.querySelector('button[key=left-refresh]')?.addEventListener('click', (e) => {
    currentURL.searchParams.delete('page');

    currentURL.searchParams.delete('name');
    currentURL.searchParams.delete('role');
    currentURL.searchParams.delete('organization');
    currentURL.searchParams.delete('deviceAddress');

    redirect(currentURL.toString());
  });
}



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