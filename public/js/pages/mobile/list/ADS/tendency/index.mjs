import {
  socket,
  TargetDataType,
  getMobileDeviceSrnByUrl,
  parseDt,
} from "/js/common/socketClient.mjs";
import "/js/common/firebase.mjs";
import { openFailPop } from '/js/include/mobile/fail-pop.mjs';

// 시간값 저장을 위한 Set 추가
const timeSet = new Set();
const dataContainer = document.getElementById('data-container');
const dataList = JSON.parse(dataContainer.getAttribute('data'));
dataList.sort((a, b) => new Date(a.lt) - new Date(b.lt));

const status = {
  onLableClick: false,
};

const ctx = document.getElementById('myChart').getContext('2d');

const defaultHidden = false;

const linePlugin = {
  id: 'linePlugin',
  beforeDraw: (chart) => {
    if (chart.tooltip._active && chart.tooltip._active.length) {
      const ctx = chart.ctx;
      const activePoint = chart.tooltip._active[0]; // 활성화된 툴팁 포인트
      const x = activePoint.element.x; // 활성화된 x좌표
      const topY = chart.scales.y.top; // y축 상단
      const bottomY = chart.scales.y.bottom; // y축 하단

      // 선 스타일 설정
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(x, topY); // 상단에서 시작
      ctx.lineTo(x, bottomY); // 하단까지 그리기
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#344A9A'; // 선 색상
      ctx.stroke();
      ctx.restore();
    }
  }
};

Chart.defaults.borderColor = '#8F9CCB';
Chart.defaults.color = '#D9E9FF';
const myChart = new Chart(ctx, {
  type: 'line',  // 차트 유형
  data: {
    labels: [],
    datasets: [
      {
        label: '잔류염소',
        data: [],
        borderColor: '#D22C01',
        backgroundColor: '#D22C01',
        borderWidth: 1.5,
        pointRadius: 0,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
      },
      {
        label: '탁도',
        data: [],
        borderColor: '#4ED402',
        backgroundColor: '#4ED402',
        borderWidth: 1.5,
        pointRadius: 0,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
      },
      {
        label: '수소이온',
        data: [],
        borderColor: '#0090FF',
        backgroundColor: '#0090FF',
        borderWidth: 1.5,
        pointRadius: 0,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
      },
      {
        label: '전기전도도',
        data: [],
        borderColor: '#F37635',
        backgroundColor: '#F37635',
        borderWidth: 1.5,
        pointRadius: 0,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
      },
      {
        label: '수온',
        data: [],
        borderColor: '#B953FF',
        backgroundColor: '#B953FF',
        borderWidth: 1.5,
        pointRadius: 0,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
      },
      {
        label: '유량',
        data: [],
        borderColor: '#01BACF',
        backgroundColor: '#01BACF',
        borderWidth: 1.5,
        pointRadius: 0,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
      },
      {
        label: '개도율',
        data: [],
        borderColor: '#93B290',
        backgroundColor: '#93B290',
        borderWidth: 1.5,
        pointRadius: 0,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
      },
      {
        label: '내부온도',
        data: [],
        borderColor: '#EA02EE',
        backgroundColor: '#EA02EE',
        borderWidth: 1.5,
        pointRadius: 0,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
      }
    ]
  },
  options: {
    interaction: {
      responsive: false,
      intersect: false,
      mode: 'nearest',
      axis: 'x',
    },
    plugins: {
      legend: {
        display: false  // 레이블 숨기기
      },
      tooltip: {
        enabled: true, // 툴팁을 활성화
        borderWidth: 1,
        borderColor: 'rgba(255,255,255,0.5)',
        backgroundColor: 'rgba(0,0,0,0.7)',
        padding: 8,
        bodySpacing: 5,
        titleColor: '#8F9CCB',
        usePointStyle: true,
        pointStyle: 'circle',
        boxPadding: 3,
        boxWidth: 10,
        boxHeight: 10,
        bodyColor: '#FFF',
        callbacks: {
          label: (tooltipItem) => {
            // datasetIndex에 따라 각 버튼의 값을 변경
            const datasetIndex = tooltipItem.datasetIndex; // 데이터셋 인덱스
            const value = tooltipItem.raw; // 데이터 값

            // 각 버튼의 값을 datasetIndex에 맞춰 업데이트
            if (datasetIndex === 0) {
              document.querySelector('button[key=i5_cl_val] .val').innerText = value;
            } else if (datasetIndex === 1) {
              document.querySelector('button[key=i5_tu_val] .val').innerText = value;
            } else if (datasetIndex === 2) {
              document.querySelector('button[key=i5_ph_val] .val').innerText = value;
            } else if (datasetIndex === 3) {
              document.querySelector('button[key=i5_ec_val] .val').innerText = value;
            } else if (datasetIndex === 4) {
              document.querySelector('button[key=i5_water_temp_val] .val').innerText = value;
            } else if (datasetIndex === 5) {
              document.querySelector('button[key=flowmeter_inst_val] .val').innerText = value;
            } else if (datasetIndex === 6) {
              document.querySelector('button[key=evalve_openrate_val] .val').innerText = value;
            } else if (datasetIndex === 7) {
              document.querySelector('button[key=ctrlbox_temp_val] .val').innerText = value;
            }

            status.onLableClick = true;

            // 툴팁의 내용 커스터마이징하여 반환
            return `${tooltipItem.dataset.label} [${tooltipItem.raw}]`;
          }
        }
      },
      // zoom: {
      //   pan: {
      //     enabled: true,
      //     mode: 'xy',
      //     threshold: 5,
      //   },
      //   zoom: {
      //     wheel: {
      //       enabled: true
      //     },
      //     pinch: {
      //       enabled: true
      //     },
      //     mode: 'xy',
      //   },
      // }
    },
    scales: {
      x: {
        beginAtZero: true,
        scaleLineColor: 'red',
        grid: {
          color: 'rgba(255,255,255,0.1)',
        },
        ticks: {
          font: {
            size: 13,
          },
        },

      },
      y: {
        beginAtZero: true,  // y축 0부터 시작
        grid: {
          color: 'rgba(255,255,255,0.1)',
        },
        ticks: {
          font: {
            size: 13
          },
        },
      },
    },
  },
  plugins: [linePlugin]
});

const btnLabelUpdate = () => {
  if (status.onLableClick) return;

  const i5_cl_val = myChart.data.datasets[0].data;
  const i5_tu_val = myChart.data.datasets[1].data;
  const i5_ph_val = myChart.data.datasets[2].data;
  const i5_ec_val = myChart.data.datasets[3].data;
  const i5_water_temp_val = myChart.data.datasets[4].data;
  const flowmeter_inst_val = myChart.data.datasets[5].data;
  const evalve_openrate_val = myChart.data.datasets[6].data;
  const ctrlbox_temp_val = myChart.data.datasets[7].data;
  if (i5_cl_val.length)
    document.querySelector('button[key=i5_cl_val] .val').innerText = i5_cl_val[i5_cl_val.length - 1];
  if (i5_tu_val.length)
    document.querySelector('button[key=i5_tu_val] .val').innerText = i5_tu_val[i5_tu_val.length - 1];
  if (i5_ph_val.length)
    document.querySelector('button[key=i5_ph_val] .val').innerText = i5_ph_val[i5_ph_val.length - 1];
  if (i5_ec_val.length)
    document.querySelector('button[key=i5_ec_val] .val').innerText = i5_ec_val[i5_ec_val.length - 1];
  if (i5_water_temp_val.length)
    document.querySelector('button[key=i5_water_temp_val] .val').innerText = i5_water_temp_val[i5_water_temp_val.length - 1];
  if (flowmeter_inst_val.length)
    document.querySelector('button[key=flowmeter_inst_val] .val').innerText = flowmeter_inst_val[flowmeter_inst_val.length - 1];
  if (evalve_openrate_val.length)
    document.querySelector('button[key=evalve_openrate_val] .val').innerText = evalve_openrate_val[evalve_openrate_val.length - 1];
  if (ctrlbox_temp_val.length)
    document.querySelector('button[key=ctrlbox_temp_val] .val').innerText = ctrlbox_temp_val[ctrlbox_temp_val.length - 1];
};

const btnEventGenerator = (index) => {
  return (e) => {
    const chlorineDataset = myChart.data.datasets[index];
    chlorineDataset.hidden = !chlorineDataset.hidden;
    chlorineDataset.hidden ? e.currentTarget.classList.remove('active') : e.currentTarget.classList.add('active');
    myChart.update();
  };
};

document.querySelector('button[key=i5_cl_val]').addEventListener('click', btnEventGenerator(0));
document.querySelector('button[key=i5_tu_val]').addEventListener('click', btnEventGenerator(1));
document.querySelector('button[key=i5_ph_val]').addEventListener('click', btnEventGenerator(2));
document.querySelector('button[key=i5_ec_val]').addEventListener('click', btnEventGenerator(3));
document.querySelector('button[key=i5_water_temp_val]').addEventListener('click', btnEventGenerator(4));
document.querySelector('button[key=flowmeter_inst_val]').addEventListener('click', btnEventGenerator(5));
document.querySelector('button[key=evalve_openrate_val]').addEventListener('click', btnEventGenerator(6));
document.querySelector('button[key=ctrlbox_temp_val]').addEventListener('click', btnEventGenerator(7));

const srn = getMobileDeviceSrnByUrl();

const tdType = [
  TargetDataType.ADS.AI
];

// 장치 구독
socket.on("connect", () => {
  socket.emit("subToDevice", { srn, tdType });
});

// 요청에 대한 응답: 성공
socket.on("success", (data) => {
  if (data.event === 'subToDevice') {
    socket.emit("requestData", { srn, tdType });

  }
  console.log('socket response succes', data);
});

// 요청에 대한 응답: 실패
socket.on("error", (data) => {
  console.error("socket response error", data.code);
});

const formatTimeWithContext = (date) => {
  const now = new Date();
  const targetDate = new Date(date);

  const hours = targetDate.getHours();
  const minutes = targetDate.getMinutes();
  const seconds = targetDate.getSeconds();
  const timeStr = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  // 같은 날짜면 시간만
  if (targetDate.toDateString() === now.toDateString()) {
    return timeStr;
  }

  // 같은 달이면 일자-시간
  if (targetDate.getFullYear() === now.getFullYear() && 
      targetDate.getMonth() === now.getMonth()) {
    return `${targetDate.getDate()}일 ${timeStr}`;
  }

  // 같은 해면 월-일-시간
  if (targetDate.getFullYear() === now.getFullYear()) {
    return `${targetDate.getMonth() + 1}월 ${targetDate.getDate()}일 ${timeStr}`;
  }

  // 다른 해면 전체 표시
  return `${targetDate.getFullYear()}년 ${targetDate.getMonth() + 1}월 ${targetDate.getDate()}일 ${timeStr}`;
};

/**
   * 
   * @param {Object} data 
   * @param {number} data.i5_ph_val
   * @param {number} data.i5_cl_val
   * @param {number} data.i5_tu_val
   * @param {number} data.i5_ec_val
   * @param {number} data.i5_water_temp_val
   * @param {number} data.flowmeter_inst_val
   * @param {number} data.flowmeter_accum_val
   * @param {number} data.evalve_openrate_val
   * @param {number} data.pipe_pressure_val
   * @param {number} data.ctrlbox_temp_val
   * @param {number} data.driving_emission_val
   * @param {string} dt
   */
const updateAnalogAdsData = (data, dt) => {
  const parsedDt = parseDt(dt);
  const timeISOString = parsedDt.toISOString();

  if(data === null) {
    openFailPop('장치로부터 잘못된 형식의 아날로그 입력을 수신 받아 표시할 수 없는 데이터가 존재합니다.')
    return false;
  }

  const now = new Date();
  if (parsedDt < now.setDate(now.getDate() - 1)) return;

  const timeLabel = formatTimeWithDayBoundary(parsedDt);

  if (timeSet.has(timeISOString)) {
    console.log('Duplicate time data received:', timeISOString);
    return; // 중복된 시간값이면 함수 종료
  }

  timeSet.add(timeISOString);

  // 새로운 데이터 추가
  myChart.data.labels.push(timeLabel);
  myChart.data.datasets[0].data.push(data.i5_cl_val);
  myChart.data.datasets[1].data.push(data.i5_tu_val);
  myChart.data.datasets[2].data.push(data.i5_ph_val);
  myChart.data.datasets[3].data.push(data.i5_ec_val);
  myChart.data.datasets[4].data.push(data.i5_water_temp_val);
  myChart.data.datasets[5].data.push(data.flowmeter_inst_val);
  myChart.data.datasets[6].data.push(data.evalve_openrate_val);
  myChart.data.datasets[7].data.push(data.ctrlbox_temp_val);

  myChart.update();

  // 데이터 포인트가 MAX_DATA_POINTS를 초과하면 가장 오래된 데이터 제거
  // const MAX_POINTS = 2000;
  // if (timeSet.size > MAX_POINTS) {
  //   const oldestTime = myChart.data.labels[0];
  //   timeSet.delete(oldestTime);
  //   myChart.data.labels.shift();
  //   myChart.data.datasets.forEach(dataset => dataset.data.shift());
  // }
};

// 구독된 장치에서 새로운 데이터 수신
socket.on("deviceData", (data) => {
  if (data.event === TargetDataType.ADS.AI) {
    updateAnalogAdsData(data.data, data.dt);
    btnLabelUpdate();
  }
  else {
    if (!data.localEvent)
      console.error('Receipt of device data in an unexpected format :', data);
  }
});

document.querySelectorAll('#contents .info_area button.box').forEach(ele => {
  defaultHidden ? ele.classList.remove('active') : ele.classList.add('active');
});

for (const data of dataList) {
  const timeLabel = formatTimeWithContext(new Date(data.lt));

  if (timeSet.has(data.lt)) {
    console.log('Duplicate time data received:', data.lt);
  }
  else {
    timeSet.add(data.lt);

    myChart.data.labels.push(timeLabel);
    myChart.data.datasets[0].data.push(data.data.i5_cl_val);
    myChart.data.datasets[1].data.push(data.data.i5_tu_val);
    myChart.data.datasets[2].data.push(data.data.i5_ph_val);
    myChart.data.datasets[3].data.push(data.data.i5_ec_val);
    myChart.data.datasets[4].data.push(data.data.i5_water_temp_val);
    myChart.data.datasets[5].data.push(data.data.flowmeter_inst_val);
    myChart.data.datasets[6].data.push(data.data.evalve_openrate_val);
    myChart.data.datasets[7].data.push(data.data.ctrlbox_temp_val);
  }
}

myChart.update();
btnLabelUpdate();