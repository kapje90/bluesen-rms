import "/js/common/firebase.mjs"
import { io } from "/plugins/socket.io@4.7.5/index.esm.min.js";
import { refreshToken } from "/js/common/authenticatedFetch.mjs";

// 유틸리티 함수
const formatDate = (isoString) => {
  return new Date(isoString).toLocaleString();
};

function showToast(message, duration = 3000) {
  const toast = document.getElementById('statusToast');
  const statusMessage = document.getElementById('statusMessage');
  statusMessage.textContent = message;
  toast.classList.remove('hidden');
  setTimeout(() => {
    toast.classList.add('hidden');
  }, duration);
}

// 로그 데이터 상태 관리
const logState = {
  logs: [],
  filters: {
    levels: {
      info: true,
      debug: true,
      warn: true,
      error: true
    },
    searchText: ''
  },
  maxLogCount: 100
};

// 차트 설정 및 초기화
const logLevelChart = new Chart(document.getElementById('logLevelChart'), {
  type: 'pie',
  data: {
    labels: ['정보', '디버그', '경고', '에러'],
    datasets: [{
      data: [0, 0, 0, 0],
      backgroundColor: [
        'rgb(59, 130, 246)',
        'rgb(16, 185, 129)',
        'rgb(245, 158, 11)',
        'rgb(239, 68, 68)'
      ]
    }]
  },
  options: {
    responsive: true,
    plugins: {
      legend: {
        position: 'right'
      }
    }
  }
});

const logTimeChart = new Chart(document.getElementById('logTimeChart'), {
  type: 'line',
  data: {
    labels: [],
    datasets: [
      {
        label: '로그 발생량',
        data: [],
        borderColor: 'rgb(59, 130, 246)',
        tension: 0.1,
        fill: false
      }
    ]
  },
  options: {
    responsive: true,
    scales: {
      y: {
        beginAtZero: true,
        ticks: {
          precision: 0
        }
      }
    }
  }
});

// Socket.io 초기화
const socket = io({ transports: ["websocket"] });
let isMonitoring = false;

// DOM 엘리먼트 참조
const toggleButton = document.getElementById('toggleLogging');
const clearLogsButton = document.getElementById('clearLogs');
const searchInput = document.getElementById('searchInput');
const maxLogCountSelect = document.getElementById('maxLogCount');
const logTableBody = document.getElementById('logTableBody');
const logLevelFilters = document.querySelectorAll('.log-filter');

// 이벤트 리스너 설정
toggleButton.addEventListener('click', () => {
  if (!isMonitoring) {
    socket.emit('subscribe-logs');
    toggleButton.textContent = '로그 모니터링 중지';
    toggleButton.classList.remove('bg-blue-500', 'hover:bg-blue-700');
    toggleButton.classList.add('bg-red-500', 'hover:bg-red-700');
  } else {
    socket.emit('unsubscribe-logs');
    toggleButton.textContent = '로그 모니터링 시작';
    toggleButton.classList.remove('bg-red-500', 'hover:bg-red-700');
    toggleButton.classList.add('bg-blue-500', 'hover:bg-blue-700');
  }
  isMonitoring = !isMonitoring;
});

clearLogsButton.addEventListener('click', () => {
  logState.logs = [];
  updateLogTable();
  updateCharts();
});

searchInput.addEventListener('input', (e) => {
  logState.filters.searchText = e.target.value.toLowerCase();
  updateLogTable();
});

maxLogCountSelect.addEventListener('change', (e) => {
  logState.maxLogCount = parseInt(e.target.value);
  updateLogTable();
});

logLevelFilters.forEach(filter => {
  filter.addEventListener('change', (e) => {
    const level = e.target.dataset.level;
    logState.filters.levels[level] = e.target.checked;
    updateLogTable();
    updateCharts();
  });
});

// 로그 표시 및 필터링 함수
function filterLogs() {
  return logState.logs.filter(log => {
    // 레벨 필터링
    if (!logState.filters.levels[log.level]) {
      return false;
    }
    
    // 텍스트 검색 필터링
    if (logState.filters.searchText && 
        !log.message.toLowerCase().includes(logState.filters.searchText)) {
      return false;
    }
    
    return true;
  });
}

function updateLogTable() {
  const filteredLogs = filterLogs().slice(-logState.maxLogCount);
  
  // 테이블 업데이트
  logTableBody.innerHTML = '';
  
  filteredLogs.forEach(log => {
    const row = document.createElement('tr');
    
    // 로그 레벨에 따른 스타일 설정
    let levelColor = 'text-blue-500';
    switch (log.level) {
      case 'debug': levelColor = 'text-green-500'; break;
      case 'warn': levelColor = 'text-yellow-500'; break;
      case 'error': levelColor = 'text-red-500'; break;
    }
    
    row.innerHTML = `
      <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">${formatDate(log.timestamp)}</td>
      <td class="px-6 py-4 whitespace-nowrap text-sm ${levelColor} font-medium">${log.level}</td>
      <td class="px-6 py-4 whitespace-nowrap text-sm text-gray-500">${log.pm_id}:${log.process_id}</td>
      <td class="px-6 py-4 text-sm text-gray-900 font-mono">${
        log.message
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;")
      }</td>
    `;
    
    logTableBody.appendChild(row);
  });
  
  // 맨 아래로 스크롤
  const logContainer = document.getElementById('logContainer');
  logContainer.scrollTop = logContainer.scrollHeight;
  
  // 마지막 업데이트 시간 표시
  if (filteredLogs.length > 0) {
    document.getElementById('lastUpdate').textContent = 
      `마지막 업데이트: ${formatDate(filteredLogs[filteredLogs.length - 1].timestamp)}`;
  }
}

function updateCharts() {
  // 로그 레벨 차트 업데이트
  const levelCounts = {
    info: 0,
    debug: 0,
    warn: 0,
    error: 0
  };
  
  logState.logs.forEach(log => {
    if (levelCounts.hasOwnProperty(log.level)) {
      levelCounts[log.level]++;
    }
  });
  
  logLevelChart.data.datasets[0].data = [
    levelCounts.info,
    levelCounts.debug,
    levelCounts.warn, 
    levelCounts.error
  ];
  logLevelChart.update();
  
  // 시간별 로그 발생량 차트 업데이트
  const timeData = {};
  const now = new Date();
  
  // 지난 10분간의 로그 집계
  for (let i = 9; i >= 0; i--) {
    const time = new Date(now - i * 60000);
    const timeKey = time.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    timeData[timeKey] = 0;
  }
  
  logState.logs.forEach(log => {
    const logTime = new Date(log.timestamp);
    // 최근 10분 이내의 로그만 계산
    if ((now - logTime) <= 600000) {
      const timeKey = logTime.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      if (timeData.hasOwnProperty(timeKey)) {
        timeData[timeKey]++;
      }
    }
  });
  
  logTimeChart.data.labels = Object.keys(timeData);
  logTimeChart.data.datasets[0].data = Object.values(timeData);
  logTimeChart.update();
}

// Socket.io 이벤트 핸들러
socket.on('connect', () => {
  showToast('서버에 연결되었습니다');
});

socket.on('disconnect', () => {
  showToast('서버와 연결이 끊어졌습니다');
  isMonitoring = false;
  toggleButton.textContent = '로그 모니터링 시작';
  toggleButton.classList.remove('bg-red-500', 'hover:bg-red-700');
  toggleButton.classList.add('bg-blue-500', 'hover:bg-blue-700');
});

socket.on("connect_error", async (error) => {
  if (error.message === 'VALID_TOKEN_REQUIRED') {
    Object
      .entries(sessionStorage)
      .filter(([key]) => key.startsWith('socket.io/'))
      .forEach(([key]) => {
        window.sessionStorage.removeItem(key);
      });

    for (let retry = 0; retry < 3; retry++) {
      try {
        await refreshToken();
        console.log('Socket 통신 인증 재생성 성공');
        socket.connect();
        break;
      }
      catch (error) {
        console.error('Socket 통신 인증 재생성 실패', error);
      }
    }
  } else {
    console.error(`Socket 연결 오류:`, error.message);
  }
});

socket.on('subscription_success', (data) => {
  showToast(data.message);
});

socket.on('log_history', (logs) => {
  // 로그 형식 표준화 (파일 기반 로그 처리)
  logState.logs = Object.values(logs).map(log => {
    return {
      level: log.level || 'info',
      message: typeof log.message === 'object' ? JSON.stringify(log.message) : log.message,
      timestamp: log.timestamp || new Date().toISOString(),
      pm_id: log.pm_id || log.source || 'unknown',
      process_id: log.process_id || '-'
    };
  });
  updateLogTable();
  updateCharts();
});

socket.on('log_entry', (log) => {
  logState.logs.push(log);
  
  // 로그 수가 너무 많으면 오래된 로그 제거
  if (logState.logs.length > 5000) {
    logState.logs = logState.logs.slice(-4000);
  }
  
  updateLogTable();
  updateCharts();
});