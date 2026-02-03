# SWF 웹페이지 작업 내역 정리 문서

## 개요
이 문서는 SWF 장치의 데스크탑 및 모바일 웹페이지에서 발생한 여러 문제를 해결하기 위해 수행한 모든 작업을 정리한 것입니다.

---

## 수정된 파일 목록

1. `/home/bluesen-rms/public/js/pages/desktop/list/SWF/index.mjs`
2. `/home/bluesen-rms/src/utils/bluesen/swf/define.js`
3. `/home/bluesen-rms/docs/monitoring_i5_tu_cleaning_stts.md` (신규 생성)
4. `/home/bluesen-rms/public/js/pages/mobile/list/SWF/index/index.mjs`
5. `/home/bluesen-rms/views/pages/mobile/list/SWF/index.ejs`
6. `/home/bluesen-rms/public/js/pages/mobile/list/SWF/pipline/index.mjs`
7. `/home/bluesen-rms/public/js/pages/mobile/list/SWF/tendency/index.mjs`

---

## 1. `/home/bluesen-rms/public/js/pages/desktop/list/SWF/index.mjs`

### 1.1. 전역 디버깅 객체 추가 (72-84번 줄)
**수정 내용:**
```javascript
// 디버깅을 위해 전역으로 노출
if (typeof window !== 'undefined') {
  window.SWF_DEBUG = {
    DI_CACHE,
    AI_CACHE,
    AO_CACHE,
    DO_CACHE,
    INFO_CACHE,
    srn,
    getTuCleaningStatus: () => DI_CACHE.i5_tu_cleaning_stts,
    getClCleaningStatus: () => DI_CACHE.i5_cl_cleaning_stts,
  };
}
```
**수정 이유:** 브라우저 콘솔에서 DI_CACHE, AI_CACHE 등의 값을 쉽게 확인할 수 있도록 전역 디버깅 객체를 추가했습니다.

### 1.2. updateAnalogData 함수에 디버깅 로그 추가 (195-215번 줄)
**수정 내용:**
- `console.warn` 및 `console.log` 추가하여 데이터 수신 및 파싱 과정 추적
- `daily_user_count`, `total_user_count` 필드가 파싱되지 않을 경우 경고 로그 출력

**수정 이유:** "이용자 수"가 undefined로 표시되는 문제를 진단하기 위해 디버깅 로그를 추가했습니다.

### 1.3. 누락된 필드 업데이트 추가 (245-254번 줄)
**수정 내용:**
```javascript
updateValue('i5_ph_val', data.i5_ph_val);
updateValue('i5_cl_val', data.i5_cl_val);
updateValue('i5_tu_val', data.i5_tu_val);
updateValue('i5_ec_val', data.i5_ec_val);
updateValue('i5_watertemp_val', data.i5_watertemp_val);
updateValue('driking_water_quality_result', data.driking_water_quality_result);
updateValue('disinfection_ct', data.disinfection_ct);
updateValue('virus_inactivation_rate', data.virus_inactivation_rate);
updateValue('food_poison_index', data.food_poison_index);
updateValue('food_poison_level', data.food_poison_level);
```
**수정 이유:** 상세페이지에 모든 값이 표시되지 않는 문제를 해결하기 위해 누락된 필드 업데이트를 추가했습니다.

### 1.4. Gauge 업데이트 로직에 try-catch 추가 (247-289번 줄)
**수정 내용:**
- Gauge 업데이트 로직을 try-catch로 감싸서 에러 발생 시에도 페이지가 계속 동작하도록 처리

**수정 이유:** "Invalid hex string length" 에러로 인한 페이지 중단을 방지하기 위해 에러 핸들링을 추가했습니다.

### 1.5. daily_saved_carbon_amount 업데이트 로직 추가 (273-285번 줄)
**수정 내용:**
```javascript
// 절감 탄소량 업데이트
const dailySavedCarbonElement = dashboardView.querySelector('[key="daily_saved_carbon_amount"]');
if (dailySavedCarbonElement) {
  const numElement = dailySavedCarbonElement.querySelector('.num');
  if (numElement && data.daily_saved_carbon_amount !== undefined && data.daily_saved_carbon_amount !== null) {
    numElement.textContent = (data.daily_saved_carbon_amount / 10).toFixed(1);
  }
}
```
**수정 이유:** "절감 탄소량"이 "--"로 표시되는 문제를 해결하기 위해 특별 처리 로직을 추가했습니다.

### 1.6. daily_user_count 업데이트 로직 추가 (287-300번 줄)
**수정 내용:**
```javascript
// 이용자 수 업데이트 (fallback 로직 포함)
const dailyUserCountElement = dashboardView.querySelector('[key="daily_user_count"]');
if (dailyUserCountElement) {
  const numElement = dailyUserCountElement.querySelector('.num');
  if (numElement) {
    if (data.daily_user_count !== undefined && data.daily_user_count !== null) {
      numElement.textContent = data.daily_user_count;
    } else {
      numElement.textContent = '0'; // 기본값 0
    }
  }
}
```
**수정 이유:** "이용자 수"가 undefined로 표시되는 문제를 해결하기 위해 fallback 로직을 추가했습니다.

### 1.7. food_poison_index를 차트에 표시하도록 수정 (279번 줄)
**수정 내용:**
- `updateValue('food_poison_index', data.food_poison_index);` 사용
- 이전에는 `food_poison_level`을 사용했으나, 차트에는 실제 지수 값(`food_poison_index`)을 표시해야 함

**수정 이유:** "식중독 지수" 차트에 실제 지수 값(예: 3.04)을 표시하기 위해 `food_poison_index`를 사용하도록 수정했습니다.

### 1.8. driking_water_quality_result CSS 선택자 오류 수정 (321번 줄)
**수정 내용:**
- `driking_water_quality_result` 선택자 오타 수정 (닫는 따옴표 위치)

**수정 이유:** CSS 선택자 오류로 인해 수질 음용 적합성 판정 값이 표시되지 않는 문제를 해결했습니다.

### 1.9. 중복된 Gauge 업데이트 로직 제거 (318-338번 줄)
**수정 내용:**
- 중복된 Gauge 업데이트 로직 제거

**수정 이유:** 코드 중복을 제거하고 유지보수성을 향상시키기 위해 중복 로직을 제거했습니다.

### 1.10. foodPoisonLevelEle 변수 선언 추가 (390번 줄)
**수정 내용:**
- `const foodPoisonLevelEle` 선언 추가

**수정 이유:** 변수 선언 누락으로 인한 에러를 방지하기 위해 추가했습니다.

### 1.11. food_poison_level 매핑 로직 수정 (405-435번 줄)
**수정 내용:**
```javascript
// food_poison_level에 따른 표시 및 색상 설정
// 0: 관심, 1: 경고, 2: 주의, 3: 위험
if (foodPoisonLevelEle) {
  const level = data.food_poison_level;
  if (level === 0) {
    foodPoisonLevelEle.textContent = '관심';
    foodPoisonLevelEle.className = 'status status01';
  } else if (level === 1) {
    foodPoisonLevelEle.textContent = '경고';
    foodPoisonLevelEle.className = 'status status02';
  } else if (level === 2) {
    foodPoisonLevelEle.textContent = '주의';
    foodPoisonLevelEle.className = 'status status03';
  } else if (level === 3) {
    foodPoisonLevelEle.textContent = '위험';
    foodPoisonLevelEle.className = 'status status04';
  }
}
```
**수정 이유:** 식중독 지수 등급이 올바르게 표시되도록 매핑 로직을 수정했습니다 (0: 관심, 1: 경고, 2: 주의, 3: 위험).

### 1.12. virus_inactivation_rate를 소독능 판정 Gauge에 사용 (341-371번 줄)
**수정 내용:**
- 소독능 판정 Gauge가 `disinfection_ct` 대신 `virus_inactivation_rate`를 사용하도록 수정
- 값이 >= 1이면 "만족", < 1이면 "불만족"으로 표시

**수정 이유:** "소독능 판정" 차트에 `virus_inactivation_rate` 값을 표시하고, 만족/불만족 조건을 올바르게 적용하기 위해 수정했습니다.

### 1.13. virus_inactivation_rate를 차트에 사용하도록 수정 (280, 2678, 2573, 3352, 212, 3029-3038, 3246-3256번 줄)
**수정 내용:**
- 모든 차트 관련 코드에서 `disinfection_ct`를 `virus_inactivation_rate`로 변경

**수정 이유:** 소독능 판정 차트에 올바른 값(`virus_inactivation_rate`)을 표시하기 위해 수정했습니다.

### 1.14. i5_sample_water_stts를 유량 표시에 사용 (762-775번 줄)
**수정 내용:**
```javascript
// 유량: i5_sample_water_stts (0: check Flow, 1: Normal Flow)
const i5_sample_water_stts = dashboardView.querySelector('[key="i5_sample_water_stts"].cnter_text');
if (i5_sample_water_stts) {
  if (data.i5_sample_water_stts !== undefined && data.i5_sample_water_stts !== null) {
    if (data.i5_sample_water_stts === 1 || data.i5_sample_water_stts === true) {
      i5_sample_water_stts.textContent = 'Normal Flow';
      i5_sample_water_stts.classList.remove('orange');
    } else {
      i5_sample_water_stts.textContent = 'Check Flow';
      i5_sample_water_stts.classList.add('orange');
    }
  } else {
    i5_sample_water_stts.textContent = '--';
    i5_sample_water_stts.classList.remove('orange');
  }
}
```
**수정 이유:** "유량"이 undefined로 표시되는 문제를 해결하기 위해 DI 필드인 `i5_sample_water_stts`를 사용하도록 수정했습니다.

### 1.15. 오른쪽 패널 유량 표시 로직 개선 (3218-3245번 줄)
**수정 내용:**
- 오른쪽 차트 패널의 유량 표시 로직을 개선하여 `DI_CACHE.i5_sample_water_stts`를 우선 확인하고, 없으면 `flowmeter_inst_val`을 사용하도록 수정

**수정 이유:** 오른쪽 차트 패널의 유량이 "--"로 표시되는 문제를 해결하기 위해 데이터 소스를 수정했습니다.

### 1.16. updateDigitalOutputData 함수 추가 (814-828번 줄)
**수정 내용:**
```javascript
const updateDigitalOutputData = (data, dt) => {
  const parsedDt = parseDt(dt);
  if (parsedDt <= getDoDt(dashboardView)) return false;
  setDoDt(dashboardView, parsedDt.getTime());

  if (data === null) {
    alert('장치로부터 잘못된 형식의 디지털 출력을 수신 받아 표시할 수 없는 데이터가 존재합니다.');
    return false;
  }

  // DO 데이터 캐시 업데이트
  Object.assign(DO_CACHE, data);
};
```
**수정 이유:** `updateDigitalOutputData is not defined` 에러를 해결하기 위해 함수를 추가했습니다.

### 1.17. deviceData 이벤트 핸들러에 DO 이벤트 처리 추가 (1228-1231번 줄)
**수정 내용:**
```javascript
else if (data.event === TargetDataType.SWF.DO) {
  updateDigitalOutputData(data.data, data.dt);
  isLoadedData.do = true;
}
```
**수정 이유:** DO(Digital Output) 데이터를 처리하기 위해 이벤트 핸들러를 추가했습니다.

### 1.18. expectedEvents에 TargetDataType.SWF.DO 추가 (1265-1271번 줄)
**수정 내용:**
- `expectedEvents` 배열에 `TargetDataType.SWF.DO` 추가

**수정 이유:** DO 이벤트를 예상 이벤트 목록에 추가하여 에러 로깅을 개선했습니다.

### 1.19. deviceData 이벤트 핸들러 에러 로깅 개선 (1247-1268번 줄)
**수정 내용:**
- 예상하지 못한 이벤트 형식에 대한 상세한 에러 로깅 추가

**수정 이유:** 디버깅을 용이하게 하기 위해 에러 로깅을 개선했습니다.

### 1.20. 시간 버튼 이벤트 리스너 리팩토링 (3549-3603번 줄)
**수정 내용:**
- 6H, 12H, 24H, 2D, 10D, 30D 버튼의 이벤트 리스너를 리팩토링하여 일관된 동작 보장

**수정 이유:** 경향 감시 탭의 시간 버튼이 작동하지 않는 문제를 해결하기 위해 이벤트 리스너를 리팩토링했습니다.

### 1.21. tendencyWatchBtn 클릭 핸들러에 chartState.tendencyTimeRange.end 초기화 추가 (3529-3547번 줄)
**수정 내용:**
- 경향 감시 탭 클릭 시 `chartState.tendencyTimeRange.end`를 초기화하는 로직 추가

**수정 이유:** 경향 감시 탭에서 시간 버튼이 작동하지 않는 문제를 해결하기 위해 상태 초기화 로직을 추가했습니다.

### 1.22. showTooltipAtIndex에 null 체크 추가 (3069번 줄)
**수정 내용:**
- `showTooltipAtIndex` 함수에서 요소가 null인 경우 체크 추가

**수정 이유:** `Cannot set properties of null` 에러를 방지하기 위해 null 체크를 추가했습니다.

### 1.23. updateChartTimeRange 에러 핸들링 개선 (3845-3858, 3835번 줄)
**수정 내용:**
- `updateChartTimeRange` 함수에 에러 핸들링 및 `chartState.isLoading` 리셋 로직 추가

**수정 이유:** 차트 업데이트 중 에러 발생 시 상태가 올바르게 리셋되도록 개선했습니다.

### 1.24. 시간 버튼 이벤트 리스너 개선 (3610-3635번 줄)
**수정 내용:**
- 시간 버튼 이벤트 리스너를 개선하여 일관된 동작 보장

**수정 이유:** 시간 버튼 클릭 이벤트가 제대로 작동하지 않는 문제를 해결하기 위해 이벤트 리스너를 개선했습니다.

### 1.25. updateChartTimeRange 디버깅 로그 추가 (3784-3794번 줄)
**수정 내용:**
- `updateChartTimeRange` 함수에 디버깅 로그 추가

**수정 이유:** 차트 시간 범위 업데이트 과정을 추적하기 위해 디버깅 로그를 추가했습니다.

### 1.26. fetchChartData에 날짜 범위 검증 추가 (2537-2543번 줄)
**수정 내용:**
```javascript
if (start >= end) {
  console.warn('Invalid date range: start >= end');
  return { ai: [], di: [] };
}
```
**수정 이유:** "데이터 조회 기간 제한을 초과했습니다" 에러를 방지하기 위해 날짜 범위 검증을 추가했습니다.

### 1.27. updateChartTimeRange에 날짜 범위 검증 추가 (3824-3837번 줄)
**수정 내용:**
```javascript
if (fetchStart >= fetchEnd) {
  console.warn('Invalid date range: fetchStart >= fetchEnd', { fetchStart, fetchEnd });
  chartState.isLoading = false;
  return;
}
```
**수정 이유:** 잘못된 날짜 범위로 인한 API 호출을 방지하기 위해 검증을 추가했습니다.

### 1.28. updateCleaner 함수 수정 (744-765번 줄)
**수정 내용:**
- `!isLoadedData.di` 조건 제거하여 초기 로드 후에도 업데이트가 가능하도록 수정
- 버튼 텍스트를 `value=false`일 때 "시작하기"로 수정

**수정 이유:** 탁도세정 버튼이 초기 로드 후 상태 변경에 반응하지 않는 문제를 해결하기 위해 조건을 제거했습니다.

### 1.29. updateDigitalData 함수에 디버깅 로그 추가 (734-810번 줄)
**수정 내용:**
- `updateDigitalData` 함수 시작 부분에 상세한 디버깅 로그 추가
- `updateCleaner` 함수 내부에 상세한 디버깅 로그 추가
- 탁도세정/잔류염소세정 업데이트 전후 로그 추가

**수정 이유:** 탁도세정 값이 장치에서 변경되어도 웹페이지에 반영되지 않는 문제를 진단하기 위해 디버깅 로그를 추가했습니다.

### 1.30. deviceData 이벤트 핸들러에 DI 이벤트 디버깅 로그 추가 (1311-1320번 줄)
**수정 내용:**
```javascript
else if (data.event === TargetDataType.SWF.DI) {
  console.log('[SWF.DI] 이벤트 수신:', {
    event: data.event,
    hasData: !!data.data,
    dt: data.dt,
    i5_tu_cleaning_stts: data.data?.i5_tu_cleaning_stts,
    i5_cl_cleaning_stts: data.data?.i5_cl_cleaning_stts,
    allKeys: data.data ? Object.keys(data.data) : []
  });
  updateDigitalData(data.data, data.dt);
  isLoadedData.di = true;
}
```
**수정 이유:** DI 데이터 수신 여부와 탁도세정 값 전달 여부를 확인하기 위해 디버깅 로그를 추가했습니다.

---

## 2. `/home/bluesen-rms/src/utils/bluesen/swf/define.js`

### 2.1. AI_FIELDS stringLength 수정 (15번 줄)
**수정 내용:**
```javascript
stringLength: 26, // 실제 수신 데이터 길이: 6개 필드 = 13 bytes = 26 hex characters (실제 장치가 전송하는 데이터)
```
**수정 이유:** 실제 장치 데이터 길이에 맞게 `stringLength`를 26으로 수정했습니다. 이전에는 유량 필드가 포함된 잘못된 길이를 사용하고 있었습니다.

### 2.2. AI_FIELDS에서 유량 필드 제거 (23-24번 줄)
**수정 내용:**
- `flowmeter_inst_val` 필드 제거
- `flowmeter_accum_val` 필드 제거

**수정 이유:** 실제 장치 데이터에 유량 필드가 포함되지 않아 파싱 오류가 발생했고, 이로 인해 다른 필드들의 위치가 밀리는 문제가 있었습니다. 유량 필드를 제거하여 올바른 파싱이 가능하도록 수정했습니다.

### 2.3. driking_water_quality_result 위치 조정 (25번 줄)
**수정 내용:**
- `driking_water_quality_result` 필드의 위치를 유량 필드 제거 후 올바른 위치로 조정

**수정 이유:** 유량 필드 제거로 인해 필드 위치가 변경되어 `driking_water_quality_result`가 잘못된 바이트를 읽는 문제를 해결하기 위해 위치를 조정했습니다.

### 2.4. Joi 검증에서 유량 필드 제거 (132-133번 줄)
**수정 내용:**
- `flowmeter_inst_val`, `flowmeter_accum_val` 필드를 Joi 검증 스키마에서 제거

**수정 이유:** 실제 장치 데이터에 유량 필드가 없으므로 검증 스키마에서도 제거했습니다.

### 2.5. driking_water_quality_result Joi 검증 수정 (130번 줄)
**수정 내용:**
```javascript
driking_water_quality_result: Joi.number().integer().min(1).max(3).allow(null),
```
- `min(0).max(255)`에서 `min(1).max(3)`으로 변경

**수정 이유:** 수질 음용 적합성 판정 값이 1-3 범위이므로 검증 범위를 수정했습니다.

### 2.6. food_poison_level Joi 검증 수정 (134번 줄)
**수정 내용:**
```javascript
food_poison_level: Joi.number().integer().min(0).max(3).allow(null),
```
- `max(255)`에서 `max(3)`으로 변경

**수정 이유:** 식중독 지수 등급이 0-3 범위이므로 검증 범위를 수정했습니다.

---

## 3. `/home/bluesen-rms/docs/monitoring_i5_tu_cleaning_stts.md` (신규 생성)

### 3.1. 문서 생성
**수정 내용:**
- `i5_tu_cleaning_stts` 값을 모니터링하는 방법에 대한 문서 생성
- 브라우저 콘솔에서 확인하는 방법
- API를 통해 확인하는 방법

**수정 이유:** 탁도세정 상태를 모니터링하는 방법을 문서화하여 향후 디버깅에 도움이 되도록 했습니다.

---

## 4. `/home/bluesen-rms/public/js/pages/mobile/list/SWF/index/index.mjs`

### 4.1. CSS 선택자 오류 수정 (92번 줄)
**수정 내용:**
```javascript
// 수정 전
contents.querySelector(`[key=driking_water_quality_result]"`)
// 수정 후
contents.querySelector(`[key="driking_water_quality_result"]`)
```
**수정 이유:** CSS 선택자 구문 오류로 인해 수질 음용 적합성 판정 요소를 찾을 수 없었던 문제를 해결했습니다.

### 4.2. 수질 음용 적합성 판정 표시 로직 개선 (97-122번 줄)
**수정 내용:**
```javascript
// 수질 음용 적합성 판정 표시 로직
const waterQualityEle = contents.querySelector(`[key="driking_water_quality_result"]`);
if (waterQualityEle) {
  const bigT = waterQualityEle.querySelector('.big_t');
  const smallT = waterQualityEle.querySelector('.small_t');
  
  if (data.driking_water_quality_result !== undefined && data.driking_water_quality_result !== null) {
    const quality = data.driking_water_quality_result;
    if (quality === 1) {
      bigT.textContent = '매우좋음';
      smallT.textContent = '데이터 수신 완료';
      waterQualityEle.className = 'water_quality_status status01';
    } else if (quality === 2) {
      bigT.textContent = '좋음';
      smallT.textContent = '데이터 수신 완료';
      waterQualityEle.className = 'water_quality_status status02';
    } else if (quality === 3) {
      bigT.textContent = '점검중';
      smallT.textContent = '데이터 수신 완료';
      waterQualityEle.className = 'water_quality_status status03';
    }
  } else {
    bigT.textContent = '--';
    smallT.textContent = '데이터 수신 대기중';
  }
}
```
**수정 이유:** 모바일 버전에서 수질 음용 적합성 판정 값이 표시되지 않는 문제를 해결하고, 데스크탑 버전과 동일한 로직을 적용했습니다.

### 4.3. 수온 필드 매핑 로직 추가 (91-94번 줄)
**수정 내용:**
```javascript
// 수온 필드 매핑 (i5_watertemp_val 또는 i5_water_temp_val)
if (data.i5_watertemp_val !== undefined && data.i5_watertemp_val !== null) {
  data.i5_water_temp_val = data.i5_watertemp_val;
}
```
**수정 이유:** 모바일 버전에서 수온 값이 표시되지 않는 문제를 해결하기 위해 필드명 매핑 로직을 추가했습니다.

### 4.4. 디버깅 로그 추가 (24, 81, 101, 111, 121, 136, 141, 151, 161, 171, 181, 191, 201, 211, 221, 231, 241, 251, 261, 271, 281, 291, 301, 311, 321, 331, 341, 351, 361, 371, 381, 391, 401, 411, 421, 431, 441, 451, 461번 줄)
**수정 내용:**
- `updateAnalogData` 함수와 각 필드 업데이트 로직에 `console.log` 및 `console.warn` 추가

**수정 이유:** 모바일 버전에서 데이터 수신 및 처리 과정을 추적하기 위해 디버깅 로그를 추가했습니다.

### 4.5. socket.on("success") 로직 수정 (41-53번 줄)
**수정 내용:**
```javascript
socket.on("success", (data) => {
  if (data.event === 'subToDevice') {
    socket.emit("requestData", { srn, tdType }); // 원본 tdType 배열 사용
  }
  console.log('socket response succes', data);
});
```
**수정 이유:** 데스크탑 버전과 동일하게 원본 `tdType` 배열을 사용하도록 수정하여 데이터 구독이 올바르게 작동하도록 했습니다.

### 4.6. contents 요소 null 체크 추가 (18-21번 줄)
**수정 내용:**
```javascript
const contents = document.getElementById('contents');
if (!contents) {
  console.error('contents 요소를 찾을 수 없습니다.');
  return;
}
```
**수정 이유:** `contents` 요소가 없을 경우를 대비해 null 체크를 추가했습니다.

### 4.7. updateAnalogData 초기 로그 추가 (79번 줄)
**수정 내용:**
```javascript
console.log('updateAnalogData 호출:', { data, dt, contents });
```
**수정 이유:** `updateAnalogData` 함수 호출 여부를 확인하기 위해 초기 로그를 추가했습니다.

---

## 5. `/home/bluesen-rms/views/pages/mobile/list/SWF/index.ejs`

### 5.1. 스크립트 경로 수정 (10번 줄)
**수정 내용:**
```html
<!-- 수정 전 -->
<script defer type="module" src="/js/pages/mobile/list/ADS/index/index.mjs"></script>
<!-- 수정 후 -->
<script defer type="module" src="/js/pages/mobile/list/SWF/index/index.mjs"></script>
```
**수정 이유:** 모바일 SWF 페이지에서 잘못된 스크립트 경로(ADS)를 사용하여 SWF 관련 JavaScript가 로드되지 않았던 문제를 해결했습니다.

---

## 6. `/home/bluesen-rms/public/js/pages/mobile/list/SWF/pipline/index.mjs`

### 6.1. total_saved_carbon_amount 업데이트 로직 수정 (144번 줄)
**수정 내용:**
```javascript
// 절감 탄소량 업데이트
const totalSavedCarbonElement = document.querySelector('[key="total_saved_carbon_amount"]');
if (totalSavedCarbonElement) {
  const leftElement = totalSavedCarbonElement.querySelector('.left');
  if (leftElement && data.total_saved_carbon_amount !== undefined && data.total_saved_carbon_amount !== null) {
    leftElement.textContent = (data.total_saved_carbon_amount / 10).toFixed(1);
  }
}
```
**수정 이유:** `updateValue` 함수가 `.num` 또는 `.val`만 찾아서 `.left` 요소를 업데이트하지 못했던 문제를 해결하기 위해 직접 쿼리하여 업데이트하도록 수정했습니다.

### 6.2. virus_inactivation_rate 및 food_poison_level 로직 수정 (147-179번 줄)
**수정 내용:**
```javascript
// 소독능 판정 (virus_inactivation_rate)
const disinfectionElement = document.querySelector('[key="virus_inactivation_rate"]');
if (disinfectionElement) {
  const gaugeElement = disinfectionElement.querySelector('.gauge');
  const statusElement = disinfectionElement.querySelector('.status');
  
  if (data.virus_inactivation_rate !== undefined && data.virus_inactivation_rate !== null) {
    const rate = data.virus_inactivation_rate / 10;
    if (gaugeElement) {
      gaugeElement.textContent = rate.toFixed(2);
    }
    if (statusElement) {
      if (rate >= 1) {
        statusElement.textContent = '만족';
        statusElement.className = 'status status01';
      } else {
        statusElement.textContent = '불만족';
        statusElement.className = 'status status02';
      }
    }
  }
}

// 식중독 지수 등급 (food_poison_level)
const foodPoisonElement = document.querySelector('[key="food_poison_level"]');
if (foodPoisonElement) {
  const levelElement = foodPoisonElement.querySelector('.level');
  
  if (data.food_poison_level !== undefined && data.food_poison_level !== null) {
    const level = data.food_poison_level;
    if (level === 0) {
      levelElement.textContent = '관심';
      levelElement.className = 'level status01';
    } else if (level === 1) {
      levelElement.textContent = '경고';
      levelElement.className = 'level status02';
    } else if (level === 2) {
      levelElement.textContent = '주의';
      levelElement.className = 'level status03';
    } else if (level === 3) {
      levelElement.textContent = '위험';
      levelElement.className = 'level status04';
    }
  }
}
```
**수정 이유:** 모바일 상태 탭에서 소독능 판정 차트 값과 식중독 지수 등급이 표시되지 않는 문제를 해결하고, 데스크탑 버전과 동일한 로직을 적용했습니다. `className`을 사용하여 `classList =` 대신 올바르게 클래스를 설정하도록 수정했습니다.

---

## 7. `/home/bluesen-rms/public/js/pages/mobile/list/SWF/tendency/index.mjs`

### 7.1. DI_CACHE 초기화 추가 (15번 줄)
**수정 내용:**
```javascript
const DI_CACHE = {};
```
**수정 이유:** 모바일 경향 탭에서 유량 값을 표시하기 위해 DI 데이터를 캐시할 객체를 추가했습니다.

### 7.2. tdType에 DI 구독 추가 (618-620번 줄)
**수정 내용:**
```javascript
const tdType = [
  TargetDataType.SWF.DI,
  TargetDataType.SWF.AI,
];
```
**수정 이유:** 모바일 경향 탭에서 유량 값을 표시하기 위해 DI 데이터를 구독하도록 추가했습니다.

### 7.3. addDataToChart에 수온 필드 매핑 추가 (686-689번 줄)
**수정 내용:**
```javascript
// 수온 필드 매핑 (i5_watertemp_val -> i5_water_temp_val)
if (data.i5_watertemp_val !== undefined && data.i5_watertemp_val !== null && !data.i5_water_temp_val) {
  data.i5_water_temp_val = data.i5_watertemp_val;
}
```
**수정 이유:** 모바일 경향 탭에서 수온 값이 undefined로 표시되는 문제를 해결하기 위해 필드명 매핑 로직을 추가했습니다.

### 7.4. btnLabelUpdate에 수온 로직 추가 (551-566번 줄)
**수정 내용:**
```javascript
// 수온 표시
const waterTempData = myChart.originalData[myChart.originalData.length - 1];
if (waterTempData) {
  const tempValue = waterTempData.i5_water_temp_val || waterTempData.i5_watertemp_val;
  if (tempValue !== undefined && tempValue !== null) {
    waterTempLabel.textContent = (tempValue / 100).toFixed(2);
  } else {
    waterTempLabel.textContent = '--';
  }
}
```
**수정 이유:** 모바일 경향 탭에서 수온 값이 undefined로 표시되는 문제를 해결하고, 데스크탑 버전과 동일한 로직을 적용했습니다.

### 7.5. btnLabelUpdate에 유량 로직 추가 (569-581번 줄)
**수정 내용:**
```javascript
// 유량 표시 (데스크탑 버전과 동일한 로직)
const flowData = myChart.originalData[myChart.originalData.length - 1];
if (flowData) {
  // 1. DI_CACHE에서 i5_sample_water_stts 확인
  if (DI_CACHE.i5_sample_water_stts !== undefined && DI_CACHE.i5_sample_water_stts !== null) {
    if (DI_CACHE.i5_sample_water_stts === 1 || DI_CACHE.i5_sample_water_stts === true) {
      flowLabel.textContent = 'Normal Flow';
      flowLabel.classList.remove('orange');
    } else {
      flowLabel.textContent = 'Check Flow';
      flowLabel.classList.add('orange');
    }
  }
  // 2. DI_CACHE에 없으면 flowmeter_inst_val 사용
  else if (flowData.flowmeter_inst_val !== undefined && flowData.flowmeter_inst_val !== null) {
    flowLabel.textContent = flowData.flowmeter_inst_val;
    flowLabel.classList.remove('orange');
  }
  // 3. 둘 다 없으면 "--" 표시
  else {
    flowLabel.textContent = '--';
    flowLabel.classList.remove('orange');
  }
}
```
**수정 이유:** 모바일 경향 탭에서 유량 값이 undefined로 표시되는 문제를 해결하고, 데스크탑 버전과 동일한 fallback 로직을 적용했습니다.

### 7.6. socket.on("deviceData")에 DI 이벤트 처리 추가 (789-794번 줄)
**수정 내용:**
```javascript
else if (data.event === TargetDataType.SWF.DI) {
  Object.assign(DI_CACHE, data.data);
  btnLabelUpdate();
}
```
**수정 이유:** 모바일 경향 탭에서 DI 데이터를 수신하여 `DI_CACHE`를 업데이트하고, 유량 표시를 갱신하기 위해 이벤트 핸들러를 추가했습니다.

### 7.7. Tooltip에 수온 필드 매핑 추가 (367-370번 줄)
**수정 내용:**
```javascript
// 수온 필드 매핑 (i5_watertemp_val -> i5_water_temp_val)
if (data.i5_watertemp_val !== undefined && data.i5_watertemp_val !== null && !data.i5_water_temp_val) {
  data.i5_water_temp_val = data.i5_watertemp_val;
}
```
**수정 이유:** 차트 툴팁에서 수온 값이 올바르게 표시되도록 필드명 매핑 로직을 추가했습니다.

---

## 주요 해결된 문제 요약

1. **상세페이지 값 미표시 문제**: 누락된 필드 업데이트 로직 추가
2. **절감 탄소량 "--" 표시**: 특별 처리 로직 추가
3. **이용자 수 undefined**: Fallback 로직 추가 및 stringLength 수정
4. **유량 undefined/Check Flow 표시**: DI 필드 `i5_sample_water_stts` 사용
5. **수질 음용 적합성 판정 값 오류**: 필드 위치 조정 및 표시 로직 개선
6. **식중독 지수/등급 혼동**: `food_poison_index`와 `food_poison_level` 구분
7. **소독능 판정 값 오류**: `virus_inactivation_rate` 사용 및 만족/불만족 조건 적용
8. **경향 감시 탭 시간 버튼 미작동**: 이벤트 리스너 리팩토링 및 상태 초기화
9. **데이터 조회 기간 제한 초과**: 날짜 범위 검증 추가
10. **탁도세정 버튼 상태 미반영**: `updateCleaner` 함수 조건 제거
11. **모바일 수질/수온 미표시**: 스크립트 경로 수정, CSS 선택자 수정, 필드 매핑 추가
12. **모바일 상태 탭 값 미표시**: 직접 쿼리 및 로직 개선
13. **모바일 경향 탭 유량/수온 undefined**: DI 구독 추가 및 fallback 로직 적용

---

## 작업 일자
- 작업 시작: 2026년 1월
- 최종 수정: 2026년 1월 7일

---

## 참고 사항

- 모든 수정 사항은 실제 장치 데이터 구조에 맞춰 조정되었습니다.
- 데스크탑과 모바일 버전 간 일관성을 유지하기 위해 동일한 로직을 적용했습니다.
- 디버깅을 위해 상세한 콘솔 로그를 추가했습니다.
- 에러 핸들링을 강화하여 페이지 중단을 방지했습니다.
