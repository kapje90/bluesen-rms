const fs = require('fs');
const path = require('path');
const { spawn } = require('child_process');
const readline = require('readline');

const logger = require('../../../../logger');
const RmsRolesRepository = require('../../../core/repository/roles');

class LoggerSubscriptionManager {
  constructor() {
    this.subscribers = new Set();
    this.logBuffer = [];
    this.maxBufferSize = 1000;
    this.tailProcesses = new Map(); // 로그 파일별 tail 프로세스 관리
    this.logDirectory = path.join(process.cwd(), 'logs');
    this.activeLogFiles = new Set(); // 현재 모니터링 중인 로그 파일
  }

  /**
   * 로그 디렉토리를 감시하고 새 로그 파일을 모니터링합니다
   */
  watchLogDirectory() {
    // 로그 디렉토리가 없으면 생성
    if (!fs.existsSync(this.logDirectory)) {
      fs.mkdirSync(this.logDirectory, { recursive: true });
    }

    // 초기 로그 파일 스캔
    this.scanLogFiles();

    // 디렉토리 변경 감시
    fs.watch(this.logDirectory, (eventType, filename) => {
      if (eventType === 'rename' && filename && filename.endsWith('.log')) {
        // 새 로그 파일이 생성되면 모니터링 시작
        this.scanLogFiles();
      }
    });

    // 주기적으로 로그 파일 스캔 (파일 변경이 감지되지 않을 수 있으므로)
    setInterval(() => this.scanLogFiles(), 60000);
  }

  /**
   * 로그 디렉토리를 스캔하고 새 로그 파일을 모니터링합니다
   */
  scanLogFiles() {
    try {
      const files = fs.readdirSync(this.logDirectory);
      const logFiles = files.filter(file => file.endsWith('.log'));

      // 새 로그 파일 모니터링 시작
      logFiles.forEach(file => {
        const filePath = path.join(this.logDirectory, file);
        if (!this.activeLogFiles.has(filePath)) {
          this.startTailProcess(filePath);
          this.activeLogFiles.add(filePath);
        }
      });
    } catch (error) {
      logger.error('Failed to scan log directory:', error);
    }
  }

  /**
   * 특정 로그 파일을 tail로 모니터링합니다
   * @param {string} filePath 로그 파일 경로
   */
  startTailProcess(filePath) {
    try {
      // 이미 활성화된 tail 프로세스가 있으면 종료
      if (this.tailProcesses.has(filePath)) {
        this.stopTailProcess(filePath);
      }

      // 운영체제에 따라 적절한 tail 명령 사용
      const isWindows = process.platform === 'win32';
      let tailProcess;

      if (isWindows) {
        // Windows에서는 PowerShell Get-Content -Wait 사용
        tailProcess = spawn('powershell', [
          '-Command',
          `Get-Content -Path "${filePath}" -Wait -Tail 100`
        ]);
      } else {
        // Unix 기반 시스템에서는 tail -f 사용
        tailProcess = spawn('tail', ['-f', '-n', '100', filePath]);
      }

      // 프로세스 출력 처리
      const rl = readline.createInterface({
        input: tailProcess.stdout,
        crlfDelay: Infinity
      });

      rl.on('line', (line) => {
        try {
          // JSON 형식의 로그 파싱 시도
          let logEntry;
          try {
            logEntry = JSON.parse(line);
            
            // 필수 필드가 없으면 직접 생성
            if (!logEntry.timestamp) {
              logEntry.timestamp = new Date().toISOString();
            }
            if (!logEntry.level) {
              // 파일명으로 레벨 유추 (error 로그 파일인 경우)
              if (filePath.includes('error')) {
                logEntry.level = 'error';
              } else {
                logEntry.level = 'info';
              }
            }
          } catch (e) {
            // JSON이 아닌 경우 직접 로그 객체 생성
            logEntry = {
              level: filePath.includes('error') ? 'error' : 'info',
              message: line,
              timestamp: new Date().toISOString(),
              source: path.basename(filePath)
            };
          }

          // 로그 버퍼에 추가
          this.addLogToBuffer(logEntry);
          
          // 모든 구독자에게 로그 전송
          this.emitLogToSubscribers(logEntry);
        } catch (error) {
          logger.error('Log line processing failed:', error);
        }
      });

      // 에러 처리
      tailProcess.stderr.on('data', (data) => {
        logger.error(`Tail Process Error (${filePath}): ${data.toString()}`);
      });

      tailProcess.on('close', (code) => {
        this.activeLogFiles.delete(filePath);
        this.tailProcesses.delete(filePath);
      });

      // 프로세스 저장
      this.tailProcesses.set(filePath, tailProcess);
    } catch (error) {
      logger.error(`Fail to start the tail process (${filePath}):`, error);
    }
  }

  /**
   * tail 프로세스를 종료합니다
   * @param {string} filePath 로그 파일 경로
   */
  stopTailProcess(filePath) {
    const process = this.tailProcesses.get(filePath);
    if (process) {
      process.kill();
      this.tailProcesses.delete(filePath);
      this.activeLogFiles.delete(filePath);
    }
  }

  /**
   * 로그를 버퍼에 추가합니다
   * @param {Object} logEntry 로그 항목
   */
  addLogToBuffer(logEntry) {
    this.logBuffer.push(logEntry);
    
    // 버퍼 크기 제한
    if (this.logBuffer.length > this.maxBufferSize) {
      this.logBuffer.shift();
    }
  }

  /**
   * 
   * @param {import("socket.io").Socket} socket 
   */
  addSubscriber(socket) {
    this.subscribers.add(socket);
    
    // 구독자가 첫 번째로 추가되면 모니터링 시작
    if (this.subscribers.size === 1) {
      this.watchLogDirectory();
    }
    
    // 새 구독자에게 최근 로그 기록 전송
    socket.emit('log_history', this.logBuffer);
  }

  /**
   * 
   * @param {import("socket.io").Socket} socket 
   */
  removeSubscriber(socket) {
    this.subscribers.delete(socket);
    
    // 구독자가 없으면 모든 tail 프로세스 종료
    if (this.subscribers.size === 0) {
      this.stopAllTailProcesses();
    }
  }

  /**
   * 모든 tail 프로세스를 종료합니다
   */
  stopAllTailProcesses() {
    for (const [filePath, process] of this.tailProcesses.entries()) {
      process.kill();
    }
    this.tailProcesses.clear();
    this.activeLogFiles.clear();
  }

  /**
   * 모든 구독자에게 로그를 전송합니다
   * @param {Object} logEntry 로그 항목
   */
  emitLogToSubscribers(logEntry) {
    for (const socket of this.subscribers) {
      socket.emit('log_entry', logEntry);
    }
  }
}

const loggerSubscriptionManager = new LoggerSubscriptionManager();

/**
 * 
 * @param {import("socket.io").Socket} socket 
 */
const onLoggerSocket = (socket) => {
  socket.on('subscribe-logs', () => {
    if (socket.user.role !== RmsRolesRepository.nameToIdx["SUPER_ADMIN"]) {
      logger.error(`${socket.ip} - WS subscribe-logs-fail ${socket.user.founder} ${socket.user.id} ${socket.user.role}`);
      return;
    }

    logger.info(`${socket.ip} - WS subscribe-logs ${socket.user.founder} ${socket.user.id}`);
    loggerSubscriptionManager.addSubscriber(socket);
    
    socket.emit('subscription_success', {
      message: 'successfully subscribed to logger'
    });
  });
  
  socket.on('unsubscribe-logs', () => {
    logger.debug(`${socket.ip} - WS unsubscribe-logs ${socket.user.founder} ${socket.user.id}`);
    loggerSubscriptionManager.removeSubscriber(socket);
  });
  
  socket.on('disconnect', () => {
    loggerSubscriptionManager.removeSubscriber(socket);
  });
};

module.exports = {
  onLoggerSocket
};