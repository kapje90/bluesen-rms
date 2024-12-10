document.addEventListener('DOMContentLoaded', (e) => {
  const headerLogoutBtn = document.getElementById('header-logout-btn');
  headerLogoutBtn.addEventListener('click', (e) => {
    e.preventDefault();

    if(!confirm('로그아웃 하시겠습니꺄?')) return;

    const url = '/api/auth/logout';

    fetch(url, {
      method: 'POST',
    })
      .then(response => response.json())
      .then(data => {
        console.log(["CTR_AUTH_LOGOUT_001", "ERR_SRV_AUTH_006"].includes(data.code));
        if (["CTR_AUTH_LOGOUT_001", "ERR_SRV_AUTH_006"].includes(data.code)) {
          Object.keys(window.sessionStorage).forEach(key => window.sessionStorage.removeItem(key));
          window.location.href = '/login';
        }

      })
      .catch(error => {
        alert('로그아웃을 완료할 수 없습니다.<br>잠시 후 다시 시도해 주시기 바랍니다.');
        console.error('Login failed:', error);
      });
  });
});