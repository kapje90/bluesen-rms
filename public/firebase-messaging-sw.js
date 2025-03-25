importScripts('https://www.gstatic.com/firebasejs/10.13.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.13.1/firebase-messaging-compat.js');

const firebaseConfig = JSON.parse(`{{FIREBASE_WEB_CONFIG}}`);

firebase.initializeApp(firebaseConfig);
const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  console.log('[firebase-messaging-sw.js] Received background message ', payload);
  
  self.registration.showNotification(payload.notification.title, {
    body: payload.notification.body,
    requireInteraction: false
  });
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  
  let targetUrl = '/alarm';
  
  if (event.notification.data && event.notification.data.url) {
    targetUrl = event.notification.data.url;
  }
  
  if (event.notification.data && event.notification.data.FCM_MSG) {
    const fcmData = event.notification.data.FCM_MSG.data;
    if (fcmData && fcmData.url) {
      targetUrl = fcmData.url;
    }
  }
  
  event.waitUntil(
    clients.matchAll({
      type: 'window',
      includeUncontrolled: true
    }).then(clientList => {
      for (const client of clientList) {
        if (client.url.startsWith(self.location.origin) && 'focus' in client) {
          return client.navigate(targetUrl).then(client => client.focus());
        }
      }
      return clients.openWindow(targetUrl);
    })
  );
});