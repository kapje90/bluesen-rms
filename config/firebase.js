const firebase = require('firebase-admin');
const path = require('path');
const fs = require('fs').promises;

const serviceAccount = require('../firebase.admin.sdk.json');
const webSdk = require('../firebase.web.sdk');

firebase.initializeApp({
  credential: firebase.credential.cert(serviceAccount)
});

const loadAndProcessFile = async (filename, replacements) => {
  const publicPath = path.join(__dirname, '..', 'public');
  const filePath = path.join(publicPath, filename);
  
  try {
    let content = await fs.readFile(filePath, 'utf-8');
    
    for (const [pattern, value] of replacements) {
      content = content.replace(pattern, JSON.stringify(value));
    }
    
    return content;
  } catch (error) {
    require('../logger').error(`Error loading file ${filename}:`, error);
    throw error;
  }
};

const fileConfigs = {
  firebase_messaging_sw_js: {
    path: '/firebase-messaging-sw.js',
    replacements: [
      [/{{FIREBASE_WEB_CONFIG}}/g, webSdk.firebaseConfig]
    ]
  },
  js_common_firebase_mjs: {
    path: '/js/common/firebase.mjs',
    replacements: [
      [/{{FIREBASE_WEB_CONFIG}}/g, webSdk.firebaseConfig],
      [/{{VAPID_KEY}}/g, webSdk.vapidKey]
    ]
  }
};

const file = new Proxy({}, {
  get: async (target, prop) => {
    if (prop in target) {
      return target[prop];
    }

    if (!(prop in fileConfigs)) {
      return undefined;
    }

    const config = fileConfigs[prop];
    
    try {
      target[prop] = await loadAndProcessFile(
        config.path,
        config.replacements
      );
      return target[prop];
    } catch (error) {
      return undefined;
    }
  }
});

module.exports = {
  firebase,
  file
};