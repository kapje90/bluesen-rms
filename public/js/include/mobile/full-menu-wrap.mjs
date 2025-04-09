import { authenticatedFetch, getCsrfToken } from "/js/common/authenticatedFetch.mjs";
import {
  socket,
  TargetDataType,
} from "/js/common/socketClient.mjs";

socket.on('connect', () => {
  socket.emit(TargetDataType.ALARM_COUNT, true);
});

socket.on("alarmCount", (data) => {
  const safeData = data || 0;
  const newAlarmCountTextList = document.querySelectorAll('div[key="new-alarm-count-text"]');
  for (const newAlarmCountText of newAlarmCountTextList) {
    if (safeData)
      newAlarmCountText.classList.remove('hide');
    else
      newAlarmCountText.classList.add('hide');
    newAlarmCountText.textContent = safeData;
  }
});

document.addEventListener('DOMContentLoaded', function () {
  const menuWrapOpenBtn = document.getElementById('full-menu-wrap-open-btn');
  const menuWrap = document.querySelector('.full_menu_wrap');
  const menuWrapCloseBtn = document.getElementById('full-menu-wrap-close-btn');
  const manualButton = document.getElementById('manual-btn');
  const alertToggleButton = document.getElementById('alert-toggle-btn');
  const logoutButton = document.getElementById('logout-btn');
  const fullMenuWrapFailPop = document.getElementById('full-menu-wrap-fail-pop');
  const fullMenuWrapFailOpoOkBtn = document.getElementById('full-menu-wrap-fail-pop-ok-btn');

  const openMenu = (e) => {
    e.preventDefault();
    menuWrap.classList.add('active');
    setTimeout(() => {
      menuWrap.classList.add('ani');
      history.pushState({ fullMenu: true }, '');
      window.addEventListener('popstate', closeMenu);
    }, 100);
  };

  const closeMenu = (e) => {
    e.preventDefault();
    menuWrap.classList.remove('ani');
    setTimeout(() => {
      menuWrap.classList.remove('active');
      window.removeEventListener('popstate', closeMenu);
      if (history.state && history.state.fullMenu) history.back();
    }, 100);
  };

  if (history.state && history.state.fullMenu) {
    history.back();
  }

  const openFailPop = (innerHTML) => {
    const target = fullMenuWrapFailPop.querySelector('.in p');
    target.innerHTML = innerHTML;

    fullMenuWrapFailPop.style.display = 'flex';
  };

  const closeFailPop = () => {
    const target = fullMenuWrapFailPop.querySelector('.in p');
    target.innerHTML = '';

    fullMenuWrapFailPop.style.display = 'none';
  };

  // 메뉴창 열기/닫기
  if (menuWrapOpenBtn && menuWrap)
    menuWrapOpenBtn.addEventListener('click', openMenu);
  if (menuWrapCloseBtn)
    menuWrapCloseBtn.addEventListener('click', closeMenu);

  // 메뉴창 오류 팝업 닫기
  fullMenuWrapFailOpoOkBtn.addEventListener('click', closeFailPop);

  // 메뉴얼 열기
  // const openManual = (e) => {
  //   e.preventDefault();
  //   const url = `/manuals/블루센원격관리시스템매뉴얼_v2.pdf`;
  //   if (window.AndroidInterface) {
  //     window.AndroidInterface.downloadAndOpenPdf(
  //       url,
  //       "블루센원격관리시스템매뉴얼_v2.pdf"
  //     );
  //   }
  //   else if (window.webkit && window.webkit.messageHandlers && window.webkit.messageHandlers.downloadPdf) {
  //     window.webkit.messageHandlers.downloadPdf.postMessage(
  //       {
  //         url,
  //         filename: "블루센원격관리시스템매뉴얼_v2.pdf"
  //       }
  //     );
  //   }
  //   else {
  //     window.open(url, '_blank');
  //   }
  // };
  // manualButton.addEventListener('click', openManual);

  // 로그아웃
  const logout = (e) => {
    e.preventDefault();
    const url = '/api/auth/logout';

    fetch(url, {
      method: 'POST',
    })
      .then(response => response.json())
      .then(data => {
        console.log(["CTR_AUTH_LOGOUT_001", "ERR_SRV_AUTH_006"].includes(data.code));
        if (["CTR_AUTH_LOGOUT_001", "ERR_SRV_AUTH_006"].includes(data.code)) {
          Object.keys(window.sessionStorage).forEach(key => window.sessionStorage.removeItem(key));
          window.location.href = '/m/logout';
        }

      })
      .catch(error => {
        openFailPop('로그아웃을 완료할 수 없습니다.<br>잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터에 문의해 주세요.');
        console.error('Login failed:', error);
      });
  };
  logoutButton.addEventListener('click', logout);

  const alertInit = () => {
    const url = `/api/auth/fcm`;
    authenticatedFetch(url, {
      method: 'GET'
    })
      .then(response => response.json())
      .then(data => {
        if (data.data) {
          alertToggleButton.checked = data.data.activation;
        }
      });

  };
  const toggleAlert = (e) => {
    const csrfToken = getCsrfToken('csrf_access_token');
    const checked = e.target.checked;
    const url = `/api/auth/fcm`;
    authenticatedFetch(url, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        'X-Csrf-Token': csrfToken,
      },
      body: JSON.stringify({ useNoti: checked })
    })
      .then(response => response.json())
      .then(data => {
        if (!data.data) {
          e.target.checked = !checked;
          openFailPop('알림 설정을 변경하지 못했습니다.<br>잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터에 문의해 주세요.');
        }
      });
  };
  alertToggleButton.addEventListener('click', toggleAlert);
  alertInit();
});