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

messaging && onMessage(messaging, (payload) => {
  // TODO: UI에 표시되도록 수정 필요
  console.log('Message received. ', payload);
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
