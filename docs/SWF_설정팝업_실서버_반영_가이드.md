# SWF 설정 레이어 팝업 실서버 반영 가이드

개발서버 `https://bluesen.brighten.team/list/SWF/SWF-25-000` 에서 **세팅 버튼** 클릭 시 나오는 레이어 팝업의 **세정설정**, **운영설정**, **경보설정** 탭이 실서버에도 동일하게 동작하도록 반영하는 방법입니다.

---

## 1. 각 탭별 요약

| 탭 | 설명 | 데이터 저장처 |
|----|------|----------------|
| **세정설정** | 탁도/잔류염소 선택, 자동세정 주기·시간·지연·상·하한값 | OneM2M AO (Analog Output) |
| **운영설정** | 운영시작/종료시간, 운영 대기시간(기본 600초), 데이터 전송주기(기본 7200초) | OneM2M Info |

- **운영 대기시간**: 값이 없을 때 기본값 **600**초. 입력란 placeholder "600", 오른쪽에 단위 "초".
- **데이터 전송주기**: 값이 없을 때 기본값 **7200**초. 입력란 placeholder "7200", 오른쪽에 단위 "초".
- UI: 왼쪽 라벨(운영 대기시간 / 데이터 전송주기) → 숫자 입력 박스(75px) → "초" 표시.
| **경보설정** | 경보 목록 조회, 경보 등록(경보항목에 **음수기 사용자수** 등 SWF 21개 항목 포함) | OneM2M + DB(rms_alarm_items) |

- **경보설정**의 "경보항목" 드롭다운(식중독지수, 소독능, 출수량 냉수/온수, **음수기 사용자수** 등)은 DB `rms_alarm_items`(d_type=SWF)에서 로드합니다.  
  → 실서버에 **v1.6 DB 마이그레이션**이 적용되어 있어야 21개 항목이 모두 표시됩니다.

---

## 2. 실서버에 반영할 파일 목록

아래 파일들을 **개발서버와 동일한 내용**으로 실서버에 덮어쓰면 됩니다.  
(실서버 프로젝트 루트를 `/opt/bluesen-rms` 로 가정)

### 2.1 설정 팝업 UI·로직 (필수)

```
views/pages/desktop/list/SWF.ejs
public/js/pages/desktop/list/SWF/index.mjs
```

- 세정설정/운영설정/경보설정 탭 HTML, 입력 필드, 저장 버튼, 경보 목록·경보 등록 폼이 포함된 뷰와 프론트 스크립트입니다.

### 2.2 SWF 백엔드·정의 (필수)

```
src/utils/bluesen/swf/define.js
src/utils/bluesen/swf/index.js
src/utils/bluesen/swf/sub.js
src/controllers/views/desktop/list/SWF.js
src/controllers/devices/SWF/aidi.js
src/controllers/devices/SWF/aodo.js
src/controllers/devices/SWF/device.js
src/controllers/devices/SWF/request.js
src/controllers/devices/SWF/alarm.js
src/controllers/devices/SWF/index.js
src/routes/api/devices/SWF/index.js
src/routes/api/devices/SWF/dto.js
```

- AO(세정)/DO/Info(운영)/경보 API 및 SWF 데이터 정의가 들어 있습니다.  
- **경보설정**의 경보항목 목록은 `RmsAlarmItemsRepository.SWF`(앱 기동 시 DB에서 로드)를 사용하므로, 위 컨트롤러·라우트와 함께 **DB v1.6**이 적용되어 있어야 합니다.

### 2.3 장치 캐시·메시징 (세정설정 저장 후 즉시 반영용)

```
src/messaging/deviceCacheManager.js
```

- AO 저장 후 캐시 갱신 로직이 있으면, 세정설정 저장 후 화면에 바로 반영되는 데 필요합니다.

### 2.4 DB 마이그레이션 (경보설정 항목용)

```
db/migrations/v1.6.sql
db/migrations/insert-swf-drain_tank_level_stts.sql   /* 배수통 수위만 추가 시 */
```

- v1.6: 이미 적용했다면 생략. 미적용 시 실행 후 앱 재시작하면 경보항목에 21개가 나옵니다.
- **배수통 수위**가 경보 등록 드롭다운에 없으면: `insert-swf-drain_tank_level_stts.sql` 만 실행한 뒤 앱 재시작하면 됩니다.

### 2.5 config (DB 버전 일치)

```
config/index.js
```

- `dbVersion = '1.6'` 로 설정되어 있어야 v1.6 적용 서버에서 기동 시 버전 불일치로 죽지 않습니다.

---

## 3. 실서버 적용 순서

1. **DB**  
   - v1.6 미적용이면:  
     `mysql -u 사용자 -p DB명 < db/migrations/v1.6.sql`  
     (또는 실서버 DB 툴로 v1.6 실행)

2. **파일 복사**  
   - 개발서버 프로젝트에서 위 목록 파일을 실서버 `/opt/bluesen-rms/` 기준 동일 경로에 덮어쓰기.  
   - 예:  
     `scp views/pages/desktop/list/SWF.ejs 사용자@실서버:/opt/bluesen-rms/views/pages/desktop/list/`  
     (나머지도 같은 방식으로 복사)

3. **앱 재시작**  
   - 서버 측 코드·config·DB가 바뀌었으므로 재시작 권장.  
     ```bash
     pm2 restart sync-server web-server --update-env
     ```

4. **브라우저**  
   - 캐시 비우기 또는 강력 새로고침(Ctrl+Shift+R) 후  
     실서버에서 `/list/SWF/SWF-25-000` (또는 해당 장치 SRN) 접속 → 세팅 버튼 → 세정설정/운영설정/경보설정 동작 확인.

---

## 4. 경보설정·음수기 항목 참고

- 경보 목록·경보 등록은 **SWF(음수기)** 전용으로, 경보항목이 DB `rms_alarm_items`(d_type=2, type=1)에서 로드됩니다.
- v1.5: 15개 System 항목  
- **v1.6**: 여기에 **소독능, 식중독, 탄소배출량, 출수량(냉수/온수), 음수기 사용자수** 6개가 추가되어 21개가 됩니다.
- **배수통 수위(drain_tank_level_stts)** 는 v1.5/v1.6에 포함되지 않아, 개발서버에서만 수동/스크립트로 넣은 경우 실서버에는 없을 수 있습니다. 이 경우 아래 SQL로 추가합니다.
- 첨부하신 “경보 등록” 화면의 **음수기 사용자수**, **배수통 수위** 등은 위 항목들이 실서버 DB에 있고, 뷰/컨트롤러/앱 재시작이 반영된 상태에서 표시됩니다.

---

## 5. 체크리스트 (설정 팝업 기준)

- [ ] `views/pages/desktop/list/SWF.ejs`
- [ ] `public/js/pages/desktop/list/SWF/index.mjs`
- [ ] `src/utils/bluesen/swf/define.js`
- [ ] `src/utils/bluesen/swf/index.js`
- [ ] `src/utils/bluesen/swf/sub.js`
- [ ] `src/controllers/views/desktop/list/SWF.js`
- [ ] `src/controllers/devices/SWF/*.js` (aidi, aodo, device, request, alarm, index)
- [ ] `src/routes/api/devices/SWF/index.js`
- [ ] `src/routes/api/devices/SWF/dto.js`
- [ ] `src/messaging/deviceCacheManager.js`
- [ ] `config/index.js` (dbVersion '1.6')
- [ ] DB v1.6 적용 여부
- [ ] `pm2 restart sync-server web-server --update-env`
- [ ] 브라우저 캐시 비우기 후 세정/운영/경보설정 동작 확인

이 순서대로 반영하면 개발서버와 동일하게 세정설정·운영설정·경보설정(음수기 항목 포함)이 실서버에도 적용됩니다.
