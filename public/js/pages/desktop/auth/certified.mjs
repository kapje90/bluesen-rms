import { getCsrfToken } from '/js/common/authenticatedFetch.mjs';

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

const index = document.querySelector('div[key="index"]').getAttribute('value');

// 모든 입력 필드에 대한 값 변경 감지
document.querySelectorAll('.input_wrap input').forEach(input => {
  input.addEventListener('input', function () {
    this.classList.toggle(CONSTANTS.CLASSES.HAS_VALUE, this.value.length > 0);
  });
});



// 비밀번호 입력 필드 블러 이벤트
document.querySelectorAll('.page_common.login .right_area .input_wrap .in .pw_input')
  .forEach(passwordInput => {
    const showPasswordButton = passwordInput.nextElementSibling;
    const eyeIcon = showPasswordButton.querySelector('img');
    passwordInput.addEventListener('blur', function () {
      this.type = 'password';
      eyeIcon.src = CONSTANTS.IMAGES.EYE_CLOSED;
    });

    // 비밀번호 보기/숨기기 토글
    showPasswordButton.addEventListener('click', function () {
      const isPassword = passwordInput.type === 'password';
      passwordInput.type = isPassword ? 'text' : 'password';
      eyeIcon.src = isPassword ?
        CONSTANTS.IMAGES.EYE_OPEN :
        CONSTANTS.IMAGES.EYE_CLOSED;
    });
  });


// 입력값 초기화 버튼
document.querySelector('.page_common.login .right_area .input_wrap .in.in01 .btn')?.addEventListener('click', function () {
  const input = this.previousElementSibling;
  if (input) {
    input.value = '';
    input.classList.remove(CONSTANTS.CLASSES.HAS_VALUE);
  }
});

const registAPI = (id, pw) => {
  const url = `/api/auth/password/${index}`;
  const data = { id, password: pw };

  fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Simple-Csrf-Token': getCsrfToken('registration_csrf_token'),
    },
    body: JSON.stringify(data)
  })
    .then(response => {
      return response.json();
    })
    .then(data => {
      if (data.data) {
        confirm('계정 생성이 완료되었습니다.');
        window.location.href = '/login';
      }
      else {
        if (data.code === 'ERR_CTR_AUTH_USER_001') alert('서버에서 에러가 발생하였습니다. 고객센터에 문의해 주세요.');
        else if (data.code === 'ERR_CTR_AUTH_USER_003') {
          alert('이미 등록된 패스워드가 존재합니다.');
          window.location.href = '/login';
        }
        else if (data.code === 'ERR_CTR_AUTH_USER_005') alert('ID를 이메일로 설정할 경우 본인의 이메일과 동일해야 합니다.');
        else if (data.code === 'ERR_CTR_AUTH_USER_006') alert('하위 계정은 이메일로 ID를 설정할 수 없습니다.');
        else alert('잘못된 형식의 아이디 또는 패스워드 입니다. 수정 후 다시 시도해 주세요.');
      }
    })
    .catch(error => {
      console.error('Login failed:', error);
      alert('서버에 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터에 문의해 주세요.');
    });
};

const idEle = document.getElementById('regist-id');
const pwEle = document.getElementById('regist-pw');
const pwCkEle = document.getElementById('regist-pw-ck');
const registBtnEle = document.getElementById('save-btn');

const registBtnAction = (e) => {
  e.preventDefault();
  const id = idEle.value.trim();
  const pw = pwEle.value.trim();
  const pwCk = pwCkEle.value.trim();

  if (!id) {
    return alert('아이디을 입력해주세요.');
  } else if (id.length < 6 || id.length > 255 || !/^[A-Za-z0-9@$!%*?&.]+$/.test(id)) {
    return alert('아이디는 6자 이상 255자 이하의 영문자, 숫자, 특수문자(@$!%*?&.)만 사용 가능합니다.');
  } else {

  }

  if (!pw) {
    return alert('비밀번호를 입력해주세요.');
  } else if (!pwCk) {
    return alert('비밀번호 확인을 입력해주세요.');
  } else if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[\S]{8,20}$/.test(pw)) {
    return alert('비밀번호는 8자 이상 20자 이하의 영문 대/소문자, 숫자, 특수문자(@$!%*?&)를 포함해야 합니다.');
  } else if (pw !== pwCk) {
    return alert('비밀번호와 비밀번호 확인이 서로 다릅니다.');
  } else {

  };

  registAPI(id, pw);
};

registBtnEle.addEventListener('click', registBtnAction);

idEle.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    pwEle.focus();
  }
});

pwEle.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();
    pwCkEle.focus();
  }
});

pwCkEle.addEventListener('keypress', (e) => {
  if (e.key === 'Enter') {
    e.preventDefault();

    registBtnEle.click();
  }
});