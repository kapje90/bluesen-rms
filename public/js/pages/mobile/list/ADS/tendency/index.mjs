import {
  socket,
  TargetDataType,
  getMobileDeviceSrnByUrl,
  parseDt,
} from "/js/common/socketClient.mjs";
import "/js/common/firebase.mjs";
import { authenticatedFetch } from '/js/common/authenticatedFetch.mjs';
import { openFailPop } from '/js/include/mobile/fail-pop.mjs';

const srn = getMobileDeviceSrnByUrl();

// 시간값 저장을 위한 Set 추가
const timeSet = new Set();
const dataContainer = document.getElementById('data-container');
const dataList = JSON.parse(dataContainer.getAttribute('data'));
dataList.sort((a, b) => new Date(a.lt) - new Date(b.lt));

const now = new Date();
const chartState = {
  currentRange: {
    start: new Date(new Date(now).setDate(now.getDate() - 2)),
    end: now,
    limitRange: {
      start: new Date(2024, 0, 1),
      end: null
    }
  },
  isLoading: false,
  lastReceivedTime: null
};

async function fetchChartData(start, end) {
  if (start < chartState.currentRange.limitRange.start) {
    console.log('데이터 조회 기간 제한을 초과했습니다.');
    return [];
  }

  try {
    const url = `/api/devices/ADS/${srn}/AI?start=${start.toISOString()}&end=${end.toISOString()}`;
    const response = await authenticatedFetch(url);
    const result = await response.json();

    if(result.data) {
      chartState.currentRange.limitRange.start = new Date(result.data.limitRange.start);
      chartState.currentRange.limitRange.end = new Date(result.data.limitRange.end);
      if (result.data.data?.length) {
        // 데이터 조회 가능한 가장 과거 날짜 업데이트
        console.log(result.data.limitRange)
        return result.data.data;
      }
    }
    
    return [];
  } catch (error) {
    console.error('데이터 조회 실패:', error);
    return [];
  }
}


const status = {
  onLableClick: false,
};

const myChartEle = document.getElementById('myChart');
const ctx = myChartEle.getContext('2d');
myChartEle.addEventListener('touchstart', e => e.stopPropagation());
myChartEle.addEventListener('touchmove', e => e.stopPropagation());
myChartEle.addEventListener('touchend', e => e.stopPropagation());
myChartEle.addEventListener('touchcancel', e => e.stopPropagation());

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
          },
          title: (context) => {
            return formatTimeWithContext(new Date(context[0].label));
          }
        }
      },
      zoom: {
        pan: {
          enabled: true,
          mode: 'x',
          threshold: 5,
          onPanComplete: async (ctx) => {
            if (chartState.isLoading) return;

            const chart = ctx.chart;
            const { min } = chart.scales.x;
            const minDate = new Date(chartState.currentRange.start);
            minDate.setDate(minDate.getDate() - 2);

            if (min === 0) {
              try {
                chartState.isLoading = true;

                // 로딩 상태 표시
                chart.data.datasets.forEach(dataset => {
                  dataset.borderColor = dataset.backgroundColor + '80';
                });
                chart.update('none');

                // 새로운 데이터 가져오기
                const newData = await fetchChartData(
                  minDate,
                  chartState.currentRange.start
                );

                if (newData.length) {
                  // 시간순 정렬
                  newData.sort((a, b) => new Date(a.lt) - new Date(b.lt));

                  // 새 데이터 추가
                  let updated = false;
                  for (const data of newData) {
                    if (addDataToChart(data)) {
                      updated = true;
                    }
                  }

                  if (updated) {
                    // 데이터 범위 업데이트
                    chartState.currentRange.start = minDate;
                  }
                }
              } catch (error) {
                console.error('과거 데이터 로드 실패:', error);
              } finally {
                // 차트 스타일 복구
                chart.data.datasets.forEach((dataset, index) => {
                  dataset.borderColor = dataset.backgroundColor;
                });
                chart.update();
                chartState.isLoading = false;
              }
            }
            return true;
          }
        },
        zoom: {
          drag: {
            enabled: true
          },
          wheel: {
            enabled: true
          },
          pinch: {
            enabled: true
          },
          mode: 'x',
          scaleMode: 'x',
        },
        // limits: {
        //   x: {
        //     minRange: 1000 * 60 * 60 * 24 * 1,
        //   }
        // }
      }
    },
    scales: {
      x: {
        scaleLineColor: 'red',
        grid: {
          color: 'rgba(255,255,255,0.1)',
        },
        ticks: {
          font: {
            size: 13,
          },
          callback: (value, index, values) => formatTimeWithContext(myChart.data.labels[value]),
        },
      },
      y: {
        beginAtZero: true,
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
  return [`${String(targetDate.getFullYear()).slice(2)}년 ${targetDate.getMonth() + 1}월 ${targetDate.getDate()}일`, `${timeStr}`];
};

const parseTimeWithContext = (timeStr) => {
  const now = new Date();
  const result = new Date(now);

  const patterns = {
    fullDate: /(\d{4})년\s*(\d{1,2})월\s*(\d{1,2})일\s*(\d{1,2}):(\d{2}):(\d{2})/,
    monthDay: /(\d{1,2})월\s*(\d{1,2})일\s*(\d{1,2}):(\d{2}):(\d{2})/,
    dayOnly: /(\d{1,2})일\s*(\d{1,2}):(\d{2}):(\d{2})/,
    timeOnly: /(\d{1,2}):(\d{2}):(\d{2})/
  };

  let match;

  // 전체 날짜 (YYYY년 MM월 DD일 HH:MM:SS)
  if ((match = patterns.fullDate.exec(timeStr)) !== null) {
    return new Date(
      parseInt(match[1]), // 년
      parseInt(match[2]) - 1, // 월 (0-based)
      parseInt(match[3]), // 일
      parseInt(match[4]), // 시
      parseInt(match[5]), // 분
      parseInt(match[6])  // 초
    );
  }

  // 월-일-시간 (MM월 DD일 HH:MM:SS)
  if ((match = patterns.monthDay.exec(timeStr)) !== null) {
    result.setMonth(parseInt(match[1]) - 1);
    result.setDate(parseInt(match[2]));
    result.setHours(parseInt(match[3]), parseInt(match[4]), parseInt(match[5]), 0);
    return result;
  }

  // 일-시간 (DD일 HH:MM:SS)
  if ((match = patterns.dayOnly.exec(timeStr)) !== null) {
    result.setDate(parseInt(match[1]));
    result.setHours(parseInt(match[2]), parseInt(match[3]), parseInt(match[4]), 0);
    return result;
  }

  // 시간만 (HH:MM:SS)
  if ((match = patterns.timeOnly.exec(timeStr)) !== null) {
    result.setHours(parseInt(match[1]), parseInt(match[2]), parseInt(match[3]), 0);
    return result;
  }

  return result; // 매칭되는 패턴이 없으면 현재 시간 반환
};

const addDataToChart = (newData, isRealtime = false) => {
  const timestamp = new Date(newData.lt || newData.dt).getTime();

  // 이미 존재하는 데이터인지 확인
  if (timeSet.has(timestamp)) {
    return false;
  }

  // 실시간 데이터의 경우, 현재 차트의 마지막 데이터보다 이전 데이터면 무시
  if (isRealtime && chartState.lastReceivedTime && timestamp < chartState.lastReceivedTime) {
    return false;
  }

  const data = newData.data || newData;

  // 데이터를 적절한 위치에 삽입
  const insertIndex = myChart.data.labels.findIndex(label => {
    const labelTime = new Date(label).getTime();
    return labelTime > timestamp;
  });

  if (insertIndex === -1) {
    myChart.data.labels.push(new Date(timestamp));
    myChart.data.datasets[0].data.push(data.i5_cl_val);
    myChart.data.datasets[1].data.push(data.i5_tu_val);
    myChart.data.datasets[2].data.push(data.i5_ph_val);
    myChart.data.datasets[3].data.push(data.i5_ec_val);
    myChart.data.datasets[4].data.push(data.i5_water_temp_val);
    myChart.data.datasets[5].data.push(data.flowmeter_inst_val);
    myChart.data.datasets[6].data.push(data.evalve_openrate_val);
    myChart.data.datasets[7].data.push(data.ctrlbox_temp_val);
  } else {
    myChart.data.labels.splice(insertIndex, 0, new Date(timestamp));
    myChart.data.datasets[0].data.splice(insertIndex, 0, data.i5_cl_val);
    myChart.data.datasets[1].data.splice(insertIndex, 0, data.i5_tu_val);
    myChart.data.datasets[2].data.splice(insertIndex, 0, data.i5_ph_val);
    myChart.data.datasets[3].data.splice(insertIndex, 0, data.i5_ec_val);
    myChart.data.datasets[4].data.splice(insertIndex, 0, data.i5_water_temp_val);
    myChart.data.datasets[5].data.splice(insertIndex, 0, data.flowmeter_inst_val);
    myChart.data.datasets[6].data.splice(insertIndex, 0, data.evalve_openrate_val);
    myChart.data.datasets[7].data.splice(insertIndex, 0, data.ctrlbox_temp_val);
  }

  timeSet.add(timestamp);
  chartState.lastReceivedTime = Math.max(chartState.lastReceivedTime || timestamp, timestamp);
  return true;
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

  if (data === null) {
    openFailPop('장치로부터 잘못된 형식의 아날로그 입력을 수신 받아 표시할 수 없는 데이터가 존재합니다.');
    return false;
  }

  const now = new Date();
  if (parsedDt < now.setDate(now.getDate() - 1)) return false;

  if (addDataToChart({ data, lt: parsedDt.toISOString() }, true)) {
    myChart.update();
    btnLabelUpdate();

    return true;
  }

  return false;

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

try {
  // 초기 데이터 로드
  let initialData = await fetchChartData(
    chartState.currentRange.start,
    chartState.currentRange.end
  );
  console.log(chartState)
  // 데이터가 없고 API 응답에 limitRange가 있는 경우
  if (!initialData.length && chartState.currentRange.limitRange.end) {
    try {
      const endDate = new Date(chartState.currentRange.limitRange.end);
      const startDate = new Date(endDate);
      startDate.setDate(endDate.getDate() - 2); // 이전 2일간의 데이터

      initialData = await fetchChartData(startDate, endDate);
      
      // 마지막 데이터 범위로 조회 성공시 차트 상태 업데이트
      if (initialData.length) {
        chartState.currentRange.start = startDate;
        chartState.currentRange.end = endDate;
      }
    } catch (retryError) {
      console.warn('마지막 데이터 범위 조회 실패:', retryError);
    }
  }

  if (initialData.length) {
    initialData.sort((a, b) => new Date(a.dt) - new Date(b.dt));

    let updated = false;
    for (const data of initialData) {
      if (addDataToChart(data)) {
        updated = true;
      }
    }

    if (updated) {
      myChart.update();
      btnLabelUpdate();
    }
  }
} catch (error) {
  console.error('차트 초기화 실패:', error);
  openFailPop('데이터 로드 중 오류가 발생했습니다.');
}

// for (const data of dataList) {
//   const timeLabel = formatTimeWithContext(new Date(data.lt));

//   if (timeSet.has(data.lt)) {
//     console.log('Duplicate time data received:', data.lt);
//   }
//   else {
//     timeSet.add(data.lt);

//     myChart.data.labels.push(timeLabel);
//     myChart.data.datasets[0].data.push(data.data.i5_cl_val);
//     myChart.data.datasets[1].data.push(data.data.i5_tu_val);
//     myChart.data.datasets[2].data.push(data.data.i5_ph_val);
//     myChart.data.datasets[3].data.push(data.data.i5_ec_val);
//     myChart.data.datasets[4].data.push(data.data.i5_water_temp_val);
//     myChart.data.datasets[5].data.push(data.data.flowmeter_inst_val);
//     myChart.data.datasets[6].data.push(data.data.evalve_openrate_val);
//     myChart.data.datasets[7].data.push(data.data.ctrlbox_temp_val);
//   }
// }

// myChart.update();
// btnLabelUpdate();