# SWF 상세페이지 API 404 에러 해결 가이드

## 문제 현상
- SWF 상세페이지(`/list/SWF/SWF-25-000`)에서 모든 값이 표시되지 않음
- 브라우저 콘솔에서 API 404 에러 발생:
  - `GET /api/devices/SWF/SWF-25-000/AI 404 (Not Found)`
  - `GET /api/devices/SWF/SWF-25-000/DI 404 (Not Found)`
- DI 데이터에 `i5_tu_cleaning_stts`, `i5_cl_cleaning_stts`가 `undefined`
- AI 데이터에 `daily_user_count`, `total_user_count`가 `undefined`

## 원인
실서버에 SWF 관련 서버 측 파일들이 배포되지 않았거나, 서버가 재시작되지 않았습니다.

## 해결 방법

### 1. 배포 필요 파일 목록

다음 파일들을 개발서버에서 실서버로 복사해야 합니다:

#### API 라우터 파일
1. **`src/routes/api/devices/SWF/index.js`**
   - 경로: `/home/bluesen-rms/src/routes/api/devices/SWF/index.js`
   - 실서버 경로: `/opt/bluesen-rms/src/routes/api/devices/SWF/index.js`

#### API 컨트롤러 파일
2. **`src/controllers/devices/SWF/aidi.js`**
   - 경로: `/home/bluesen-rms/src/controllers/devices/SWF/aidi.js`
   - 실서버 경로: `/opt/bluesen-rms/src/controllers/devices/SWF/aidi.js`

3. **`src/controllers/devices/SWF/index.js`**
   - 경로: `/home/bluesen-rms/src/controllers/devices/SWF/index.js`
   - 실서버 경로: `/opt/bluesen-rms/src/controllers/devices/SWF/index.js`

#### 유틸리티 파일
4. **`src/utils/bluesen/swf/define.js`**
   - 경로: `/home/bluesen-rms/src/utils/bluesen/swf/define.js`
   - 실서버 경로: `/opt/bluesen-rms/src/utils/bluesen/swf/index.js`

5. **`src/utils/bluesen/swf/index.js`**
   - 경로: `/home/bluesen-rms/src/utils/bluesen/swf/index.js`
   - 실서버 경로: `/opt/bluesen-rms/src/utils/bluesen/swf/index.js`

6. **`src/utils/bluesen/swf/sub.js`**
   - 경로: `/home/bluesen-rms/src/utils/bluesen/swf/sub.js`
   - 실서버 경로: `/opt/bluesen-rms/src/utils/bluesen/swf/sub.js`

#### DTO 파일
7. **`src/routes/api/devices/SWF/dto.js`**
   - 경로: `/home/bluesen-rms/src/routes/api/devices/SWF/dto.js`
   - 실서버 경로: `/opt/bluesen-rms/src/routes/api/devices/SWF/dto.js`

### 2. 배포 방법

#### 방법 1: scp를 사용한 파일 복사 (권장)

```bash
# 개발서버에서 실행
# 1. API 라우터 파일
scp /home/bluesen-rms/src/routes/api/devices/SWF/index.js user@remote.bluesen.com:/opt/bluesen-rms/src/routes/api/devices/SWF/index.js

# 2. API 컨트롤러 파일
scp /home/bluesen-rms/src/controllers/devices/SWF/aidi.js user@remote.bluesen.com:/opt/bluesen-rms/src/controllers/devices/SWF/aidi.js
scp /home/bluesen-rms/src/controllers/devices/SWF/index.js user@remote.bluesen.com:/opt/bluesen-rms/src/controllers/devices/SWF/index.js

# 3. 유틸리티 파일
scp /home/bluesen-rms/src/utils/bluesen/swf/define.js user@remote.bluesen.com:/opt/bluesen-rms/src/utils/bluesen/swf/define.js
scp /home/bluesen-rms/src/utils/bluesen/swf/index.js user@remote.bluesen.com:/opt/bluesen-rms/src/utils/bluesen/swf/index.js
scp /home/bluesen-rms/src/utils/bluesen/swf/sub.js user@remote.bluesen.com:/opt/bluesen-rms/src/utils/bluesen/swf/sub.js

# 4. DTO 파일
scp /home/bluesen-rms/src/routes/api/devices/SWF/dto.js user@remote.bluesen.com:/opt/bluesen-rms/src/routes/api/devices/SWF/dto.js
```

#### 방법 2: 디렉토리 단위 복사

```bash
# 개발서버에서 실행
# SWF 관련 디렉토리 전체 복사
scp -r /home/bluesen-rms/src/routes/api/devices/SWF user@remote.bluesen.com:/opt/bluesen-rms/src/routes/api/devices/
scp -r /home/bluesen-rms/src/controllers/devices/SWF user@remote.bluesen.com:/opt/bluesen-rms/src/controllers/devices/
scp -r /home/bluesen-rms/src/utils/bluesen/swf user@remote.bluesen.com:/opt/bluesen-rms/src/utils/bluesen/
```

### 3. 서버 재시작

파일 배포 후 **반드시** 서버를 재시작해야 합니다:

```bash
# 실서버에서 실행
pm2 restart web-server --update-env
```

### 4. API 라우터 등록 확인

실서버에서 API 라우터가 제대로 등록되었는지 확인:

```bash
# 실서버에서 실행
# API 라우터 파일 확인
cat /opt/bluesen-rms/src/routes/api/devices/index.js | grep -i SWF
```

`src/routes/api/devices/index.js` 파일에 SWF 라우터가 등록되어 있어야 합니다:

```javascript
router.use('/SWF', require('./SWF'));
```

### 5. 컨트롤러 등록 확인

실서버에서 컨트롤러가 제대로 등록되었는지 확인:

```bash
# 실서버에서 실행
# 컨트롤러 파일 확인
cat /opt/bluesen-rms/src/controllers/devices/index.js | grep -i SWF
```

`src/controllers/devices/index.js` 파일에 SWF 컨트롤러가 등록되어 있어야 합니다:

```javascript
SWF: require('./SWF'),
```

### 6. 유틸리티 등록 확인

실서버에서 유틸리티가 제대로 등록되었는지 확인:

```bash
# 실서버에서 실행
# 유틸리티 파일 확인
cat /opt/bluesen-rms/src/utils/bluesen/index.js | grep -i swf
```

`src/utils/bluesen/index.js` 파일에 SWF 유틸리티가 등록되어 있어야 합니다:

```javascript
SWF: require('./swf'),
```

## 배포 후 확인 사항

1. **서버 로그 확인**
   ```bash
   # 실서버에서 실행
   pm2 logs web-server --lines 50
   ```
   - 에러가 없는지 확인
   - SWF 관련 모듈이 제대로 로드되었는지 확인

2. **API 엔드포인트 테스트**
   - 브라우저에서 `https://remote.bluesen.com/list/SWF/SWF-25-000` 접속
   - 브라우저 개발자 도구의 Network 탭에서:
     - `/api/devices/SWF/SWF-25-000/AI` 요청이 200 OK를 반환하는지 확인
     - `/api/devices/SWF/SWF-25-000/DI` 요청이 200 OK를 반환하는지 확인

3. **데이터 표시 확인**
   - SWF 상세페이지에서 다음 값들이 표시되는지 확인:
     - 수질 데이터 (탁도, 잔류염소, 수소이온, 수온, 전기전도도, 유량)
     - 수질 음용 적합성 판정
     - 센서 세정 버튼 상태
     - 이용자 수
     - 절감 탄소량

## 문제 해결

### 여전히 404 에러가 발생하는 경우

1. **파일 존재 확인**
   ```bash
   # 실서버에서 실행
   ls -la /opt/bluesen-rms/src/routes/api/devices/SWF/index.js
   ls -la /opt/bluesen-rms/src/controllers/devices/SWF/aidi.js
   ls -la /opt/bluesen-rms/src/utils/bluesen/swf/define.js
   ```

2. **서버 재시작 확인**
   ```bash
   # 실서버에서 실행
   pm2 status
   pm2 restart web-server --update-env
   ```

3. **라우터 등록 확인**
   - `src/routes/api/devices/index.js`에 SWF 라우터가 등록되어 있는지 확인
   - `src/controllers/devices/index.js`에 SWF 컨트롤러가 등록되어 있는지 확인

4. **서버 로그 확인**
   ```bash
   # 실서버에서 실행
   pm2 logs web-server --err --lines 100
   ```
   - `MODULE_NOT_FOUND` 에러가 있는지 확인
   - `Cannot find module` 에러가 있는지 확인

### 데이터가 여전히 undefined인 경우

1. **서버 측 파싱 확인**
   - `src/utils/bluesen/swf/define.js`의 `DI_FIELDS`에 `i5_tu_cleaning_stts`, `i5_cl_cleaning_stts`가 정의되어 있는지 확인
   - `src/utils/bluesen/swf/define.js`의 `AI_FIELDS`에 `daily_user_count`, `total_user_count`가 정의되어 있는지 확인

2. **서버 로그 확인**
   ```bash
   # 실서버에서 실행
   pm2 logs sync-server --lines 100 | grep -i "SWF\|파싱"
   ```
   - 파싱 에러가 있는지 확인
   - "Invalid hex string length" 에러가 있는지 확인

## 참고 사항

- 모든 파일을 배포한 후 반드시 서버를 재시작해야 합니다.
- 서버 재시작 후 브라우저 캐시를 클리어하고 페이지를 새로고침하세요.
- 문제가 지속되면 서버 로그를 확인하여 구체적인 에러 메시지를 확인하세요.
