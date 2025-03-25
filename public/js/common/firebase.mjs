import { initializeApp } from "https://www.gstatic.com/firebasejs/10.13.1/firebase-app.js";
import { getMessaging, getToken, onMessage, deleteToken } from "https://www.gstatic.com/firebasejs/10.13.1/firebase-messaging.js";
import { getCsrfToken, authenticatedFetch } from "/js/common/authenticatedFetch.mjs";

const vapidKey = JSON.parse(`{{VAPID_KEY}}`);
const firebaseConfig = JSON.parse(`{{FIREBASE_WEB_CONFIG}}`);

const safeGetMessaging = () => {
  try {
    initializeApp(firebaseConfig);
    return getMessaging();
  }
  catch (err) {
    console.error(`Unable to import token :`, err);
    return null;
  }
};

const messaging = safeGetMessaging();

const init = () => {
  isLogin()
    .then((value) => {
      if (value) {
        if (
          window.location.pathname.startsWith('/m/login') ||
          window.location.pathname.startsWith('/login')
        ) {
          window.location.href = `${window.location.pathname.startsWith('/m') ? '/m/main' : '/main'}`;
          return;
        }

        if (!('serviceWorker' in navigator)) return;

        navigator.serviceWorker.getRegistration('/firebase-messaging-sw.js')
          .then((registration) => {
            if (registration) {
              console.log('Existing service worker found');
              return registration;
            } else {
              console.log('No existing service worker found, registering new one');
              navigator.serviceWorker.register('/firebase-messaging-sw.js');
              return navigator.serviceWorker.ready;
            }
          })
          .then((serviceWorkerRegistration) => {
            return messaging && getToken(messaging, { vapidKey, serviceWorkerRegistration });
          })
          .then(currentToken => {
            if (currentToken) {
              registerFcmToken(currentToken);
            } else {
              console.log('Token not found: ', currentToken);
            }
          })
          .catch(err => {
            console.error('An error occurred: ', err);
          });
      }
      else if (value === false) {
        messaging && deleteToken(messaging)
          .then(() => {
            console.log('token deletion successful');
          })
          .catch((err) => {
            console.error('Unable to delete token. ', err);
          });
      }
      else
        console.error('Unable Loging state :', value);
    })
    .catch((err) => {
      console.error('Session Verification Failed.', err);
    });

};

// FCM 메시지 수신 처리
messaging && onMessage(messaging, (payload) => {
  console.log('Message received. ', payload);
  if (Notification.permission === "granted") {
    // URL 정보 추출 또는 기본값 설정
    const clickUrl = payload.data?.url || '/alarm';

    // 알림 생성 시 data 필드에 URL 포함
    new Notification(
      payload.notification.title,
      {
        body: payload.notification.body,
        requireInteraction: false,
        data: { url: clickUrl }  // 명시적으로 URL 정보 포함
      }
    );
  }
});

const registerFcmToken = async (currentToken) => {
  const csrfToken = getCsrfToken('csrf_access_token');
  if (!csrfToken) {
    throw new Error('CSRF token not found');
  }

  try {
    const response = await authenticatedFetch('/api/auth/fcm', {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'X-Csrf-Token': csrfToken,
      },
      body: JSON.stringify({ token: currentToken }),
    });

    if (!response.ok) {
      throw new Error('Failed to register FCM token');
    }

    console.log('FCM token registration success');
  } catch (err) {
    console.error('FCM token registration fail:', err);
  }
};

/**
 * 
 * @returns {Promise<boolean|undefined>}
 */
const isLogin = async () => {
  try {
    const res = await fetch('/api/auth');
    const resJson = await res.json();
    return resJson && resJson.data ? resJson.data.isLogin : undefined;
  }
  catch { }
  return undefined;
};

try {
  Notification.requestPermission().then((permission) => {
    if (permission === 'granted') {
      console.log('Notification permission granted.');
      init();
    } else {
      console.log('Unable to get permission to notify.');
      isLogin().then((value) => {
        if (value) {
          if (
            window.location.pathname.startsWith('/m/login') ||
            window.location.pathname.startsWith('/login')
          ) {
            window.location.href = `${window.location.pathname.startsWith('/m') ? '/m/main' : '/main'}`;
            return;
          }
        }
      });
    }
  });
}
catch (err) {
  console.error(`Unable to get permission to notify. :`, err);
}

document.addEventListener('DOMContentLoaded', () => {
  document.querySelector('button.btn.turn_off_alarm')?.addEventListener('click', () => {
    const url = '/api/devices/history/alarm/count';
    authenticatedFetch(url, {
      method: 'DELETE',
      headers: {
        'X-Csrf-Token': getCsrfToken('csrf_access_token'),
      }
    }).then(() => {
      alert('경보음을 해제하였습니다.');
    }).catch(err => {
      console.error('경보 카운트 초기화 실패:', err);
      alert('경보음 해제 중 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터에 문의해 주세요.');
    });
  });
});