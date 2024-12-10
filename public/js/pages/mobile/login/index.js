document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('login-form');
  const userIdInput = document.getElementById('user-id');
  const passwordInput = document.getElementById('password');
  const userIdError = document.getElementById('user-id-error');
  const passwordError = document.getElementById('password-error');
  const loginFailPop = document.getElementById('login-fail-pop');
  const loginFailPopOkBtn = document.getElementById('login-fail-pop-ok-btn');

  const login = (id, pw) => {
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
          window.location.href = '/actions/refresh-ok?redirect_url=/m/main';
      })
      .catch(error => {
        loginFailPop.style.display = 'flex';
        console.error('Login failed:', error);
      });
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();

    // 아이디 유효성 검사
    if (!userIdInput.value) {
      userIdError.textContent = '아이디을 입력해주세요.';
    } else if (userIdInput.value.length < 6) {
      userIdError.textContent = '아이디는 6자 이상이어야 합니다.';
    } else {
      userIdError.textContent = '';
    }

    // 비밀번호 유효성 검사
    if (!passwordInput.value) {
      passwordError.textContent = '비밀번호를 입력해주세요.';
    } else if (passwordInput.value.length < 6) {
      passwordError.textContent = '비밀번호는 6자 이상이어야 합니다.';
    } else {
      passwordError.textContent = '';
    }

    if (!userIdError.textContent && !passwordError.textContent) {
      login(userIdInput.value, passwordInput.value);
    }
  });

  loginFailPopOkBtn.addEventListener('click', () => {
    loginFailPop.style.display = 'none';
  });

  const canvas = document.getElementById('waveCanvas');
  const ctx = canvas.getContext('2d');

  // 초기 canvas 크기 설정
  function resizeCanvas() {
    canvas.width = canvas.parentElement.clientWidth;
    canvas.height = 60;  // 고정 높이 설정
  }

  resizeCanvas();

  // 두 개의 파도 정의
  let waves = [
    { y: canvas.height / 2, length: 0.01, amplitude: 10, frequency: 0.05, color: '#C5DAEC' },
    { y: canvas.height / 2, length: 0.01, amplitude: 10, frequency: 0.045, color: '#18214B' }
  ];

  let increments = waves.map(wave => wave.frequency);

  function animate() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // 각 파도를 그리기
    for (let wave of waves) {
      ctx.beginPath();
      ctx.moveTo(0, wave.y);

      for (let i = 0; i < canvas.width; i++) {
        ctx.lineTo(i, wave.y + Math.sin(i * wave.length + increments[waves.indexOf(wave)]) * wave.amplitude);
      }

      ctx.lineTo(canvas.width, canvas.height);
      ctx.lineTo(0, canvas.height);
      ctx.closePath();
      ctx.fillStyle = wave.color;
      ctx.fill();

      increments[waves.indexOf(wave)] += wave.frequency;
    }

    requestAnimationFrame(animate);
  }

  // 창 크기 조정 시 canvas 크기 조정
  window.addEventListener('resize', resizeCanvas);
  animate();
});