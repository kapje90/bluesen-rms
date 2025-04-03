const config = require('./config');
const path = require('path');
const projectRoot = path.resolve(__dirname);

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
      }
    },
    {
      // 메인 서버 - 운영 환경
      name: "web-server",
      script: path.join(projectRoot, "./web-server.js"),
      instances: "max",
      exec_mode: "cluster",
      watch: false,
      max_memory_restart: `${config.MAX_MEMORY_RESTART_MEGA_BYTE}M`,
      wait_ready: true,
      env_production: {
        NODE_ENV: "production",
        PM2_SERVE_LOG_PATH: false,
      }
    }
  ]
};