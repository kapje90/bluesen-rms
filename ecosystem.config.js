// .env 파일 로드 (PM2에서 환경 변수 전달을 위해)
require('dotenv').config();

const config = require('./config');
const path = require('path');
const projectRoot = path.resolve(__dirname);

// .env 파일에서 환경 변수 가져오기
const envVars = {
  APP_PORT: process.env.APP_PORT,
  DB_HOST: process.env.DB_HOST,
  DB_USER: process.env.DB_USER,
  DB_PASSWORD: process.env.DB_PASSWORD,
  DB_CONNECTION_LIMIT: process.env.DB_CONNECTION_LIMIT,
  SYNC_SERVER_DB_CONNECTION_LIMIT: process.env.SYNC_SERVER_DB_CONNECTION_LIMIT,
  KEY: process.env.KEY,
  CERT: process.env.CERT,
  JWT_ACCESS_SECRET_KEY: process.env.JWT_ACCESS_SECRET_KEY,
  JWT_REFRESH_SECRET_KEY: process.env.JWT_REFRESH_SECRET_KEY,
  JWT_PERMISSION_SECRET_KEY: process.env.JWT_PERMISSION_SECRET_KEY,
  KAKAO_MAP_API_KEY: process.env.KAKAO_MAP_API_KEY,
  FAVICON_URL: process.env.FAVICON_URL,
  ONEM2M_URL: process.env.ONEM2M_URL,
  ONEM2M_PORT: process.env.ONEM2M_PORT,
  ONEM2M_CSEBASE: process.env.ONEM2M_CSEBASE,
  ONEM2M_AE_NAME: process.env.ONEM2M_AE_NAME,
  ONEM2M_APP_ID: process.env.ONEM2M_APP_ID,
  ONEM2M_MQTT_PROTOCOL: process.env.ONEM2M_MQTT_PROTOCOL,
  ONEM2M_MQTT_HOST: process.env.ONEM2M_MQTT_HOST,
  ONEM2M_MQTT_PORT: process.env.ONEM2M_MQTT_PORT,
  EMAIL_HOST: process.env.EMAIL_HOST,
  EMAIL_PORT: process.env.EMAIL_PORT,
  EMAIL_NAME: process.env.EMAIL_NAME,
  EMAIL_USER: process.env.EMAIL_USER,
  EMAIL_PASSWORD: process.env.EMAIL_PASSWORD,
  EMAIL_SECURE: process.env.EMAIL_SECURE,
};

module.exports = {
  apps: [
    {
      // 캐시 서버 - 개발 환경
      name: "sync-server-dev",
      script: path.join(projectRoot, "./sync-server/index.js"),
      instances: 1,
      exec_mode: "fork",
      watch: true,
      wait_ready: true,
      shutdown_with_message: true,
      kill_timeout: config.SYNC_SERVER_KILL_TIMEOUT,
      ignore_watch: ["node_modules", "public", "views", "logs/**/*", '.git', 'db/**/*', '*.md', '*.example'],
      max_memory_restart: `${config.SYNC_SERVER_MAX_MEMORY_RESTART_MEGA_BYTE}M`,
      out_file: "/dev/null",
      error_file: "/dev/null",
      env_development: {
        NODE_ENV: "development",
        PM2_SERVE_LOG_PATH: false,
      }
    },
    {
      // 메인 서버 - 개발 환경
      name: "web-server-dev",
      script: path.join(projectRoot, "./web-server.js"),
      instances: 2,
      exec_mode: "cluster",
      watch: true,
      wait_ready: true,
      ignore_watch: ["node_modules", "public", "views", "logs/**/*", '.git', 'db/**/*', '*.md', '*.example'],
      max_memory_restart: `${config.MAX_MEMORY_RESTART_MEGA_BYTE}M`,
      out_file: "/dev/null",
      error_file: "/dev/null",
      env_development: {
        NODE_ENV: "development",
        PM2_SERVE_LOG_PATH: false,
      }
    },
    {
      // 캐시 서버 - 운영 환경
      name: "sync-server",
      script: path.join(projectRoot, "./sync-server/index.js"),
      instances: 1,
      exec_mode: "fork",
      watch: false,
      shutdown_with_message: true,
      kill_timeout: config.SYNC_SERVER_KILL_TIMEOUT,
      max_memory_restart: `${config.SYNC_SERVER_MAX_MEMORY_RESTART_MEGA_BYTE}M`,
      wait_ready: true,
      env_production: {
        NODE_ENV: "production",
        PM2_SERVE_LOG_PATH: false,
        ...envVars, // .env 파일의 환경 변수 추가
      }
    },
    {
      // 메인 서버 - 운영 환경
      name: "web-server",
      script: path.join(projectRoot, "./web-server.js"),
      instances: 4, // CPU 코어 수 대신 고정값 사용 (예: 4개)
      exec_mode: "cluster",
      watch: false,
      max_memory_restart: `${config.MAX_MEMORY_RESTART_MEGA_BYTE}M`,
      wait_ready: false, // ready 신호 대기 비활성화 (클러스터 모드에서 문제 발생 가능)
      env_production: {
        NODE_ENV: "production",
        PM2_SERVE_LOG_PATH: false,
        ...envVars, // .env 파일의 환경 변수 추가
      }
    }
  ]
};