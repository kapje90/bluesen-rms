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

const alarmManager = {
  audio: null,
  isPlaying: false,
  channel: new BroadcastChannel('alarm-channel'),

  init() {
    this.channel.onmessage = (event) => {
      const { type, soundUrl } = event.data;

      if (type === 'START_ALARM' && !this.isPlaying) {
        this.startAlarm(soundUrl);
      } else if (type === 'STOP_ALARM') {
        this.stopAlarm();
      }
    };

    document.querySelector('button.btn.turn_off_alarm')?.addEventListener('click', () => {
      this.stopAlarm();
      this.channel.postMessage({ type: 'STOP_ALARM' });
      alert('경보음을 해제하였습니다.');
    });

    this.checkSavedAlarm();
  },

  startAlarm(soundUrl) {
    this.stopAlarm();

    this.audio = new Audio(soundUrl);
    this.audio.loop = true;

    const playPromise = this.audio.play();
    if (playPromise !== undefined) {
      playPromise.then(() => {
        this.isPlaying = true;
        localStorage.setItem('alarmState', JSON.stringify({
          soundUrl,
          timestamp: Date.now()
        }));
      }).catch(err => {
        console.error('알람 재생 실패:', err);
      });
    }
  },

  stopAlarm() {
    if (this.audio && this.isPlaying) {
      this.audio.pause();
      this.audio.currentTime = 0;
      this.isPlaying = false;
      localStorage.removeItem('alarmState');
    }
  },

  checkSavedAlarm() {
    const savedAlarm = localStorage.getItem('alarmState');
    if (savedAlarm) {
      const { soundUrl, timestamp } = JSON.parse(savedAlarm);
      // 8시간 이내의 알람만 복원
      if (Date.now() - timestamp < 8 * 60 * 60 * 1000) {
        this.startAlarm(soundUrl);
      } else {
        localStorage.removeItem('alarmState');
      }
    }
  }
};

messaging && onMessage(messaging, (payload) => {
  // TODO: UI에 표시되도록 수정 필요
  console.log('Message received. ', payload);
  if (Notification.permission === "granted") {
    new Notification(
      payload.notification.title,
      {
        body: payload.notification.body
      }
    );
  }
  // if (payload.data && payload.data.sound) {
  //   alarmManager.startAlarm(payload.data.sound);
  //   alarmManager.channel.postMessage({
  //     type: 'START_ALARM',
  //     soundUrl: payload.data.sound
  //   });
  // }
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

// 페이지 로드시 알람 매니저 초기화
// document.addEventListener('DOMContentLoaded', () => {
//   alarmManager.init();
// });

// 페이지 언로드시 채널 정리
// window.addEventListener('beforeunload', () => {
//   alarmManager.channel.close();
// });