const url = process.env.ONEM2M_URL;
const port = process.env.ONEM2M_PORT || 7579;
const csebase = process.env.ONEM2M_CSEBASE || "Mobius";
const aeRn = process.env.ONEM2M_AE_NAME || "bluesen-rms";
const api = process.env.ONEM2M_APP_ID || "brighten.co.kr";

if (!url) throw new Error('Please set "ONEM2M_URL" in your environment variables.');


const mqtt = {
  protocol: process.env.ONEM2M_MQTT_PROTOCOL,
  host: process.env.ONEM2M_MQTT_HOST,
  port: process.env.ONEM2M_MQTT_PORT,
  clean: true,
  qos: 2
};

if (!mqtt.host) throw new Error('Please set "ONEM2M_MQTT_PROTOCOL" in your environment variables.');
if (!mqtt.port) throw new Error('Please set "ONEM2M_MQTT_HOST" in your environment variables.');
if (!mqtt.protocol) throw new Error('Please set "ONEM2M_MQTT_PORT" in your environment variables.');

module.exports = {
  url,
  port,
  csebase,
  aeRn,
  api,
  mqtt,
};