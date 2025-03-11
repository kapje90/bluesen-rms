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
  notificationTimer: null,
  channel: new BroadcastChannel('alarm-channel'),
  pendingAlarms: [],
  isLeader: false,  // 이 탭이 알림 표시 리더인지 여부
  leaderCheckInterval: null,

  init() {
    // 리더 선출 시도
    this.tryBecomeLeader();

    // 다른 탭의 상태 변화 감지
    this.channel.onmessage = (event) => {
      const { type, payload } = event.data;

      if (type === 'LEADER_HEARTBEAT') {
        // 다른 탭이 리더임을 확인
        if (this.isLeader && payload.leaderId !== this.getTabId()) {
          // 동일 시간에 여러 탭이 리더라고 주장하는 경우, ID를 비교하여 결정
          if (payload.leaderId < this.getTabId()) {
            this.releaseLeadership();
          }
        }
      } else if (type === 'NEW_ALARM') {
        // 알림 정보 저장만 하고, 표시는 리더만 수행
        if (!this.pendingAlarms.some(alarm => alarm.messageId === payload.messageId)) {
          this.pendingAlarms.push(payload);
          this.updateStoredAlarms();
        }
      } else if (type === 'STOP_NOTIFICATION') {
        // 모든 탭에서 알림 상태 초기화
        this.stopNotification(false); // 브로드캐스트 없이 정지
      } else if (type === 'LEADER_GONE') {
        // 이전 리더가 사라짐, 리더 선출 시도
        this.tryBecomeLeader();
      }
    };

    // 해제 버튼 이벤트 핸들러
    document.querySelector('button.btn.turn_off_alarm')?.addEventListener('click', () => {
      this.stopNotification(true); // 브로드캐스트 포함 정지

      // API 호출하여 읽지 않은 경보 수 초기화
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
        alert('경보음은 해제되었으나, 서버 업데이트에 실패했습니다.');
      });
    });

    // 저장된 알림 확인
    this.loadStoredAlarms();

    // 페이지 로드/언로드 시 서비스 워커에 알림
    window.addEventListener('load', () => {
      this.channel.postMessage({
        type: 'PAGE_LOADED'
      });
    });

    // 페이지 언로드 시 리더십 해제
    window.addEventListener('beforeunload', () => {
      // 리더인 경우 모든 알림 정보를 서비스 워커에 전달
      if (this.isLeader) {
        this.channel.postMessage({
          type: 'PAGE_UNLOADED',
          payload: {
            pendingAlarms: this.pendingAlarms
          }
        });
        this.releaseLeadership(true);
      }
      this.channel.close();
    });
  },

  // 탭 고유 ID 생성 또는 가져오기
  getTabId() {
    if (!this._tabId) {
      this._tabId = sessionStorage.getItem('alarmTabId');
      if (!this._tabId) {
        this._tabId = Date.now().toString() + Math.random().toString(36).substring(2, 15);
        sessionStorage.setItem('alarmTabId', this._tabId);
      }
    }
    return this._tabId;
  },

  // 리더 탭이 되려고 시도
  tryBecomeLeader() {
    const now = Date.now();
    const leaderInfo = JSON.parse(localStorage.getItem('alarmLeader') || '{"lastHeartbeat": 0}');

    // 15초 이상 하트비트가 없으면 이전 리더가 없다고 간주
    if (now - leaderInfo.lastHeartbeat > 15000) {
      this.becomeLeader();
    }
  },

  // 리더 역할 부여
  becomeLeader() {
    this.isLeader = true;
    const leaderInfo = {
      leaderId: this.getTabId(),
      lastHeartbeat: Date.now()
    };
    localStorage.setItem('alarmLeader', JSON.stringify(leaderInfo));

    // 주기적으로 리더 하트비트 전송
    this.leaderCheckInterval = setInterval(() => {
      const now = Date.now();
      localStorage.setItem('alarmLeader', JSON.stringify({
        leaderId: this.getTabId(),
        lastHeartbeat: now
      }));

      // 하트비트 브로드캐스트
      this.channel.postMessage({
        type: 'LEADER_HEARTBEAT',
        payload: {
          leaderId: this.getTabId(),
          timestamp: now
        }
      });

      // 리더로서 알림이 있는지 확인하고 필요시 알림 시작
      if (this.pendingAlarms.length > 0 && !this.notificationTimer) {
        this.startNotification();
      }
    }, 5000);

    console.log('This tab became the notification leader');

    // 리더가 되면 현재 대기 중인 알림이 있는지 확인하고 시작
    if (this.pendingAlarms.length > 0) {
      this.startNotification();
    }
  },

  // 리더 역할 해제
  releaseLeadership(broadcast = false) {
    this.isLeader = false;
    clearInterval(this.leaderCheckInterval);
    this.leaderCheckInterval = null;

    if (this.notificationTimer) {
      clearInterval(this.notificationTimer);
      this.notificationTimer = null;
    }

    if (broadcast) {
      this.channel.postMessage({
        type: 'LEADER_GONE'
      });
    }

    console.log('This tab released leadership');
  },

  // 알림 표시 시작 (리더만 실행)
  startNotification() {
    if (!this.isLeader || this.notificationTimer) return;

    this.notificationTimer = setInterval(() => {
      if (Notification.permission === "granted" && this.pendingAlarms.length > 0) {
        new Notification(
          '확인하지 않은 경보가 있습니다',
          {
            body: `${this.pendingAlarms.length}개의 경보가 대기 중입니다`,
            requireInteraction: false,
            silent: false,
            data: { url: '/alarm' }  // 데이터 속성으로 URL 저장
          }
        );
      }
    }, 10000);

    console.log('Started periodic notifications');
  },

  // 알림 정지
  stopNotification(broadcast = true) {
    if (this.notificationTimer) {
      clearInterval(this.notificationTimer);
      this.notificationTimer = null;
    }

    this.pendingAlarms = [];
    this.updateStoredAlarms();

    if (broadcast) {
      this.channel.postMessage({
        type: 'STOP_NOTIFICATION'
      });
    }

    console.log('Stopped all notifications');
  },

  // 저장된 알림 불러오기
  loadStoredAlarms() {
    const storedData = localStorage.getItem('pendingAlarms');
    if (storedData) {
      try {
        const data = JSON.parse(storedData);
        // 8시간 이내의 알림만 복원
        if (Date.now() - data.timestamp < 8 * 60 * 60 * 1000) {
          this.pendingAlarms = data.alarms;
          // 리더인 경우에만 알림 시작
          if (this.isLeader && this.pendingAlarms.length > 0) {
            this.startNotification();
          }
        } else {
          localStorage.removeItem('pendingAlarms');
        }
      } catch (e) {
        console.error('Failed to parse stored alarms', e);
      }
    }
  },

  // 알림 상태 저장
  updateStoredAlarms() {
    if (this.pendingAlarms.length > 0) {
      localStorage.setItem('pendingAlarms', JSON.stringify({
        alarms: this.pendingAlarms,
        timestamp: Date.now()
      }));
    } else {
      localStorage.removeItem('pendingAlarms');
    }
  },

  // 새 알림 추가
  addAlarm(payload) {
    // 메시지 ID 추가 (중복 체크용)
    const messageId = payload.messageId || Date.now().toString() + Math.random().toString(36).substr(2, 9);
    const alarmPayload = { ...payload, messageId };

    // 중복 체크
    if (!this.pendingAlarms.some(alarm => alarm.messageId === messageId)) {
      this.pendingAlarms.push(alarmPayload);
      this.updateStoredAlarms();

      // 다른 탭에 알림 정보 공유
      this.channel.postMessage({
        type: 'NEW_ALARM',
        payload: alarmPayload
      });

      // 리더인 경우에만 알림 시작
      if (this.isLeader && !this.notificationTimer) {
        this.startNotification();
      }
    }
  }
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

    // 주기적 알림 시스템에 추가
    alarmManager.addAlarm(payload);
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
  alarmManager.init();
});