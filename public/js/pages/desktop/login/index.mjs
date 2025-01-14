import "/js/common/firebase.mjs";
import "/js/common/customSelect.mjs";

// 상수 정의
const CONSTANTS = {
  CLASSES: {
    HAS_VALUE: 'has_value'
  },
  IMAGES: {
    EYE_OPEN: '/images/desktop/icon_show_eye_active.svg',
    EYE_CLOSED: '/images/desktop/icon_show_eye.svg'
  }
};

// 모든 입력 필드에 대한 값 변경 감지
document.querySelectorAll('.input_wrap input').forEach(input => {
  input.addEventListener('input', function () {
    this.classList.toggle(CONSTANTS.CLASSES.HAS_VALUE, this.value.length > 0);
  });
});

// 비밀번호 보기/숨기기 토글
const showPasswordButton = document.querySelector('.show_pw');
if (showPasswordButton) {
  showPasswordButton.addEventListener('click', function () {
    const passwordInput = document.querySelector('.page_common.login .right_area .input_wrap .in .pw_input');
    const eyeIcon = this.querySelector('img');

    if (passwordInput && eyeIcon) {
      const isPassword = passwordInput.type === 'password';
      passwordInput.type = isPassword ? 'text' : 'password';
      eyeIcon.src = isPassword ?
        CONSTANTS.IMAGES.EYE_OPEN :
        CONSTANTS.IMAGES.EYE_CLOSED;
    }
  });
}

// 비밀번호 입력 필드 블러 이벤트
const passwordInput = document.querySelector('.page_common.login .right_area .input_wrap .in .pw_input');
if (passwordInput) {
  passwordInput.addEventListener('blur', function () {
    this.type = 'password';
    const showPwButton = document.querySelector('.show_pw img');
    if (showPwButton) {
      showPwButton.src = CONSTANTS.IMAGES.EYE_CLOSED;
    }
  });
}

// 입력값 초기화 버튼
document.querySelector('.page_common.login .right_area .input_wrap .in.in01 .btn')?.addEventListener('click', function () {
  const input = this.previousElementSibling;
  if (input) {
    input.value = '';
    input.classList.remove(CONSTANTS.CLASSES.HAS_VALUE);
  }
});

const loginAPI = (id, pw) => {
  const url = '/api/auth/login';
  const data = { id, pw };

  fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(data)
  })
    .then(response => {
      if (response.ok)
        return response.json();
      throw new Error('login failed');
    })
    .then(data => {
      if (data)
        window.location.href = '/actions/refresh-ok?redirect_url=/main';
    })
    .catch(error => {
      console.error('Login failed:', error);
      alert('잘못된 아이디 또는 패스워드 입니다.');
    });
};

const idEle = document.getElementById('login-id');
const pwEle = document.getElementById('login-pw');
const loginBtnEle = document.getElementById('login-btn');

const loginBtnAction = (e) => {
  e.preventDefault();
  const id = idEle.value.trim();
  const pw = pwEle.value.trim();

  if (!id) {
    return alert('아이디을 입력해주세요.');
  } else if (id.length < 6 || id.length > 255 || !/^[A-Za-z0-9@$!%*?&.]+$/.test(id)) {
    return alert('아이디는 6자 이상 255자 이하의 영문자, 숫자, 특수문자(@$!%*?&.)만 사용 가능합니다..');
  } else {

  }

  if (!pw) {
    return alert('비밀번호를 입력해주세요.');
  } else if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[\S]{8,20}$/.test(pw)) {
    return alert('비밀번호는 8자 이상 20자 이하의 영문 대/소문자, 숫자, 특수문자(@$!%*?&)를 포함해야 합니다.');
  } else {

  };

  loginAPI(id, pw);
};

loginBtnEle.addEventListener('click', loginBtnAction);

idEle.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    pwEle.focus();
  }
});

pwEle.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();

    loginBtnEle.click();
  }
});