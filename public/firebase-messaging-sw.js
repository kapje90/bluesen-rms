importScripts('https://www.gstatic.com/firebasejs/10.13.1/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.13.1/firebase-messaging-compat.js');

const firebaseConfig = JSON.parse(`{{FIREBASE_WEB_CONFIG}}`);

firebase.initializeApp(firebaseConfig);
const messaging = firebase.messaging();

// const alarmChannel = new BroadcastChannel('alarm-channel');

messaging.onBackgroundMessage((payload) => {
  console.log('[firebase-messaging-sw.js] Received background message ', payload);

  // if (payload.data && payload.data.sound) {
  //   alarmChannel.postMessage({
  //     type: 'START_ALARM',
  //     soundUrl: payload.data.sound
  //   });
  // }
});