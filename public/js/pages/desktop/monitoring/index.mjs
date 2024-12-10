import "/js/common/firebase.mjs"
import { io } from "/plugins/socket.io@4.7.5/index.esm.min.js";
import { refreshToken } from "/js/common/authenticatedFetch.mjs";

const formatBytes = (bytes) => {
  const gb = bytes / (1024 * 1024 * 1024);
  return gb.toFixed(2);
};

const formatDate = (isoString) => {
  return new Date(isoString).toLocaleTimeString();
};

const commonChartConfig = {
  type: 'line',
  options: {
    responsive: true,
    animation: false,
    plugins: {
      legend: { display: false }
    },
    scales: {
      y: {
        beginAtZero: true,
        max: 100
      }
    }
  }
};

const cpuChart = new Chart(document.getElementById('cpuChart'), {
  ...commonChartConfig,
  data: {
    labels: [],
    datasets: [{
      label: 'CPU Usage %',
      data: [],
      borderColor: 'rgb(59, 130, 246)',
      tension: 0.1
    }]
  }
});

const memoryChart = new Chart(document.getElementById('memoryChart'), {
  ...commonChartConfig,
  data: {
    labels: [],
    datasets: [{
      label: 'Memory Usage %',
      data: [],
      borderColor: 'rgb(16, 185, 129)',
      tension: 0.1
    }]
  }
});

const socket = io({ transports: ["websocket"] });
let isMonitoring = false;

function showToast(message, duration = 3000) {
  const toast = document.getElementById('statusToast');
  const statusMessage = document.getElementById('statusMessage');
  statusMessage.textContent = message;
  toast.classList.remove('hidden');
  setTimeout(() => {
    toast.classList.add('hidden');
  }, duration);
}

const toggleButton = document.getElementById('toggleMonitoring');
toggleButton.addEventListener('click', () => {
  if (!isMonitoring) {
    socket.emit('subscribe-monitoring');
    toggleButton.textContent = 'Stop Monitoring';
    toggleButton.classList.remove('bg-blue-500', 'hover:bg-blue-700');
    toggleButton.classList.add('bg-red-500', 'hover:bg-red-700');
  } else {
    socket.emit('unsubscribe-monitoring');
    toggleButton.textContent = 'Start Monitoring';
    toggleButton.classList.remove('bg-red-500', 'hover:bg-red-700');
    toggleButton.classList.add('bg-blue-500', 'hover:bg-blue-700');
  }
  isMonitoring = !isMonitoring;
});

function updateCPUCores(coreDetails) {
  const cpuCoresElement = document.getElementById('cpuCores');
  cpuCoresElement.innerHTML = coreDetails.map(core => `<div class="p-3 bg-gray-50 rounded">
<div class="text-sm font-medium">Core ${core.coreId}</div>
<div class="text-lg font-bold ${core.usagePercentage > 50 ? 'text-red-500' : 'text-blue-500'}">
${core.usagePercentage.toFixed(1)}%</div></div>`).join('');
}

function updateDiskMounts(disks) {
  const diskMountsElement = document.getElementById('diskMounts');
  diskMountsElement.innerHTML = disks.map(disk => `<div class="p-4 bg-gray-50 rounded">
<div class="flex justify-between items-center mb-2">
<span class="font-medium">${disk.mountPoint}</span>
<span class="text-sm text-gray-500">${disk.filesystem}</span>
</div><div class="w-full bg-gray-200 rounded-full h-2.5">
<div class="bg-purple-600 h-2.5 rounded-full" style="width: ${disk.usedPercentage}%"></div>
</div><div class="flex justify-between text-sm mt-2">
<span>Used: ${formatBytes(disk.used)} GB</span>
<span>Total: ${formatBytes(disk.total)} GB</span></div></div>`).join('');
}

// Socket event handlers
socket.on('connect', () => {
  showToast('Connected to server');
});

socket.on('disconnect', () => {
  showToast('Disconnected from server');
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
        console.log('Socket communication authentication regeneration successful');
        socket.connect();
        break;
      }
      catch (error) {
        console.error('Socket communication authentication regeneration failure', error);
      }
    }
  } else {
    console.error(`Socket Connection error:`, error.message);
  }
});

socket.on('subscription_success', (data) => {
  showToast(data.message);
});

socket.on('metrics', (metrics) => {
  // Update timestamp
  document.getElementById('lastUpdate').textContent =
    `Last Update: ${formatDate(metrics.timestamp)}`;

  // Update main metrics
  document.getElementById('cpuUsage').textContent =
    `${metrics.cpu.usagePercentage.toFixed(1)}%`;
  document.getElementById('activeCores').textContent =
    metrics.cpu.coreDetails.length;

  const memoryUsagePercent = (metrics.memory.usedMemory / metrics.memory.totalMemory) * 100;
  document.getElementById('memoryUsage').textContent =
    `${memoryUsagePercent.toFixed(1)}%`;
  document.getElementById('memoryUsedGB').textContent =
    formatBytes(metrics.memory.usedMemory);

  // Find root partition
  const rootDisk = metrics.disk.find(d => d.mountPoint === '/');
  if (rootDisk) {
    document.getElementById('diskUsage').textContent =
      `${rootDisk.usedPercentage}%`;
    document.getElementById('diskFreeGB').textContent =
      formatBytes(rootDisk.available);
  }

  // Update load averages
  document.getElementById('loadAverage1').textContent =
    metrics.loadAverage.load1min.toFixed(2);
  document.getElementById('loadAverage5').textContent =
    metrics.loadAverage.load5min.toFixed(2);
  document.getElementById('loadAverage15').textContent =
    metrics.loadAverage.load15min.toFixed(2);

  // Update charts
  const timestamp = formatDate(metrics.timestamp);

  // Update CPU chart
  cpuChart.data.labels.push(timestamp);
  cpuChart.data.datasets[0].data.push(metrics.cpu.usagePercentage);
  if (cpuChart.data.labels.length > 20) {
    cpuChart.data.labels.shift();
    cpuChart.data.datasets[0].data.shift();
  }
  cpuChart.update();

  // Update Memory chart
  memoryChart.data.labels.push(timestamp);
  memoryChart.data.datasets[0].data.push(memoryUsagePercent);
  if (memoryChart.data.labels.length > 20) {
    memoryChart.data.labels.shift();
    memoryChart.data.datasets[0].data.shift();
  }
  memoryChart.update();

  // Update detailed views
  updateCPUCores(metrics.cpu.coreDetails);
  updateDiskMounts(metrics.disk);
});

socket.on('metrics_error', (error) => {
  showToast(`Error: ${error.message}`, 5000);
});
