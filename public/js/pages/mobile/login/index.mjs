import "/js/common/firebase.mjs";
import "/js/common/customSelect.mjs";
import { openFailPop } from '/js/include/mobile/fail-pop.mjs';

const form = document.getElementById('login-form');
const userIdInput = document.getElementById('user-id');
const passwordInput = document.getElementById('password');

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
      openFailPop('잘못된 아이디 또는 패스워드 입니다.')
      console.error('Login failed:', error);
    });
};

form.addEventListener('submit', (e) => {
  e.preventDefault();

  const id = userIdInput.value.trim();
  const pw = passwordInput.value.trim();

  if (!id) {
    return openFailPop('아이디을 입력해주세요.');
  } else if (id.length < 6 || id.length > 255 || !/^[A-Za-z0-9@$!%*?&.]+$/.test(id)) {
    return openFailPop('아이디는 6자 이상 255자 이하의 영문자, 숫자, 특수문자(@$!%*?&.)만 사용 가능합니다.');
  } else {

  }

  if (!pw) {
    return openFailPop('비밀번호를 입력해주세요.');
  } else if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[\S]{8,20}$/.test(pw)) {
    return openFailPop('비밀번호는 8자 이상 20자 이하의 영문 대/소문자, 숫자, 특수문자(@$!%*?&)를 포함해야 합니다.');
  } else {

  };


  login(id, pw);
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