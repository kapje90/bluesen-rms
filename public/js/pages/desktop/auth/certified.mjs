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



// 비밀번호 입력 필드 블러 이벤트
document.querySelectorAll('.page_common.login .right_area .input_wrap .in .pw_input')
  .forEach(passwordInput => {
    passwordInput.addEventListener('blur', function () {
      this.type = 'password';
      const showPwButton = document.querySelector('.show_pw img');
      if (showPwButton) {
        showPwButton.src = CONSTANTS.IMAGES.EYE_CLOSED;
      }
    });

    // 비밀번호 보기/숨기기 토글
    const showPasswordButton = passwordInput.nextElementSibling;
    console.log(showPasswordButton)
    showPasswordButton.addEventListener('click', function () {
      const eyeIcon = this.querySelector('img');

      if (passwordInput && eyeIcon) {
        const isPassword = passwordInput.type === 'password';
        passwordInput.type = isPassword ? 'text' : 'password';
        eyeIcon.src = isPassword ?
          CONSTANTS.IMAGES.EYE_OPEN :
          CONSTANTS.IMAGES.EYE_CLOSED;
      }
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

const registAPI = (id, pw, pwCk) => {
  const url = '/api/auth/login';
  const data = { id, pw };

  // fetch(url, {
  //   method: 'POST',
  //   headers: {
  //     'Content-Type': 'application/json',
  //   },
  //   body: JSON.stringify(data)
  // })
  //   .then(response => {
  //     if (response.ok)
  //       return response.json();
  //     throw new Error('login failed');
  //   })
  //   .then(data => {
  //     if (data)
  //       window.location.href = '/actions/refresh-ok?redirect_url=/main';
  //   })
  //   .catch(error => {
  //     console.error('Login failed:', error);
  //     alert('잘못된 아이디 또는 패스워드 입니다.');
  //   });
};

const idEle = document.getElementById('regist-id');
const pwEle = document.getElementById('regist-pw');
const pwCkEle = document.getElementById('regist-pw-ck');
const registBtnEle = document.getElementById('regist-btn');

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