import "/js/common/firebase.mjs";
import "/js/common/customSelect.mjs";

// 상수 정의
const CONSTANTS = {
  CLASSES: {
    HAS_VALUE: 'has_value',
    ACTIVE: 'active'
  },
  SELECTOR: {
    TABS: '.tab-btn',
    TAB_CONTENTS: '.tab-content',
    CLEAR_BUTTONS: '.btn',
    INPUTS: '.input_wrap input',
    VERIFICATION_STEPS: '.verification-step'
  },
  API: {
    SEND_VERIFICATION: '/api/auth/account/send-verification',
    FIND_ID: '/api/auth/account/find-id',
    RESET_PASSWORD: '/api/auth/account/reset-password'
  },
  VERIFICATION_TIMEOUT: 300, // 5분(300초)
  VERIFICATION_TYPES: {
    FIND_ID: 'findId',
    RESET_PASSWORD: 'resetPassword'
  },
  SUCCESS_CODES: {
    SEND_VERIFICATION: "CTR_AUTH_ACCT_001",
    FIND_ID: "CTR_AUTH_ACCT_002",
    RESET_PASSWORD: "CTR_AUTH_ACCT_003"
  }
};

// 에러 코드에 따른 사용자 친화적인 메시지 정의
const ERROR_MESSAGES = {
  // 계정 관련 에러
  'ERR_CTR_AUTH_ACCT_001': '계정 처리 중 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터에 문의해 주세요.',
  'ERR_CTR_AUTH_ACCT_002': '인증 코드 요청 유형이 올바르지 않습니다.',
  'ERR_CTR_AUTH_ACCT_003': '해당 정보로 등록된 사용자를 찾을 수 없습니다.',
  'ERR_CTR_AUTH_ACCT_004': '인증 코드 생성 중 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터에 문의해 주세요.',
  'ERR_CTR_AUTH_ACCT_005': '인증 코드가 일치하지 않습니다.',
  'ERR_CTR_AUTH_ACCT_006': '인증 요청이 만료되었습니다. 다시 시도해주세요.',
  'ERR_CTR_AUTH_ACCT_007': '알 수 없는 계정 정보입니다.',
  'ERR_CTR_AUTH_ACCT_008': '아이디 찾기 처리 중 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터에 문의해 주세요.',
  'ERR_CTR_AUTH_ACCT_009': '비밀번호 초기화 처리 중 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터에 문의해 주세요.',
  'ERR_CTR_AUTH_ACCT_010': '최고관리자는 관련 작업을 수행시킬 수 없습니다.',
  'ERR_CTR_AUTH_ACCT_011': '해당 계정은 하위계정으로 아이디 찾기/비밀번호 초기화 작업을 수행할 수 없습니다. 소속 기관의 관리 담당자(상위계정)에게 문의하시기 바랍니다.',
  'ERR_MDD_VLD_001': '일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터에 문의해 주세요.',

  // 기본 메시지
  'default': '일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터에 문의해 주세요.'
};

// 타이머 관련 변수
let findIdTimerId = null;
let resetPwTimerId = null;
let findIdRemainingTime = CONSTANTS.VERIFICATION_TIMEOUT;
let resetPwRemainingTime = CONSTANTS.VERIFICATION_TIMEOUT;

// 이전 단계에서 받은 데이터 저장
const formData = {
  findId: {
    name: '',
    email: '',
    requestId: '' // 서버에서 받은 요청 ID
  },
  resetPw: {
    userId: '',
    name: '',
    email: '',
    requestId: '' // 서버에서 받은 요청 ID
  }
};

// API 응답 처리 헬퍼 함수
function handleApiResponse(response, result) {
  if (response.ok && result.state === 'success') {
    return { success: true, data: result.data };
  } else if (result.state === 'error') {
    const errorMessage = handleApiError(result);
    return { success: false, message: errorMessage };
  }
  return { success: false, message: ERROR_MESSAGES['default'] };
}

// 에러 응답 처리 함수
function handleApiError(error) {
  if (error && error.code && ERROR_MESSAGES[error.code]) {
    return ERROR_MESSAGES[error.code];
  } else if (error && error.msg) {
    return error.msg;
  }
  return ERROR_MESSAGES['default'];
}

// 탭 전환 기능 구현
const tabButtons = document.querySelectorAll(CONSTANTS.SELECTOR.TABS);
const tabContents = document.querySelectorAll(CONSTANTS.SELECTOR.TAB_CONTENTS);

tabButtons.forEach(button => {
  button.addEventListener('click', () => {
    const tabId = button.getAttribute('data-tab');

    // 타이머 정리
    clearInterval(findIdTimerId);
    clearInterval(resetPwTimerId);

    // 탭 버튼 활성화 상태 변경
    tabButtons.forEach(btn => btn.classList.remove(CONSTANTS.CLASSES.ACTIVE));
    button.classList.add(CONSTANTS.CLASSES.ACTIVE);

    // 탭 컨텐츠 활성화 상태 변경
    tabContents.forEach(content => content.classList.remove(CONSTANTS.CLASSES.ACTIVE));
    document.getElementById(`${tabId}-content`).classList.add(CONSTANTS.CLASSES.ACTIVE);

    // 각 탭의 첫 번째 단계만 표시
    resetSteps(tabId);
  });
});

// 버튼 이벤트 핸들러
document.getElementById('go-to-login-btn')?.addEventListener('click', () => {
  window.location.href = '/login';
});

document.getElementById('go-to-reset-pw-btn')?.addEventListener('click', () => {
  tabButtons.forEach(btn => {
    if (btn.getAttribute('data-tab') === 'reset-password') {
      btn.click();
    }
  });
});

// document.getElementById('reset-pw-go-to-login-btn')?.addEventListener('click', () => {
//   window.location.href = '/login';
// });

// 단계 초기화 함수
function resetSteps(tabId) {
  const steps = document.querySelectorAll(`#${tabId}-content ${CONSTANTS.SELECTOR.VERIFICATION_STEPS}`);
  steps.forEach((step, index) => {
    step.classList.toggle(CONSTANTS.CLASSES.ACTIVE, index === 0);
  });
}

// 단계 이동 함수
function goToStep(tabId, stepIndex) {
  const steps = document.querySelectorAll(`#${tabId}-content ${CONSTANTS.SELECTOR.VERIFICATION_STEPS}`);
  steps.forEach((step, index) => {
    step.classList.toggle(CONSTANTS.CLASSES.ACTIVE, index === stepIndex);
  });
}

// 이메일 마스킹 함수
function maskEmail(email) {
  if (!email) return '';

  const parts = email.split('@');
  if (parts.length !== 2) return email;

  const username = parts[0];
  const domain = parts[1];

  // 사용자 이름 마스킹: 첫 2글자 표시, 나머지는 *로 마스킹
  const maskedUsername = username.slice(0, 2) + '*'.repeat(Math.max(1, username.length - 2));

  // 도메인 마스킹: 첫 글자 표시, 나머지는 *로 마스킹, 그리고 .이후는 표시
  const domainParts = domain.split('.');
  const firstPart = domainParts[0];
  const maskedFirstPart = firstPart.slice(0, 1) + '*'.repeat(Math.max(1, firstPart.length - 1));

  return `${maskedUsername}@${maskedFirstPart}.${domainParts.slice(1).join('.')}`;
}

// 타이머 업데이트 함수
function updateTimer(type) {
  const timerId = type === 'find-id' ? findIdTimerId : resetPwTimerId;
  const remainingTime = type === 'find-id' ? findIdRemainingTime : resetPwRemainingTime;
  const timerElement = document.getElementById(`${type}-timer`);

  if (timerId) {
    clearInterval(timerId);
  }

  const minutes = Math.floor(remainingTime / 60);
  const seconds = remainingTime % 60;
  timerElement.textContent = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  if (type === 'find-id') {
    findIdRemainingTime = CONSTANTS.VERIFICATION_TIMEOUT;
    findIdTimerId = setInterval(() => {
      findIdRemainingTime--;
      const min = Math.floor(findIdRemainingTime / 60);
      const sec = findIdRemainingTime % 60;
      timerElement.textContent = `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;

      if (findIdRemainingTime <= 0) {
        clearInterval(findIdTimerId);
        alert('인증번호 유효시간이 만료되었습니다. 인증번호를 재발송해주세요.');
      }
    }, 1000);
  } else {
    resetPwRemainingTime = CONSTANTS.VERIFICATION_TIMEOUT;
    resetPwTimerId = setInterval(() => {
      resetPwRemainingTime--;
      const min = Math.floor(resetPwRemainingTime / 60);
      const sec = resetPwRemainingTime % 60;
      timerElement.textContent = `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;

      if (resetPwRemainingTime <= 0) {
        clearInterval(resetPwTimerId);
        alert('인증번호 유효시간이 만료되었습니다. 인증번호를 재발송해주세요.');
      }
    }, 1000);
  }
}

// 모든 입력 필드에 대한 값 변경 감지
document.querySelectorAll(CONSTANTS.SELECTOR.INPUTS).forEach(input => {
  input.addEventListener('input', function () {
    this.classList.toggle(CONSTANTS.CLASSES.HAS_VALUE, this.value.length > 0);
  });

  // 초기 로드 시 값이 있는지 확인
  input.classList.toggle(CONSTANTS.CLASSES.HAS_VALUE, input.value.length > 0);
});

// 입력값 초기화 버튼
document.querySelectorAll(CONSTANTS.SELECTOR.CLEAR_BUTTONS).forEach(button => {
  button.addEventListener('click', function () {
    const input = this.previousElementSibling;
    if (input) {
      input.value = '';
      input.classList.remove(CONSTANTS.CLASSES.HAS_VALUE);
      input.focus();
    }
  });
});

// 유효성 검사 함수
const validateEmail = (email) => {
  const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return regex.test(email);
};

const validateVerificationCode = (code) => {
  // 알파벳과 숫자 6자리 확인 (백엔드에서 생성하는 방식에 맞게 업데이트)
  const regex = /^[A-HJ-NP-Z2-9]{6}$/;
  return regex.test(code);
};

// 재발송 버튼 이벤트
document.getElementById('find-id-resend')?.addEventListener('click', async () => {
  try {
    const response = await fetch(CONSTANTS.API.SEND_VERIFICATION, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        type: CONSTANTS.VERIFICATION_TYPES.FIND_ID,
        name: formData.findId.name,
        email: formData.findId.email
      })
    });

    const result = await response.json();
    const handled = handleApiResponse(response, result);

    if (handled.success) {
      formData.findId.requestId = handled.data.requestId;
      alert('인증번호가 재발송되었습니다.');
      // 타이머 초기화
      updateTimer('find-id');
    } else {
      alert(handled.message);
    }
  } catch (error) {
    console.error('Error:', error);
    alert('서버와 통신 중 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터에 문의해 주세요.');
  }
});

document.getElementById('reset-pw-resend')?.addEventListener('click', async () => {
  try {
    const response = await fetch(CONSTANTS.API.SEND_VERIFICATION, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        type: CONSTANTS.VERIFICATION_TYPES.RESET_PASSWORD,
        userId: formData.resetPw.userId,
        email: formData.resetPw.email
      })
    });

    const result = await response.json();
    const handled = handleApiResponse(response, result);

    if (handled.success) {
      formData.resetPw.requestId = handled.data.requestId;
      alert('인증번호가 재발송되었습니다.');
      // 타이머 초기화
      updateTimer('reset-pw');
    } else {
      alert(handled.message);
    }
  } catch (error) {
    console.error('Error:', error);
    alert('서버와 통신 중 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터에 문의해 주세요.');
  }
});

// 이전 버튼 이벤트
document.getElementById('find-id-back-btn')?.addEventListener('click', () => {
  clearInterval(findIdTimerId);
  goToStep('find-id', 0);
});

document.getElementById('reset-pw-back-btn')?.addEventListener('click', () => {
  clearInterval(resetPwTimerId);
  goToStep('reset-password', 0);
});

const nameInput = document.getElementById('find-id-name');
const emailInput = document.getElementById('find-id-email');

// 아이디 찾기 단계 1: 정보 입력 및 인증번호 발송
const findIdFormStep1 = document.getElementById('find-id-form-step1');
if (findIdFormStep1) {

  findIdFormStep1.addEventListener('submit', async function (e) {
    e.preventDefault();

    const name = nameInput.value.trim();
    const email = emailInput.value.trim();

    if (!name) {
      return alert('이름을 입력해주세요.');
    }

    if (!email) {
      return alert('이메일을 입력해주세요.');
    } else if (!validateEmail(email)) {
      return alert('유효한 이메일 주소를 입력해주세요.');
    }

    try {
      // 서버에 인증번호 발송 요청
      const response = await fetch(CONSTANTS.API.SEND_VERIFICATION, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          type: CONSTANTS.VERIFICATION_TYPES.FIND_ID,
          name,
          email
        })
      });

      const result = await response.json();
      const handled = handleApiResponse(response, result);

      if (handled.success) {
        // 폼 데이터 저장
        formData.findId.name = name;
        formData.findId.email = email;
        formData.findId.requestId = handled.data.requestId;

        // 이메일 마스킹 표시
        document.getElementById('masked-email').textContent = maskEmail(email);

        // 타이머 시작
        updateTimer('find-id');

        // 2단계로 이동
        goToStep('find-id', 1);
      } else {
        alert(handled.message);
      }
    } catch (error) {
      console.error('Error:', error);
      alert('서버와 통신 중 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터에 문의해 주세요.');
    }
  });
}

// 비밀번호 초기화 단계 1: 정보 입력 및 인증번호 발송
const resetPwFormStep1 = document.getElementById('reset-pw-form-step1');
if (resetPwFormStep1) {
  const userIdInput = document.getElementById('reset-pw-id');
  const emailInput = document.getElementById('reset-pw-email');

  resetPwFormStep1.addEventListener('submit', async function (e) {
    e.preventDefault();

    const userId = userIdInput.value.trim();
    const email = emailInput.value.trim();

    if (!userId) {
      return alert('아이디를 입력해주세요.');
    }

    if (!email) {
      return alert('이메일을 입력해주세요.');
    } else if (!validateEmail(email)) {
      return alert('유효한 이메일 주소를 입력해주세요.');
    }

    try {
      // 서버에 인증번호 발송 요청
      const response = await fetch(CONSTANTS.API.SEND_VERIFICATION, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          type: CONSTANTS.VERIFICATION_TYPES.RESET_PASSWORD,
          userId,
          email
        })
      });

      const result = await response.json();
      const handled = handleApiResponse(response, result);

      if (handled.success) {
        // 폼 데이터 저장
        formData.resetPw.userId = userId;
        formData.resetPw.email = email;
        formData.resetPw.name = handled.data.name;
        formData.resetPw.requestId = handled.data.requestId;

        // 이메일 마스킹 표시
        document.getElementById('reset-pw-masked-email').textContent = maskEmail(email);

        // 타이머 시작
        updateTimer('reset-pw');

        // 2단계로 이동
        goToStep('reset-password', 1);
      } else {
        alert(handled.message);
      }
    } catch (error) {
      console.error('Error:', error);
      alert('서버와 통신 중 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터에 문의해 주세요.');
    }
  });

  // Enter 키 처리
  userIdInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      emailInput.focus();
    }
  });
}

// 비밀번호 초기화 단계 2: 인증번호 확인 및 비밀번호 초기화
const resetPwFormStep2 = document.getElementById('reset-pw-form-step2');
if (resetPwFormStep2) {
  const verificationInput = document.getElementById('reset-pw-verification');

  resetPwFormStep2.addEventListener('submit', async function (e) {
    e.preventDefault();

    const verificationCode = verificationInput.value.trim();

    if (!verificationCode) {
      return alert('인증번호를 입력해주세요.');
    } else if (!validateVerificationCode(verificationCode)) {
      return alert('유효한 인증번호를 입력해주세요.');
    }

    if (resetPwRemainingTime <= 0) {
      return alert('인증번호 유효시간이 만료되었습니다. 인증번호를 재발송해주세요.');
    }

    try {
      // 직접 reset-password API를 호출하여 인증 및 비밀번호 초기화 수행
      const resetResponse = await fetch(CONSTANTS.API.RESET_PASSWORD, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: formData.resetPw.name,
          userId: formData.resetPw.userId,
          requestId: formData.resetPw.requestId,
          code: verificationCode
        })
      });

      const resetResult = await resetResponse.json();
      const handled = handleApiResponse(resetResponse, resetResult);

      if (handled.success) {
        // 타이머 중지
        clearInterval(resetPwTimerId);

        // 비밀번호 초기화 결과 표시
        const resetResultElement = document.getElementById('reset-pw-result');
        resetResultElement.innerHTML = `
          <p><strong>${formData.resetPw.userId}</strong> 계정의 비밀번호 초기화 안내 메일이</p>
          <p style="font-size: 18px; font-weight: bold; margin: 15px 0;">${formData.resetPw.email}</p>
          <p>주소로 발송되었습니다.</p>
          <p style="margin-top: 15px; font-size: 14px;">이메일을 확인하여 비밀번호를 재설정해주세요.</p>
        `;

        // 3단계로 이동
        goToStep('reset-password', 2);
      } else {
        alert(handled.message);
      }
    } catch (error) {
      console.error('Error:', error);
      alert('서버와 통신 중 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터에 문의해 주세요.');
    }
  });
}

// 아이디 찾기 단계 2: 인증번호 확인 및 아이디 조회
const findIdFormStep2 = document.getElementById('find-id-form-step2');
if (findIdFormStep2) {
  const verificationInput = document.getElementById('find-id-verification');

  findIdFormStep2.addEventListener('submit', async function (e) {
    e.preventDefault();

    const verificationCode = verificationInput.value.trim();

    if (!verificationCode) {
      return alert('인증번호를 입력해주세요.');
    } else if (!validateVerificationCode(verificationCode)) {
      return alert('유효한 인증번호를 입력해주세요.');
    }

    if (findIdRemainingTime <= 0) {
      return alert('인증번호 유효시간이 만료되었습니다. 인증번호를 재발송해주세요.');
    }

    try {
      // 직접 find-id API를 호출하여 인증 및 아이디 조회 수행
      const idResponse = await fetch(CONSTANTS.API.FIND_ID, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          name: formData.findId.name,
          email: formData.findId.email,
          requestId: formData.findId.requestId,
          code: verificationCode
        })
      });

      const idResult = await idResponse.json();
      const handled = handleApiResponse(idResponse, idResult);

      if (handled.success) {
        // 타이머 중지
        clearInterval(findIdTimerId);

        // 아이디 표시
        const idResultElement = document.getElementById('find-id-result');
        idResultElement.innerHTML = `
          <p><strong>${formData.findId.name}</strong>님의 아이디는</p>
          <p style="font-size: 18px; font-weight: bold; margin: 15px 0;">${handled.data.userId}</p>
          <p>입니다.</p>
        `;

        // 3단계로 이동
        goToStep('find-id', 2);
      } else {
        alert(handled.message);
      }
    } catch (error) {
      console.error('Error:', error);
      alert('서버와 통신 중 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터에 문의해 주세요.');
    }
  });

  // Enter 키 처리
  nameInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      emailInput.focus();
    }
  });
}