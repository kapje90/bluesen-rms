# 탁도세정 상태(i5_tu_cleaning_stts) 모니터링 방법

## 1. 브라우저 콘솔에서 확인하는 방법

### 방법 1: DI_CACHE 객체 확인
SWF 상세 페이지에서 브라우저 개발자 도구(F12)를 열고 콘솔 탭에서 다음 명령어를 실행하세요:

```javascript
// 현재 캐시된 DI 데이터 확인
console.log('DI_CACHE:', DI_CACHE);
console.log('탁도세정 상태:', DI_CACHE.i5_tu_cleaning_stts);
```

### 방법 2: 실시간 모니터링
다음 코드를 콘솔에 붙여넣으면 값이 변경될 때마다 로그가 출력됩니다:

```javascript
// 실시간 모니터링 함수
(function() {
  let lastValue = DI_CACHE.i5_tu_cleaning_stts;
  const checkInterval = setInterval(() => {
    const currentValue = DI_CACHE.i5_tu_cleaning_stts;
    if (currentValue !== lastValue) {
      console.log(`[${new Date().toLocaleString()}] 탁도세정 상태 변경: ${lastValue} → ${currentValue}`);
      lastValue = currentValue;
    }
  }, 1000); // 1초마다 확인
  
  console.log('탁도세정 상태 모니터링 시작. 현재 값:', lastValue);
  console.log('모니터링을 중지하려면: clearInterval(checkInterval)');
  
  // 전역 변수로 저장하여 나중에 중지할 수 있게 함
  window.tuCleaningMonitor = checkInterval;
})();
```

### 방법 3: Socket.IO 이벤트 리스너 추가
실시간으로 수신되는 데이터를 확인:

```javascript
// Socket.IO 이벤트 리스너 추가
socket.on('deviceData', (data) => {
  if (data.event === 'SWF/DI' && data.data && data.data.i5_tu_cleaning_stts !== undefined) {
    console.log(`[${new Date().toLocaleString()}] 탁도세정 상태:`, data.data.i5_tu_cleaning_stts);
    console.log('전체 DI 데이터:', data.data);
  }
});
```

### 방법 4: DOM 요소 직접 확인
화면에 표시된 버튼의 텍스트를 확인:

```javascript
// 버튼 상태 확인
const button = document.querySelector('[key="i5_tu_cleaning_stts"].state button');
if (button) {
  console.log('버튼 텍스트:', button.textContent);
  console.log('nextCleaning 상태:', button.nextCleaning);
  console.log('버튼 비활성화 여부:', button.disabled);
}
```

## 2. API를 통한 확인 방법

### 방법 1: 최신 DI 데이터 조회
브라우저 콘솔에서 다음 코드를 실행:

```javascript
// 최신 DI 데이터 가져오기
fetch('/api/devices/SWF/SWF-25-000/DI/last', {
  headers: {
    'Authorization': `Bearer ${localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken')}`
  }
})
  .then(res => res.json())
  .then(data => {
    console.log('최신 DI 데이터:', data);
    console.log('탁도세정 상태:', data.data?.i5_tu_cleaning_stts);
  })
  .catch(err => console.error('에러:', err));
```

### 방법 2: 특정 기간의 DI 데이터 조회
```javascript
// 최근 1시간 데이터 조회
const end = new Date();
const start = new Date(end.getTime() - 60 * 60 * 1000); // 1시간 전

fetch(`/api/devices/SWF/SWF-25-000/DI?start=${start.toISOString()}&end=${end.toISOString()}`, {
  headers: {
    'Authorization': `Bearer ${localStorage.getItem('accessToken') || sessionStorage.getItem('accessToken')}`
  }
})
  .then(res => res.json())
  .then(data => {
    console.log('DI 데이터 목록:', data);
    // 탁도세정 상태가 1인 데이터만 필터링
    const cleaningData = data.data?.data?.filter(item => item.data.i5_tu_cleaning_stts === true || item.data.i5_tu_cleaning_stts === 1);
    console.log('세정 중인 데이터:', cleaningData);
  })
  .catch(err => console.error('에러:', err));
```

## 3. 데이터베이스에서 확인하는 방법

**참고**: 이 시스템은 OneM2M 플랫폼을 사용하므로 데이터가 직접 DB에 저장되지 않습니다. 
데이터는 OneM2M의 CIN(Content Instance) 리소스에 저장되며, API를 통해 조회해야 합니다.

### OneM2M 데이터 확인 (서버 측)
서버에서 직접 OneM2M 데이터를 확인하려면:

```bash
# OneM2M API를 통한 최신 DI 데이터 확인
curl -X GET "http://onem2m-server:port/SWF-25-000/DI/la" \
  -H "X-M2M-Origin: your-origin" \
  -H "X-M2M-RI: request-id"
```

## 4. 실용적인 모니터링 스크립트

브라우저 콘솔에 붙여넣어 사용할 수 있는 종합 모니터링 스크립트:

```javascript
// 탁도세정 상태 종합 모니터링
(function() {
  console.log('=== 탁도세정 상태 모니터링 시작 ===');
  
  // 1. 현재 캐시 값 확인
  console.log('1. 현재 캐시된 값:', DI_CACHE.i5_tu_cleaning_stts);
  
  // 2. 버튼 상태 확인
  const button = document.querySelector('[key="i5_tu_cleaning_stts"].state button');
  if (button) {
    console.log('2. 버튼 상태:');
    console.log('   - 텍스트:', button.textContent);
    console.log('   - nextCleaning:', button.nextCleaning);
    console.log('   - 비활성화:', button.disabled);
  }
  
  // 3. 실시간 변경 감지
  let lastValue = DI_CACHE.i5_tu_cleaning_stts;
  const monitor = setInterval(() => {
    const current = DI_CACHE.i5_tu_cleaning_stts;
    if (current !== lastValue) {
      console.log(`[${new Date().toLocaleString()}] 상태 변경: ${lastValue} → ${current}`);
      lastValue = current;
    }
  }, 1000);
  
  // 4. Socket.IO 이벤트 감지
  const originalEmit = socket.emit;
  socket.on('deviceData', (data) => {
    if (data.event === 'SWF/DI' && data.data?.i5_tu_cleaning_stts !== undefined) {
      console.log(`[${new Date().toLocaleString()}] Socket 수신:`, data.data.i5_tu_cleaning_stts);
    }
  });
  
  console.log('모니터링이 시작되었습니다. 중지하려면: clearInterval(window.tuCleaningMonitor)');
  window.tuCleaningMonitor = monitor;
})();
```

## 5. 값의 의미

- `0` 또는 `false`: 세정 중지 상태 → 버튼 표시: "세정시작"
- `1` 또는 `true`: 세정 중 상태 → 버튼 표시: "세정중지"

## 6. 문제 해결

### 값이 undefined인 경우
```javascript
// DI 데이터가 수신되었는지 확인
console.log('DI_CACHE 전체:', DI_CACHE);
console.log('DI 데이터 수신 여부:', Object.keys(DI_CACHE).length > 0);
```

### 값이 업데이트되지 않는 경우
```javascript
// updateDigitalData 함수가 호출되는지 확인
// (코드 수정 필요 - 디버깅용)
```

## 참고사항

- 장치 시리얼 번호(`SWF-25-000`)는 실제 장치 번호로 변경해야 합니다.
- API 호출 시 인증 토큰이 필요합니다.
- OneM2M 데이터는 시간 기반으로 저장되므로, 특정 시점의 데이터를 조회할 수 있습니다.
