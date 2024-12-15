module.exports = {
  apps: [
    {
      // 캐시 서버 - 개발 환경
      name: "sync-server-dev",
      script: "./sync-server/index.js",
      instances: 1,
      exec_mode: "fork",
      watch: true,
      ignore_watch: ["node_modules", "public", "views", "logs/*.log", '.git'],
      max_memory_restart: '500M',
      log_file: "logs/dev.log",
      env_development: {
        NODE_ENV: "development"
      }
    },
    {
      // 메인 서버 - 개발 환경
      name: "web-server-dev",
      script: "./web-server.js",
      instances: 2,
      exec_mode: "cluster",
      watch: true,
      wait_ready: true,
      ignore_watch: ["node_modules", "public", "views", "logs/*.log", '.git'],
      max_memory_restart: '500M',
      log_file: "logs/dev.log",
      env_development: {
        NODE_ENV: "development"
      }
    },
    {
      // 캐시 서버 - 운영 환경
      name: "sync-server",
      script: "./sync-server/index.js",
      instances: 1,
      exec_mode: "fork",
      watch: false,
      max_memory_restart: '500M',
      env_production: {
        NODE_ENV: "production"
      }
    },
    {
      // 메인 서버 - 운영 환경
      name: "web-server",
      script: "./web-server.js",
      instances: "max",
      exec_mode: "cluster",
      watch: false,
      max_memory_restart: '500M',
      wait_ready: true,
      env_production: {
        NODE_ENV: "production"
      }
    }
  ]
};