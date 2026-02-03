import {
  socket,
  TargetDataType,
  getMobileDeviceSrnByUrl,
  parseDt,
} from "/js/common/socketClient.mjs";
import "/js/common/firebase.mjs";
import "/js/common/customSelect.mjs";
import { authenticatedFetch } from '/js/common/authenticatedFetch.mjs';
import { openFailPop } from '/js/include/mobile/fail-pop.mjs';

const srn = getMobileDeviceSrnByUrl();

// DI 데이터 캐시 (유량 표시용) - 데스크탑 버전과 동일
const DI_CACHE = {};

// 시간값 저장을 위한 Set 추가
const timeSet = new Set();

const BEFORE_DAY = 1;
const NOW = new Date();
const DEFAULT_START_DATE = new Date(new Date(NOW).setDate(NOW.getDate() - BEFORE_DAY))
DEFAULT_START_DATE.setHours(0, 0, 0, 0);

const chartState = {
  currentRange: {
    start: DEFAULT_START_DATE,
    end: NOW,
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
    // return [];
    start = chartState.currentRange.limitRange.start;
  }

  try {
    const url = `/api/devices/SWF/${srn}/AI?start=${start.toISOString()}&end=${end.toISOString()}`;
    const response = await authenticatedFetch(url);
    const result = await response.json();

    if (result.data) {
      chartState.currentRange.limitRange.start = new Date(result.data.limitRange.start);
      chartState.currentRange.limitRange.end = new Date(result.data.limitRange.end);
      if (result.data.data?.length) {
        // 데이터 조회 가능한 가장 과거 날짜 업데이트
        return result.data.data;
      }
    }

    return [];
  } catch (error) {
    console.error('데이터 조회 실패:', error);
    return [];
  }
}

// 데이터 타입별 최소/최대값 추적
const dataRanges = {
  i5_cl_val: { min: Infinity, max: -Infinity },
  i5_tu_val: { min: Infinity, max: -Infinity },
  i5_ph_val: { min: Infinity, max: -Infinity },
  i5_ec_val: { min: Infinity, max: -Infinity },
  i5_water_temp_val: { min: Infinity, max: -Infinity },
  flowmeter_inst_val: { min: Infinity, max: -Infinity },
  disinfection_ct: { min: Infinity, max: -Infinity },
  food_poison_index: { min: Infinity, max: -Infinity },
  daily_cold_water_amount: { min: Infinity, max: -Infinity },
  daily_hot_water_amount: { min: Infinity, max: -Infinity },
  daily_saved_carbon_amount: { min: Infinity, max: -Infinity },
  daily_user_count: { min: Infinity, max: -Infinity },
};

// MinMax 정규화 함수
const minMaxNormalize = (value, min, max) => {
  if (min === max) return 0;
  return (value - min) / (max - min);
};

// 데이터 범위 업데이트
const updateDataRanges = (data) => {
  Object.keys(dataRanges).forEach(key => {
    if (typeof data[key] === 'number') {
      dataRanges[key].min = Math.min(dataRanges[key].min, data[key]);
      dataRanges[key].max = Math.max(dataRanges[key].max, data[key]);
    }
  });
};

// 모든 데이터 재정규화
const renormalizeAllData = () => {
  if (!myChart.originalData || !myChart.originalData.length) return;

  myChart.data.datasets.forEach((dataset, index) => {
    const key = Object.keys(dataRanges)[index];
    if (key !== undefined) {
      const { min, max } = dataRanges[key];

      dataset.data = myChart.originalData.map(data =>
        minMaxNormalize(data[key], min, max)
      );
    }
  });
};

const dateFrontEle = document.querySelector('div[key=date-front]');
const dateBackEle = document.querySelector('div[key=date-back]');
const getMinMaxLabels = () => {
  const xScale = myChart.scales['x'];

  const min = xScale.min;
  const max = xScale.max;

  return {
    minLabel: myChart.data.labels[min],
    maxLabel: myChart.data.labels[max],
  };
};
const updateDataRangeText = () => {
  const dToS = (d) => {
    const year = String(d.getFullYear()).slice(2, 4);
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const date = String(d.getDate()).padStart(2, '0');
    const hours = String(d.getHours()).padStart(2, '0');
    const minutes = String(d.getMinutes()).padStart(2, '0');
    const seconds = String(d.getSeconds()).padStart(2, '0');

    return `${year}/${month}/${date} ${hours}:${minutes}:${seconds}`;
  };
  const { minLabel, maxLabel } = getMinMaxLabels();
  const frontDate = new Date(minLabel);
  const backDate = new Date(maxLabel);

  dateFrontEle.textContent = dToS(frontDate);
  dateBackEle.textContent = dToS(backDate);
};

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
        pointRadius: 1,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
        spanGaps: true,
      },
      {
        label: '탁도',
        data: [],
        borderColor: '#4ED402',
        backgroundColor: '#4ED402',
        borderWidth: 1.5,
        pointRadius: 1,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
        spanGaps: true,
      },
      {
        label: '수소이온',
        data: [],
        borderColor: '#0090FF',
        backgroundColor: '#0090FF',
        borderWidth: 1.5,
        pointRadius: 1,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
        spanGaps: true,
      },
      {
        label: '전기전도도',
        data: [],
        borderColor: '#F37635',
        backgroundColor: '#F37635',
        borderWidth: 1.5,
        pointRadius: 1,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
        spanGaps: true,
      },
      {
        label: '수온',
        data: [],
        borderColor: '#B953FF',
        backgroundColor: '#B953FF',
        borderWidth: 1.5,
        pointRadius: 1,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
        spanGaps: true,
      },
      {
        label: '유량',
        data: [],
        borderColor: '#01BACF',
        backgroundColor: '#01BACF',
        borderWidth: 1.5,
        pointRadius: 1,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
        spanGaps: true,
      },
      {
        label: '소독능',
        data: [],
        borderColor: '#93b290',
        backgroundColor: '#93b290',
        borderWidth: 1.5,
        pointRadius: 1,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
        spanGaps: true,
      },
      {
        label: '식중독',
        data: [],
        borderColor: '#ca02cd',
        backgroundColor: '#ca02cd',
        borderWidth: 1.5,
        pointRadius: 1,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
        spanGaps: true,
      },
      {
        label: '냉수 음용량',
        data: [],
        borderColor: '#f3cb12',
        backgroundColor: '#f3cb12',
        borderWidth: 1.5,
        pointRadius: 1,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
        spanGaps: true,
      },
      {
        label: '온수 음용량',
        data: [],
        borderColor: '#b65959',
        backgroundColor: '#b65959',
        borderWidth: 1.5,
        pointRadius: 1,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
        spanGaps: true,
      },
      {
        label: '절감 탄소량',
        data: [],
        borderColor: '#1a50bc',
        backgroundColor: '#1a50bc',
        borderWidth: 1.5,
        pointRadius: 1,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
        spanGaps: true,
      },
      {
        label: '이용자 수',
        data: [],
        borderColor: '#0d4e08',
        backgroundColor: '#0d4e08',
        borderWidth: 1.5,
        pointRadius: 1,
        pointHoverRadius: 3,
        fill: false,
        hidden: defaultHidden,
        spanGaps: true,
      },
    ]
  },
  options: {
    spanGaps: true,
    normalized: true,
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
            const originalData = myChart.originalData[tooltipItem.dataIndex];
            let value = ''
            if (tooltipItem.datasetIndex === 0) value = originalData.i5_cl_val;
            if (tooltipItem.datasetIndex === 1) value = originalData.i5_tu_val;
            if (tooltipItem.datasetIndex === 2) value = originalData.i5_ph_val;
            if (tooltipItem.datasetIndex === 3) value = originalData.i5_ec_val;
            if (tooltipItem.datasetIndex === 4) {
              // 수온: 필드명 매핑 처리 (데스크탑 버전과 동일)
              value = originalData.i5_watertemp_val !== undefined ? originalData.i5_watertemp_val : originalData.i5_water_temp_val;
            }
            if (tooltipItem.datasetIndex === 5) {
              // 유량: flowmeter_inst_val 사용 (없으면 undefined)
              value = originalData.flowmeter_inst_val;
            }
            if (tooltipItem.datasetIndex === 6) value = originalData.disinfection_ct;
            if (tooltipItem.datasetIndex === 7) value = originalData.food_poison_index;
            if (tooltipItem.datasetIndex === 8) value = originalData.daily_cold_water_amount;
            if (tooltipItem.datasetIndex === 9) value = originalData.daily_hot_water_amount;
            if (tooltipItem.datasetIndex === 10) value = originalData.daily_saved_carbon_amount;
            if (tooltipItem.datasetIndex === 11) value = originalData.daily_user_count;

            // 버튼 값 업데이트
            const buttons = {
              0: 'i5_cl_val',
              1: 'i5_tu_val',
              2: 'i5_ph_val',
              3: 'i5_ec_val',
              4: 'i5_water_temp_val',
              5: 'flowmeter_inst_val',
              6: 'disinfection_ct',
              7: 'food_poison_index',
              8: 'daily_cold_water_amount',
              9: 'daily_hot_water_amount',
              10: 'daily_saved_carbon_amount',
              11: 'daily_user_count',
            };

            document.querySelector(`button[key=${buttons[tooltipItem.datasetIndex]}] .val`).innerText = value;
            status.onLableClick = true;

            return `${tooltipItem.dataset.label} [${value}]`;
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
          onPan: (ctx) => updateDataRangeText(),
          onPanStart: (ctx) => updateDataRangeText(),
          onPanComplete: async (ctx) => {
            if (chartState.isLoading) return;

            const chart = ctx.chart;
            const { min } = chart.scales.x;
            const minDate = new Date(chartState.currentRange.start);

            if (min === 0) {
              await updateChartTimeRange(minDate);
              myChart.update();
            }

            updateDataRangeText();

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
          onZoom: (ctx) => updateDataRangeText(),
          onZoomStart: (ctx) => updateDataRangeText(),
          onZoomComplete: (ctx) => updateDataRangeText(),

        },
        limits: {
          x: {
            minRange: 3,
          }
        }
      },
    },
    scales: {
      x: {
        scaleLineColor: 'red',
        grid: {
          color: 'rgba(255,255,255,0.1)',
        },
        ticks: {
          maxTicksLimit: 3,
          font: {
            size: 13,
          },
          callback: (value, index, values) => myChart.data.labels.length ? formatTimeWithContext(myChart.data.labels[value]) : '',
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

const updateChartTimeRange = async (end) => {
  if (chartState.isLoading) return false;
  chartState.isLoading = true;

  // 로딩 상태 표시
  myChart.data.datasets.forEach(dataset => {
    dataset.borderColor = dataset.backgroundColor + '80';
  });
  myChart.update('none');

  const start = getDateByPeriod(end, currentSelectedPeriod);

  if (start < chartState.currentRange.start) {
    const minDate = new Date(start);
    minDate.setDate(minDate.getDate() - BEFORE_DAY);
    minDate.setHours(0, 0, 0, 0);

    try {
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
          myChart.update();
        }
      }
    } catch (error) {
      console.error('과거 데이터 로드 실패:', error);
      return false;
    } finally {

    }
  }

  renormalizeAllData();

  // 차트 스타일 복구
  myChart.data.datasets.forEach((dataset, index) => {
    dataset.borderColor = dataset.backgroundColor;
  });
  chartState.isLoading = false;
  return true;
};

const btnLabelUpdate = () => {
  if (status.onLableClick) return;
  if (myChart.originalData && myChart.originalData.length) {
    document.querySelector('button[key=i5_cl_val] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].i5_cl_val;
    document.querySelector('button[key=i5_tu_val] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].i5_tu_val;
    document.querySelector('button[key=i5_ph_val] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].i5_ph_val;
    document.querySelector('button[key=i5_ec_val] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].i5_ec_val;
    // 수온: 필드명 매핑 처리 (데스크탑 버전과 동일)
    const lastData = myChart.originalData[myChart.originalData.length - 1];
    const waterTempVal = lastData.i5_watertemp_val !== undefined ? lastData.i5_watertemp_val : lastData.i5_water_temp_val;
    const waterTempElement = document.querySelector('button[key=i5_water_temp_val] .val');
    if (waterTempElement) {
      if (waterTempVal !== undefined && waterTempVal !== null && !isNaN(waterTempVal)) {
        waterTempElement.innerText = waterTempVal.toFixed(2);
      } else {
        waterTempElement.innerText = '--';
      }
    }
    
    // 유량: i5_sample_water_stts 사용 (데스크탑 버전과 동일)
    const flowmeterElement = document.querySelector('button[key=flowmeter_inst_val] .val');
    if (flowmeterElement) {
      // 먼저 왼쪽 수질 탭의 유량 값을 확인
      const leftFlowElement = document.querySelector('[key="i5_sample_water_stts"].cnter_text');
      if (leftFlowElement && leftFlowElement.textContent && leftFlowElement.textContent !== '--') {
        // 왼쪽에 표시된 값과 동일하게 표시
        flowmeterElement.innerText = leftFlowElement.textContent;
      } else {
        // 왼쪽에 값이 없으면 DI_CACHE에서 확인
        if (DI_CACHE.i5_sample_water_stts !== undefined && DI_CACHE.i5_sample_water_stts !== null) {
          if (DI_CACHE.i5_sample_water_stts === 1 || DI_CACHE.i5_sample_water_stts === true) {
            flowmeterElement.innerText = 'Normal Flow';
          } else {
            flowmeterElement.innerText = 'Check Flow';
          }
        } else {
          // 차트 데이터에서 flowmeter_inst_val 확인
          if (lastData && lastData.flowmeter_inst_val !== undefined && lastData.flowmeter_inst_val !== null) {
            flowmeterElement.innerText = lastData.flowmeter_inst_val.toFixed(1);
          } else {
            flowmeterElement.innerText = '--';
          }
        }
      }
    }
    document.querySelector('button[key=disinfection_ct] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].disinfection_ct;
    document.querySelector('button[key=food_poison_index] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].food_poison_index;
    document.querySelector('button[key=daily_cold_water_amount] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].daily_cold_water_amount;
    document.querySelector('button[key=daily_hot_water_amount] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].daily_hot_water_amount;
    document.querySelector('button[key=daily_saved_carbon_amount] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].daily_saved_carbon_amount;
    document.querySelector('button[key=daily_user_count] .val').innerText =
      myChart.originalData[myChart.originalData.length - 1].daily_user_count;
  }

  // const i5_cl_val = myChart.data.datasets[0].data;
  // const i5_tu_val = myChart.data.datasets[1].data;
  // const i5_ph_val = myChart.data.datasets[2].data;
  // const i5_ec_val = myChart.data.datasets[3].data;
  // const i5_water_temp_val = myChart.data.datasets[4].data;
  // const flowmeter_inst_val = myChart.data.datasets[5].data;
  // const evalve_openrate_val = myChart.data.datasets[6].data;
  // const ctrlbox_temp_val = myChart.data.datasets[7].data;
  // if (i5_cl_val.length)
  //   document.querySelector('button[key=i5_cl_val] .val').innerText = i5_cl_val[i5_cl_val.length - 1];
  // if (i5_tu_val.length)
  //   document.querySelector('button[key=i5_tu_val] .val').innerText = i5_tu_val[i5_tu_val.length - 1];
  // if (i5_ph_val.length)
  //   document.querySelector('button[key=i5_ph_val] .val').innerText = i5_ph_val[i5_ph_val.length - 1];
  // if (i5_ec_val.length)
  //   document.querySelector('button[key=i5_ec_val] .val').innerText = i5_ec_val[i5_ec_val.length - 1];
  // if (i5_water_temp_val.length)
  //   document.querySelector('button[key=i5_water_temp_val] .val').innerText = i5_water_temp_val[i5_water_temp_val.length - 1];
  // if (flowmeter_inst_val.length)
  //   document.querySelector('button[key=flowmeter_inst_val] .val').innerText = flowmeter_inst_val[flowmeter_inst_val.length - 1];
  // if (evalve_openrate_val.length)
  //   document.querySelector('button[key=evalve_openrate_val] .val').innerText = evalve_openrate_val[evalve_openrate_val.length - 1];
  // if (ctrlbox_temp_val.length)
  //   document.querySelector('button[key=ctrlbox_temp_val] .val').innerText = ctrlbox_temp_val[ctrlbox_temp_val.length - 1];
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
document.querySelector('button[key=disinfection_ct]').addEventListener('click', btnEventGenerator(6));
document.querySelector('button[key=food_poison_index]').addEventListener('click', btnEventGenerator(7));
document.querySelector('button[key=daily_cold_water_amount]').addEventListener('click', btnEventGenerator(8));
document.querySelector('button[key=daily_hot_water_amount]').addEventListener('click', btnEventGenerator(9));
document.querySelector('button[key=daily_saved_carbon_amount]').addEventListener('click', btnEventGenerator(10));
document.querySelector('button[key=daily_user_count]').addEventListener('click', btnEventGenerator(11));


const tdType = [
  TargetDataType.SWF.AI,
  TargetDataType.SWF.DI  // 유량 표시를 위해 DI 구독 추가 (데스크탑 버전과 동일)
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
  return `${String(date.getFullYear()).slice(-2)}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
};

const addDataToChart = (newData, isRealtime = false) => {
  const timestamp = new Date(newData.lt || newData.dt).getTime();

  if (timeSet.has(timestamp)) {
    return false;
  }

  if (isRealtime && chartState.lastReceivedTime && timestamp < chartState.lastReceivedTime) {
    return false;
  }

  const data = newData.data || newData;
  
  // SWF 장치 필드명 매핑: i5_watertemp_val -> i5_water_temp_val (데스크탑 버전과 동일)
  if (data.i5_watertemp_val !== undefined && data.i5_water_temp_val === undefined) {
    data.i5_water_temp_val = data.i5_watertemp_val;
  }

  // 원본 데이터 저장
  myChart.originalData = myChart.originalData || [];
  const insertIndex = myChart.data.labels.findIndex(label => {
    const labelTime = new Date(label).getTime();
    return labelTime > timestamp;
  });

  if (insertIndex === -1) {
    myChart.originalData.push(data);
  } else {
    myChart.originalData.splice(insertIndex, 0, data);
  }

  // 데이터 범위 업데이트
  updateDataRanges(data);

  // 라벨 업데이트
  if (insertIndex === -1) {
    myChart.data.labels.push(new Date(timestamp));
  } else {
    myChart.data.labels.splice(insertIndex, 0, new Date(timestamp));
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
const updateAnalogSWFData = (data, dt) => {
  const parsedDt = parseDt(dt);

  if (data === null) {
    openFailPop('장치로부터 잘못된 형식의 아날로그 입력을 수신 받아 표시할 수 없는 데이터가 존재합니다.');
    return false;
  }

  const now = new Date();
  if (parsedDt < now.setDate(now.getDate() - 1)) return false;

  if (addDataToChart({ data, lt: parsedDt.toISOString() }, true)) {
    // 모든 데이터 재정규화
    renormalizeAllData();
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
  if (data.event === TargetDataType.SWF.AI) {
    updateAnalogSWFData(data.data, data.dt);
    btnLabelUpdate();
  }
  else if (data.event === TargetDataType.SWF.DI) {
    // DI 데이터 캐시 업데이트 (유량 표시용) - 데스크탑 버전과 동일
    if (data.data) {
      Object.assign(DI_CACHE, data.data);
      btnLabelUpdate(); // 유량 값 업데이트를 위해 호출
    }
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

  // 데이터가 없고 API 응답에 limitRange가 있는 경우
  if (!initialData.length && chartState.currentRange.limitRange.end) {
    try {
      const endDate = new Date(chartState.currentRange.limitRange.end);
      const startDate = new Date(endDate);
      startDate.setDate(endDate.getDate() - BEFORE_DAY); // 이전 2일간의 데이터
      startDate.setHours(0, 0, 0, 0);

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
      renormalizeAllData();
      myChart.update();
      btnLabelUpdate();
    }
  }
} catch (error) {
  console.error('차트 초기화 실패:', error);
  openFailPop('데이터 로드 중 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터에 문의해 주세요.');
}

const dataRangeLeftBtn = document.querySelector('.status_area .btn.left');
const dataRangeRightBtn = document.querySelector('.status_area .btn.right');

dataRangeLeftBtn.addEventListener('click', async (e) => {
  const { minLabel, maxLabel } = getMinMaxLabels();
  let start = new Date(minLabel);
  let end = new Date(maxLabel);

  start = getDateByPeriod(start, currentSelectedPeriod);
  end = getDateByPeriod(end, currentSelectedPeriod);

  if (end < chartState.currentRange.limitRange.start) return;
  if (start < chartState.currentRange.limitRange.start)
    start = chartState.currentRange.limitRange.start;
  await updateChartTimeRange(end);
  let startIndex = myChart.data.labels.findIndex(label => {
    const labelTime = new Date(label).getTime();
    return labelTime >= start;
  });
  let endIndex = myChart.data.labels.findIndex(label => {
    const labelTime = new Date(label).getTime();
    return labelTime > end;
  });
  startIndex = startIndex === -1 ? 0 : startIndex;
  endIndex = endIndex === -1 ? myChart.data.labels.length - 1 : endIndex;

  myChart.options.scales.x = {
    ...myChart.options.scales.x,
    min: startIndex,
    max: endIndex,
  };
  myChart.update();
  updateDataRangeText();
});
dataRangeRightBtn.addEventListener('click', async (e) => {
  const { minLabel, maxLabel } = getMinMaxLabels();
  let start = new Date(minLabel);
  let end = new Date(maxLabel);

  start = getDateByPeriod(start, currentSelectedPeriod, -1);
  end = getDateByPeriod(end, currentSelectedPeriod, -1);

  if (start > chartState.currentRange.limitRange.end) return;
  if (end > chartState.currentRange.limitRange.end)
    end = chartState.currentRange.limitRange.end;
  await updateChartTimeRange(end);
  let startIndex = myChart.data.labels.findIndex(label => {
    const labelTime = new Date(label).getTime();
    return labelTime >= start;
  });
  let endIndex = myChart.data.labels.findIndex(label => {
    const labelTime = new Date(label).getTime();
    return labelTime > end;
  });
  startIndex = startIndex === -1 ? 0 : startIndex;
  endIndex = endIndex === -1 ? myChart.data.labels.length - 1 : endIndex;

  myChart.options.scales.x = {
    ...myChart.options.scales.x,
    min: startIndex,
    max: endIndex,
  };
  myChart.update();
  updateDataRangeText();
});

const getDateByPeriod = (date, period, direction = 1) => {
  if (!date || !(date instanceof Date)) {
    date = new Date(date);
    if (isNaN(date)) date = new Date();
  }

  if (!period || typeof period !== 'object') {
    period = { days: 1 };
  }

  const dateCopy = new Date(date);

  if ('months' in period) {
    dateCopy.setMonth(date.getMonth() - (direction * period.months));
  }

  if ('days' in period) {
    dateCopy.setDate(date.getDate() - (direction * period.days));
  }

  dateCopy.setHours(0, 0, 0, 0);

  return dateCopy;
};

let currentSelectedPeriod = null;
const dataSelectButtonList = document.querySelectorAll('.page_name.data_tendency .select_btn .btn');
dataSelectButtonList.forEach(btn => {
  const period = {};
  const btnText = btn.textContent;

  if (btnText.endsWith('개월')) {
    const valueTxt = btnText.replace('개월', '');
    const value = isNaN(valueTxt) ? 1 : parseInt(valueTxt);
    period.months = value;
  }
  else if (btnText.endsWith('일')) {
    const valueTxt = btnText.replace('일', '');
    const value = isNaN(valueTxt) ? 1 : parseInt(valueTxt);
    period.days = value;
  }
  else period.days = 1;

  if (btn.classList.contains('active')) {
    currentSelectedPeriod = period;
  }

  btn.addEventListener('click', async (e) => {
    dataSelectButtonList.forEach(b => b.classList.remove('active'));
    btn.classList.add('active');

    currentSelectedPeriod = period;

    const { maxLabel } = getMinMaxLabels();
    let end = new Date(maxLabel);
    const start = getDateByPeriod(end, currentSelectedPeriod);

    await updateChartTimeRange(new Date(end));
    let startIndex = myChart.data.labels.findIndex(label => {
      const labelTime = new Date(label).getTime();
      return labelTime >= start;
    });
    let endIndex = myChart.data.labels.findIndex(label => {
      const labelTime = new Date(label).getTime();
      return labelTime > end;
    });
    startIndex = startIndex === -1 ? 0 : startIndex;
    endIndex = endIndex === -1 ? myChart.data.labels.length - 1 : endIndex;

    myChart.options.scales.x = {
      ...myChart.options.scales.x,
      min: startIndex,
      max: endIndex,
    };

    myChart.update();
    updateDataRangeText();
  });
});
// const dataSelectButton = document.querySelector('.page_name.data_tendency .select_btn .btn.active');
// dataSelectButton.click();
const downloadBtn = document.querySelector('.page_name.data_tendency .select_btn .download_style');
downloadBtn.addEventListener('click', async (e) => {
  const { minLabel, maxLabel } = getMinMaxLabels();
  const start = new Date(minLabel);
  const end = new Date(maxLabel);
  if (isNaN(start) || isNaN(end) || start >= end) {
    openFailPop('다운로드 가능한 데이터가 현재 존재하지 않습니다. 잠시 후 다시 시도해 주세요.');
    return;
  }
  if (!await openFailPop('장치 데이터 목록을 다운로드하시겠습니까?', true)) return;

  const startQuery = start.toISOString();
  const endQuery = end.toISOString();
  const url = `/api/devices/SWF/${srn}/AIDI?mode=download&format=xlsx&start=${startQuery}&end=${endQuery}`;
  const method = 'GET';

  authenticatedFetch(url, {
    method,
  })
    .then(async (response) => {
      if (!response.ok)
        throw new Error(JSON.stringify(await response.json()));

      const disposition = response.headers.get('Content-Disposition');
      let fileName = 'downloaded_file';
      if (disposition && disposition.indexOf('filename=') !== -1) {
        const matches = disposition.match(/filename[^;=\n]*=((['"]).*?\2|[^;\n]*)/);
        if (matches != null && matches[1]) {
          fileName = decodeURIComponent(matches[1].replace(/['"]/g, ''));
        }
      }
      return response.blob().then(blob => ({ blob, fileName }));
    })
    .then(obj => {
      const url = window.URL.createObjectURL(obj.blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = obj.fileName;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    })
    .catch(err => {
      console.error(err);
      openFailPop('엑셀 다운로드 처리 중 일시적인 문제가 발생했습니다. 잠시 후 다시 시도해 주세요. 문제가 계속되면 고객센터에 문의해 주세요.');
    });
});