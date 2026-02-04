# ADS 통신 아이콘 2시간 녹색 유지 – 실서버 반영 가이드

## 1. 현상

- 데이터 수신 시 통신 아이콘이 **녹색**으로 바뀌어야 하고, **2시간 동안** 녹색이 유지되어야 함.
- 실제로는 2시간이 지나기 전에 회색으로 바뀌는 경우가 있음.
- **페이지를 닫았다 다시 열거나**, **데이터가 새로 세팅된 경우**에도, 실제로 2시간 이내에 데이터를 수신한 장치는 **녹색 아이콘**으로 표시되어야 함.

## 2. 원인

- **2시간 전 회색 전환**: 장치/서버에서 **과거 시각(dt)** 이 붙은 데이터가 오면 `ai-dt`/`di-dt`를 덮어써서, 다음 `checkLongtimeAgo()` 실행 시 회색으로 바뀜.
- **페이지 재진입 시 회색**: `ai-dt`/`di-dt`는 **현재 페이지 DOM에만** 있어서, 페이지를 닫으면 사라지고, 다시 열면 0으로 시작해 첫 데이터 전까지 회색으로 보임.

## 3. 수정 내용 요약

### 3.1 2시간 유지 (기존 보강)

- AI/DI 수신 시 **2시간보다 오래된 dt**로는 `ai-dt`/`di-dt`를 **갱신하지 않음**.  
  → 한 번 2시간 이내로 갱신된 뒤에는 **2시간 동안 녹색 유지**.

### 3.2 페이지 재진입·데이터 재세팅 시 녹색 복원 (신규)

- **서버**에서 장치별 **마지막 수신 시각**을 메모리(`lastReceivedStore`)에 보관.
- 소켓으로 AI/DI 데이터 수신 시 해당 장치의 마지막 수신 시각을 **서버에서 갱신**.
- **페이지 렌더 시** 서버가 `lastReceivedBySrn`(SRN → 마지막 수신 시각 ms)을 뷰에 넘기고,  
  **HTML의 각 장치 행/링크에 `ai-dt`, `di-dt`를 초기값으로 넣음.**
- **클라이언트**는 로드 후 이 속성을 읽어 `checkLongtimeAgo()`를 한 번 실행해,  
  **데이터가 새로 세팅된 경우·페이지 닫고 새로 연 경우에도** 2시간 이내 수신 이력이 있으면 **녹색 아이콘**으로 표시.

---

## 4. 실서버에 업로드할 파일

### 4.1 서버 측 (재시작 필요)

| # | 구분 | 실서버 업로드 경로 (프로젝트 루트 기준) | 파일명 |
|---|------|----------------------------------------|--------|
| 1 | 메시징 | `src/messaging/` | `lastReceivedStore.js` (신규) |
| 2 | 메시징 | `src/messaging/socket/event/` | `device.js` |
| 3 | 컨트롤러 | `src/controllers/views/desktop/` | `main.js` |
| 4 | 컨트롤러 | `src/controllers/views/mobile/list/` | `ADS.js` |

### 4.2 뷰 (EJS)

| # | 구분 | 실서버 업로드 경로 (프로젝트 루트 기준) | 파일명 |
|---|------|----------------------------------------|--------|
| 5 | 데스크톱 | `views/pages/desktop/` | `main.ejs` |
| 6 | 모바일 | `views/pages/mobile/list/` | `ADS.ejs` |

### 4.3 클라이언트 (JS)

| # | 구분 | 실서버 업로드 경로 (프로젝트 루트 기준) | 파일명 |
|---|------|----------------------------------------|--------|
| 7 | 데스크톱 | `public/js/pages/desktop/main/` | `index.mjs` |
| 8 | 모바일 | `public/js/pages/mobile/list/index/` | `ADS.mjs` |

### 실서버 프로젝트 루트가 `/opt/bluesen-rms`인 경우 전체 경로

| # | 전체 경로 |
|---|-----------|
| 1 | `/opt/bluesen-rms/src/messaging/lastReceivedStore.js` |
| 2 | `/opt/bluesen-rms/src/messaging/socket/event/device.js` |
| 3 | `/opt/bluesen-rms/src/controllers/views/desktop/main.js` |
| 4 | `/opt/bluesen-rms/src/controllers/views/mobile/list/ADS.js` |
| 5 | `/opt/bluesen-rms/views/pages/desktop/main.ejs` |
| 6 | `/opt/bluesen-rms/views/pages/mobile/list/ADS.ejs` |
| 7 | `/opt/bluesen-rms/public/js/pages/desktop/main/index.mjs` |
| 8 | `/opt/bluesen-rms/public/js/pages/mobile/list/index/ADS.mjs` |

---

## 5. 반영 방법

1. 위 목록의 **수정/신규 파일**을 실서버 해당 경로에 **업로드**하여 기존 파일을 덮어씁니다.  
   (`lastReceivedStore.js`는 **신규 파일**이므로 해당 경로에 새로 생성.)
2. **웹 서버·동기화 서버 재시작**  
   - 서버 측 코드·뷰가 변경되었으므로 **PM2로 `web-server`, `sync-server` 재시작**이 필요합니다.  
   - 예: `pm2 restart web-server sync-server`
3. 사용자가 **페이지 새로고침**(필요 시 강력 새로고침) 후 동작 확인.

---

## 6. 재시작 필요 여부

- **필요함.**  
  `src/`, `views/` 변경분을 적용하려면 **PM2로 `web-server`, `sync-server` 재시작**을 해야 합니다.  
  `public/` JS만 바꾼 경우는 재시작 없이 새로고침으로 적용 가능하지만, 이번 반영에는 서버·뷰 변경이 포함되므로 재시작을 권장합니다.

---

## 7. 동작 확인

**데스크톱**

1. `https://실서버도메인/main` (또는 `?type=ADS` 등) 접속.
2. 데이터 수신 시 통신 아이콘이 **녹색**으로 바뀌는지 확인.
3. **2시간 동안** (새 데이터 없어도) 해당 행의 통신 아이콘이 **녹색 유지**되는지 확인.
4. **페이지를 닫았다 다시 열어도**, 2시간 이내에 수신한 장치는 **녹색**으로 표시되는지 확인.

**모바일**

1. `https://실서버도메인/m/list/ADS` 접속.
2. 데이터 수신 시 통신 아이콘이 **녹색**으로 바뀌는지 확인.
3. **2시간 동안** 녹색 유지되는지 확인.
4. **페이지를 닫았다 다시 열어도**, 2시간 이내 수신 장치는 **녹색**으로 표시되는지 확인.

---

## 8. 요약

| 항목 | 내용 |
|------|------|
| 배포 파일 | 8개 (서버 4 + 뷰 2 + 클라이언트 2), `lastReceivedStore.js` 신규 |
| 실서버 경로 | `src/messaging/`, `src/messaging/socket/event/`, `src/controllers/views/desktop/`, `src/controllers/views/mobile/list/`, `views/pages/desktop/`, `views/pages/mobile/list/`, `public/js/pages/desktop/main/`, `public/js/pages/mobile/list/index/` |
| 서버 재시작 | **필요** (`pm2 restart web-server sync-server`) |
| 적용 | 재시작 후 페이지 새로고침으로 적용 |
