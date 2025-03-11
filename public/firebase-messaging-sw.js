importScripts('https://www.gstatic.com/firebasejs/10.13.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.13.1/firebase-messaging-compat.js');

const firebaseConfig = JSON.parse(`{{FIREBASE_WEB_CONFIG}}`);

firebase.initializeApp(firebaseConfig);
const messaging = firebase.messaging();

// 알림 관련 상태 저장
const alarmState = {
  pendingAlarms: [],
  notificationInterval: null
};

// 알림 채널 설정
const alarmChannel = new BroadcastChannel('alarm-channel');

// 채널 메시지 핸들러
alarmChannel.onmessage = (event) => {
  const { type, payload } = event.data;
  
  if (type === 'STOP_NOTIFICATION') {
    // 알림 중지 처리
    stopPeriodicNotifications();
    alarmState.pendingAlarms = [];
  } else if (type === 'PAGE_LOADED') {
    // 페이지가 로드됨 - 서비스 워커가 알림 처리 중단 가능
    stopPeriodicNotifications();
  } else if (type === 'PAGE_UNLOADED') {
    // 페이지가 언로드됨 - 서비스 워커가 알림 책임 인수
    checkAndStartNotifications();
  }
};

// 주기적 알림 시작
function startPeriodicNotifications() {
  if (alarmState.notificationInterval) return;
  
  alarmState.notificationInterval = setInterval(() => {
    if (alarmState.pendingAlarms.length > 0) {
      self.registration.showNotification('확인하지 않은 경보가 있습니다', {
        body: `${alarmState.pendingAlarms.length}개의 경보가 대기 중입니다`,
        requireInteraction: false,
        data: { url: '/alarm' }
      });
    }
  }, 30000); // 30초마다 알림 (백그라운드에서는 더 긴 간격 사용)
}

// 주기적 알림 중지
function stopPeriodicNotifications() {
  if (alarmState.notificationInterval) {
    clearInterval(alarmState.notificationInterval);
    alarmState.notificationInterval = null;
  }
}

// 상태 확인 및 알림 시작
function checkAndStartNotifications() {
  const storedData = self.indexedDB ? getStoredAlarms() : null;
  
  if (storedData && storedData.alarms && storedData.alarms.length > 0) {
    alarmState.pendingAlarms = storedData.alarms;
    startPeriodicNotifications();
  }
}

// 알림 상태 저장 (IndexedDB 활용 가능)
function storeAlarms() {
  // IndexedDB로 상태 저장 구현 (생략)
}

// 저장된 알림 불러오기
function getStoredAlarms() {
  // IndexedDB에서 상태 불러오기 구현 (생략)
  // 현재는 localStorage 데이터를 직접 접근할 수 없어 간소화
  return { alarms: alarmState.pendingAlarms };
}

messaging.onBackgroundMessage((payload) => {
  console.log('[firebase-messaging-sw.js] Received background message ', payload);
  
  // 즉시 알림 표시
  self.registration.showNotification(payload.notification.title, {
    body: payload.notification.body,
    requireInteraction: false
  });
  
  // 알림 상태 업데이트
  if (!alarmState.pendingAlarms.some(alarm => 
    alarm.messageId === (payload.data?.messageId || payload.messageId)
  )) {
    const messageId = payload.data?.messageId || 
                     payload.messageId || 
                     Date.now().toString() + Math.random().toString(36).substr(2, 9);
    
    alarmState.pendingAlarms.push({
      ...payload,
      messageId
    });
    
    // 주기적 알림 시작
    startPeriodicNotifications();
    
    // 상태 저장 (선택적)
    storeAlarms();
  }
});

// 알림 클릭 핸들러
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  
  // 알림 데이터에서 URL 추출
  const url = event.notification.data?.url || '/alarm';
  
  // 클라이언트 창 열기/포커스
  event.waitUntil(
    clients.matchAll({type: 'window'}).then(clientList => {
      for (const client of clientList) {
        if (client.url.includes(self.location.origin) && 'focus' in client) {
          return client.focus();
        }
      }
      return clients.openWindow(url);
    })
  );
});