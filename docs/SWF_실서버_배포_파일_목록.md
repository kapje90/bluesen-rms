# SWF 실서버 배포 파일 목록

## 복사해야 할 파일 목록

### 1. 데스크탑 SWF 상세 페이지
```
public/js/pages/desktop/list/SWF/index.mjs
```

### 2. 서버 측 SWF 데이터 정의
```
src/utils/bluesen/swf/define.js
```

### 3. 모바일 SWF 인덱스 페이지 (신규/수정)
```
public/js/pages/mobile/list/SWF/index/index.mjs
```

### 4. 모바일 SWF HTML 템플릿
```
views/pages/mobile/list/SWF/index.ejs
```

### 5. 모바일 SWF 상태(파이프라인) 페이지
```
public/js/pages/mobile/list/SWF/pipline/index.mjs
```

### 6. 모바일 SWF 경향(트렌드) 페이지
```
public/js/pages/mobile/list/SWF/tendency/index.mjs
```

### 7. 모니터링 문서 (신규 파일)
```
docs/monitoring_i5_tu_cleaning_stts.md
```

### 8. 메인 페이지 컨트롤러 (중요!)
```
src/controllers/views/desktop/main.js
```
**주의:** 실서버에서 `'DISPENSER'`를 사용하고 있다면 `'SWF'`로 변경 필요

### 9. 메인 페이지 클라이언트 스크립트 (중요!)
```
public/js/pages/desktop/main/index.mjs
```
**주의:** 체크박스 초기화 로직 및 DISPENSER→SWF 변환 로직 추가됨

### 10. Socket 클라이언트 공통 모듈 (중요!)
```
public/js/common/socketClient.mjs
```
**주의:** 실서버에 `TargetDataType.SWF`가 정의되어 있는지 확인 필요. 없으면 이 파일을 복사해야 함

### 11. 메인 페이지 HTML 템플릿 (중요!)
```
views/pages/desktop/main.ejs
```
**주의:** 실서버에 `key="type-filter-swf"` 체크박스가 있는지 확인 필요. 페이지 소스에서 검색이 안 되면 이 파일을 복사해야 함

---

## 배포 체크리스트

- [ ] `public/js/pages/desktop/list/SWF/index.mjs`
- [ ] `src/utils/bluesen/swf/define.js`
- [ ] `public/js/pages/mobile/list/SWF/index/index.mjs`
- [ ] `views/pages/mobile/list/SWF/index.ejs`
- [ ] `public/js/pages/mobile/list/SWF/pipline/index.mjs`
- [ ] `public/js/pages/mobile/list/SWF/tendency/index.mjs`
- [ ] `docs/monitoring_i5_tu_cleaning_stts.md` (선택사항)
- [ ] `src/controllers/views/desktop/main.js` (중요! 실서버에서 `'DISPENSER'` → `'SWF'`로 변경 필요)
- [ ] `public/js/pages/desktop/main/index.mjs` (중요! 체크박스 초기화 로직 추가)
- [ ] `public/js/common/socketClient.mjs` (중요! `TargetDataType.SWF` 정의 확인 필요)
- [ ] `views/pages/desktop/main.ejs` (중요! `key="type-filter-swf"` 체크박스 확인 필요)

---

## 서버 재가동 명령어

### 방법 1: npm 스크립트 사용 (권장)
```bash
# 프로젝트 루트 디렉토리에서 실행
npm run restart
```

### 방법 2: PM2 직접 명령어 사용
```bash
# 완전 재시작 (권장 - 서버 측 파일 수정 시)
pm2 restart sync-server web-server --update-env

# 또는 무중단 리로드 (클라이언트 파일만 수정 시)
pm2 reload --only 'sync-server,web-server' --update-env all
```

### 서버 상태 확인
```bash
# PM2 프로세스 상태 확인
pm2 list

# 서버 로그 확인
pm2 logs web-server
```

---

## 중요: 실서버 main.js 수정 필요

실서버의 `src/controllers/views/desktop/main.js` 파일에서 다음을 수정해야 합니다:

```javascript
// 수정 전
else if (t === 'DISPENSER') checkedDeviceTypeTitle.push('음수기');
checkedDeviceType.add('DISPENSER');

// 수정 후
else if (t === 'SWF') checkedDeviceTypeTitle.push('음수기');
checkedDeviceType.add('SWF');
```

## 참고사항

- 총 **11개 파일** 복사 필요 (main.js, main/index.mjs, socketClient.mjs, main.ejs 포함)
- `docs/monitoring_i5_tu_cleaning_stts.md`는 문서 파일이므로 선택적으로 배포 가능
- **서버 측 파일(`src/utils/bluesen/swf/define.js`)을 수정했으므로 반드시 서버 재시작 필요**
- 클라이언트 파일(`public/`, `views/`)만 수정한 경우 무중단 리로드(`pm2 reload`)로도 가능하지만, 안전을 위해 재시작 권장
