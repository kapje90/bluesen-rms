# bluesen-rms: Bluesen Remote Management System

- 블루센 원격 관리시스템.
- oneM2M 표준의 keti에서 개발한 [Mobius](https://github.com/IoTKETI/Mobius) 서버 필요.
- [mariadb >= 10.11.10](https://mariadb.com/kb/en/release-notes-mariadb-1011-series/) 필요
- [nvm](https://github.com/nvm-sh/nvm?tab=readme-ov-file#install--update-script) 필요.
- Firbase admin sdk config 및 Firebase web sdk config 필요
----------------------

## 프로젝트 구동

### 필수 구성요소 설정

1. 환경 변수 설정
    1. 프로젝트 루트의 `.env.example` 파일을 복사 및 `.env` 라는 파일 명으로 붙여 넣으세요.
    2. 주석이 되어 있는 부분은 옵션, 아닌 부분은 필수 값 입니다.
    3. 환경변수 설명
        #### 애플리케이션 설정
        | 변수명 | 필수여부 | 기본값 | 설명 |
        |--------|----------|---------|------|
        | NODE_ENV | 선택 | production | 실행 환경 설정 (development/production) |
        | APP_VERSION | 선택 | 1.0.0 | 애플리케이션 버전 |
        | APP_PORT | 선택 | 9449 | 서버 실행 포트 |
        | KEY | 선택 | - | SSL 키 파일 경로 |
        | CERT | 선택 | - | SSL 인증서 파일 경로 |

        #### 이메일 설정
        | 변수명 | 필수여부 | 기본값 | 설명 |
        |--------|----------|---------|------|
        | EMAIL_HOST | **필수** | - | smtp 호스트 명(ex: smtp.gmail.com) |
        | EMAIL_PORT | 선택 | - | smtp 포트 번호 |
        | EMAIL_NAME | 선택 | 블루센 | 사용자 이름 |
        | EMAIL_USER | **필수** | - | 사용자 이메일 |
        | EMAIL_PASSWORD | **필수** | - | 사용자 비밀번호 |
        | EMAIL_SECURE | 선택 | - |  ssl 또는 tls 유무(true\|false) |

        #### 데이터베이스 설정
        | 변수명 | 필수여부 | 기본값 | 설명 |
        |--------|----------|---------|------|
        | DB_HOST | 선택 | localhost | 데이터베이스 호스트 주소 |
        | DB_USER | 선택 | root | 데이터베이스 사용자 이름 |
        | DB_PASSWORD | **필수** | - | 데이터베이스 비밀번호 |
        | DB_CONNECTION_LIMIT | 선택 | 10 | 최대 데이터베이스 연결 수 |

        #### JWT 설정
        | 변수명 | 필수여부 | 기본값 | 설명 |
        |--------|----------|---------|------|
        | JWT_ISSUER | 선택 | brigiten.co.kr | JWT 토큰 발행자 |
        | JWT_ACCESS_SECRET_KEY | 선택 | - | Access 토큰 암호화 키 |
        | JWT_REFRESH_SECRET_KEY | **필수** | - | Refresh 토큰 암호화 키 |
        | JWT_PERMISSION_SECRET_KEY | 선택 | - | 권한 토큰 암호화 키 |
        | JWT_ACCESS_EXPIRE_DELTA | 선택 | 15m | Access 토큰 만료 시간 |
        | JWT_REFRESH_EXPIRE_DELTA | 선택 | 7d | Refresh 토큰 만료 시간 |

        #### oneM2M 설정
        | 변수명 | 필수여부 | 기본값 | 설명 |
        |--------|----------|---------|------|
        | ONEM2M_URL | **필수** | - | oneM2M 서버 URL |
        | ONEM2M_PORT | 선택 | 7579 | oneM2M 서버 포트 |
        | ONEM2M_CSEBASE | 선택 | Mobius | oneM2M CSEBase 이름 |
        | ONEM2M_AE_NAME | 선택 | bluesen-rms | oneM2M AE 이름 |
        | ONEM2M_APP_ID | 선택 | brighten.co.kr | oneM2M 애플리케이션 ID |
        | ONEM2M_MQTT_PROTOCOL | **필수** | - | MQTT 프로토콜 (mqtt/mqtts) |
        | ONEM2M_MQTT_HOST | **필수** | - | MQTT 브로커 호스트 주소 |
        | ONEM2M_MQTT_PORT | **필수** | - | MQTT 브로커 포트 |

        #### 기타 설정
        | 변수명 | 필수여부 | 기본값 | 설명 |
        |--------|----------|---------|------|
        | FAVICON_URL | **필수** | - | FCM 푸시 알림 전송시 포함될 아이콘 경로(웹에서만 필요) |
        | SLOW_DOWN_DELAY_AFTER | 선택 | 100 | 1분에 몇개의 요청을 최대 속도로 받을지 정합니다. |
        | MAX_MEMORY_RESTART_MEGA_BYTE | 선택 | 500 | 웹 서버 클러스터가 재시작되는 최대 메모리 (기본 500메가) |
        | SYNC_SERVER_KILL_TIMEOUT | 선택 | 30000 | 동기화 서버 종료시 클린 작업을 얼마나 기다릴지 정합니다.(기본값 30초) |
        | SYNC_SERVER_DUPLICATED_TTL | 선택 | 20 | 동기화 서버의 중복 확인 캐쉬의 유지시간을 정합니다.(기본값 20초) |
        | SYNC_SERVER_DUPLICATED_CLEAN_PERIOD | 선택 | 120 | 동기화 서버의 중복 확인 캐쉬의 메모리 정리 간격을 정합니다.(기본값 120초) |
        | SYNC_SERVER_MAX_MEMORY_RESTART_MEGA_BYTE | 선택 | 500 | 동기화 서버 클러스터가 재시작되는 최대 메모리 (기본 500메가) |

2. Firebase sdk config 설정
    1. admin adk config 설정
        1. `firebase.admin.sdk.json.example` 파일을 복사 및 `firebase.admin.sdk.json` 라는 파일 명으로 붙여 넣으세요.
        2. [firebase](https://console.firebase.google.com/u/0/)로 접속 및 프로젝트 선택(또는 생성)
        3. 프로젝트 설정 -> 서비스 계정 -> 새 비공개 키 생성 후 생성된 json 데이터를 복사하여 파일에 붙여 넣으세요.

    2. web sdk config 설정
        1. `firebase.web.sdk.js.example` 파일을 복사 및 `firebase.web.sdk.js` 라는 파일 명으로 붙여 넣으세요.
        2. [firebase](https://console.firebase.google.com/u/0/)로 접속 및 프로젝트 선택(또는 생성)
        3. 프로젝트 설정 -> 일반 -> 웹 앱이 없을 경우 앱 추가 ->  sdk 설정 및 구성 -> 구성 -> `const firebaseConfig = { ... }` 부분을 복사하여 파일의 동일한 부분에 붙여 넣으세요.

3. db 설정
    1. db shell에서 `SELECT VERSION();` 하여 10.11.10 이상의 버전인지 확인하세요. 아니라면 버전 업 해야합니다.
    2. 아래의 명령어중 하나를 입력하세요.
        - bash
            ```bash
            mysqldump -h [여기에 ip] -P [여기에 포트번호] -u [여기에 사용자명] -p bluesen_rms > [여기에 debug.init.sql 파일 경로]
            ```
        - sql
            ```sql
            mysqldump bluesen_rms > [여기에 debug.init.sql 파일 경로];
            ```
            or
            ```sql
            SELECT * INTO OUTFILE '[여기에 debug.init.sql 파일 경로]'
            FROM table_name;
            ```
    3. `event_scheduler`를 영구적으로 `ON`으로 설정해야 합니다.
        - 파일경로: `/etc/mysql/my.cnf`
        - 아래의 내용을 추가하세요. 
            1. `[mysqld]`라는 텍스트가 이미 있을 경우, 그 밑에 아래의 텍스트를 삽입
                ```txt
                event_scheduler = on
                ```
            2. 없을경우 아래의 텍스트를 삽입
                ```txt
                [mysqld]
                event_scheduler = on
                ```
        - mariadb 재시작
            ```shell
            systemctl restart mariadb
            ```
        - db shell에서 아래의 명령어의 결과가 `ON`인지 확인
            ```sql
            SHOW VARIABLES WHERE VARIABLE_NAME = 'event_scheduler';
            ```

### 프로젝트 실행
1. 최초 실행의 경우
    1. nodejs 버전 다운로드
        ```bash
        nvm install
        ```
    2. pm2가 설치가 되어 있지 않고 아래 두가지의 경우에 해당될 경우 실행
        - 개발 환경 백그라운드 실행
        - 운영 환경 실행
        ```bash
        npm install -g pm2
        ```
    
2. nodejs 버전 선택
    ```bash
    nvm use
    ```

3. npm 의존성 설치
    ```bash
    npm install
    ```

4. 실행방법
    - 개발환경
        ```bash
        # nodemon을 통한 개발 서버 실행
        npm run dev

        # PM2를 통한 백그라운드 개발 서버 실행
        npm run dev:bg

        # 백그라운드 개발 서버 로그 확인
        npm run dev:bg:logs

        # 백그라운드 개발 서버 중지
        npm run dev:bg:stop
        ```
    
    - 운영환경
        ```bash
        # PM2 클러스터 모드로 서버 실행
        npm start

        # 서버 중지
        npm stop

        # 운영 서버 로그 확인
        npm run prod:logs
        ```

## 사이트 맵 (25.02.28 갱신)

### 1. 웹 인터페이스
- 1.1 데스크톱 뷰 `/`
  - 1.1.1 로그인 페이지 `/login`
  - 1.1.2 메인 대시보드 `/main`
  - 1.1.3 장치 목록 - ADS `/list/ADS/:deviceSrn`
  - 1.1.4 모니터링 `/monitoring`
  - 1.1.5 알람 모니터링 `/alarm` 
  - 1.1.6 알람 이력 조회 `/history`
  - 1.1.7 장치 관리 `/device`
  - 1.1.8 사용자 관리 `/user`
  - 1.1.9 인증 관련 `/auth/certified/:token`
  - 1.1.10 개인정보처리방침 `/privacy-policy/:version`
  - 1.1.11 라이선스 정보 `/licenses` (개발 환경만)

- 1.2 모바일 뷰 `/m`
  - 1.2.1 로그인 페이지 `/m/login`
  - 1.2.2 메인 대시보드 `/m/main`
  - 1.2.3 장치 목록 - ADS `/m/list/ADS`
  - 1.2.4 장치 상세 정보 
    - 인덱스 페이지 `/m/list/ADS/:deviceSrn`
    - 파이프라인 보기 `/m/list/ADS/:deviceSrn/pipeline`
    - 제어 페이지 `/m/list/ADS/:deviceSrn/control`
    - 동향 분석 `/m/list/ADS/:deviceSrn/tendency`
    - 이력 조회 `/m/list/ADS/:deviceSrn/history`
    - 설정 페이지 `/m/list/ADS/:deviceSrn/setting`
  - 1.2.5 지도 보기 `/m/map`
  - 1.2.6 알람 모니터링 `/m/alarm`
  - 1.2.7 이력 조회 
    - 필터 페이지 `/m/history`
    - 결과 페이지 `/m/history/result`
  - 1.2.8 로그아웃 `/m/logout`

- 1.3 액션 페이지 `/actions`
  - 1.3.1 새로고침 `/actions/refresh`
  - 1.3.2 새로고침 완료 `/actions/refresh-ok`

- 1.4 API 문서 `/docs` (개발 환경만)
  
### 2. API 엔드포인트
- 2.1 기본 상태 확인 
  - 2.1.1 네트워크 상태 확인 `GET /api/ping`

- 2.2 인증 API `/api/auth`
  - 2.2.1 세션 정보 `GET /api/auth`
  - 2.2.2 로그인 `POST /api/auth/login`
  - 2.2.3 로그아웃 `POST /api/auth/logout`
  - 2.2.4 토큰 갱신 `POST /api/auth/token/refresh`
  - 2.2.5 신규 토큰 갱신 `POST /api/auth/token/freshRefresh`
  - 2.2.6 토큰 확인 `POST /api/auth/token/ok`
  - 2.2.7 사용자 정보 관리
    - 사용자 정보 조회 `GET /api/auth/user`
    - 사용자 정보 수정 `PUT /api/auth/user`
    - 회원 탈퇴 `DELETE /api/auth/user`
    - 비밀번호 수정 `PUT /api/auth/user/password`
    - 비밀번호 생성 `POST /api/auth/password/:idx`
  - 2.2.8 FCM 토큰 관리
    - FCM 토큰 조회 `GET /api/auth/fcm`
    - FCM 토큰 생성 `POST /api/auth/fcm`
    - FCM 토큰 수정 `PUT /api/auth/fcm`
    - FCM 토큰 부분 수정 `PATCH /api/auth/fcm`
  - 2.2.9 알람 설정
    - 알람 설정 조회 `GET /api/auth/settings/alarm`
    - 알람 설정 생성 `POST /api/auth/settings/alarm`

- 2.3 장치 API `/api/devices`
  - 2.3.1 장치 목록 조회 `GET /api/devices`
  - 2.3.2 ADS 장치 관리
    - ADS 장치 추가 `POST /api/devices/ADS`
    - ADS 장치 목록 조회 `GET /api/devices/ADS`
    - 특정 ADS 장치 정보 조회 `GET /api/devices/ADS/:deviceSrn`
    - 특정 ADS 장치 정보 수정 `PUT /api/devices/ADS/:deviceSrn`
    - 특정 ADS 장치 삭제 `DELETE /api/devices/ADS/:deviceSrn`
  - 2.3.3 ADS 장치 알람 관리
    - 알람 설정 추가 `POST /api/devices/ADS/:deviceSrn/Alarm/Setting`
    - 알람 설정 수정 `PUT /api/devices/ADS/:deviceSrn/Alarm/Setting/:rn`
    - 알람 설정 삭제 `DELETE /api/devices/ADS/:deviceSrn/Alarm/Setting/:rn`
    - 알람 인식 처리 `POST /api/devices/ADS/:deviceSrn/Alarm/:rn/recog`
  - 2.3.4 ADS 장치 제어
    - 데이터 갱신 요청 `POST /api/devices/ADS/:deviceSrn/refresh`
    - 원격 부팅 요청 `POST /api/devices/ADS/:deviceSrn/rebooting`
    - DO 값 설정 `POST /api/devices/ADS/:deviceSrn/DO`
    - AO 값 설정 `POST /api/devices/ADS/:deviceSrn/AO`
  - 2.3.5 ADS 장치 데이터 조회
    - AI 값 조회 `GET /api/devices/ADS/:deviceSrn/AI`
    - 최근 AI 값 조회 `GET /api/devices/ADS/:deviceSrn/AI/last`
    - DI 값 조회 `GET /api/devices/ADS/:deviceSrn/DI`
    - 최근 DI 값 조회 `GET /api/devices/ADS/:deviceSrn/DI/last`
  - 2.3.6 알람 이력 관리
    - 알람 이력 조회 `GET /api/devices/history/alarm`
    - 알람 카운트 리셋 `DELETE /api/devices/history/alarm/count`

- 2.4 사용자 API `/api/users`
  - 2.4.1 사용자 목록 조회 `GET /api/users`
  - 2.4.2 사용자 추가 `POST /api/users`
  - 2.4.3 여러 사용자 삭제 `DELETE /api/users`
  - 2.4.4 특정 사용자 조회 `GET /api/users/:userIdx`
  - 2.4.5 특정 사용자 정보 수정 `PUT /api/users/:userIdx`
  - 2.4.6 특정 사용자 삭제 `DELETE /api/users/:userIdx`

- 2.5 설정 API `/api/settings`
  - 2.5.1 알람 레벨 관리
    - 알람 레벨 정보 조회 `GET /api/settings/alarm/levels`
    - 알람 레벨 정보 수정 `PATCH /api/settings/alarm/levels`
    - 알람 레벨 초기화 `POST /api/settings/alarm/levels/reset`
  - 2.5.2 알람 사운드 정보 조회 `GET /api/settings/alarm/sounds`
  - 2.5.3 알람 색상 정보 조회 `GET /api/settings/alarm/colors`

### 3. 주요 권한 체계
- `ALARM_SETTINGS`: 알람 설정 관련 권한
- `ALARM_MONITORING`: 알람 모니터링 관련 권한
- `ALARM_HISTORY`: 알람 이력 조회 권한
- `SENSOR_CLEANING`: 센서 세척 관련 권한
- `VALVE_CONTROL`: 밸브 제어 관련 권한
- `DEVICE_MANAGEMENT`: 장치 관리 관련 권한
- `USER_MANAGEMENT`: 사용자 관리 관련 권한

### 4. 사용자 역할
- `SUPER_ADMIN`: 최고 관리자
- `ADMIN`: 일반 관리자
- `USER`: 일반 사용자

## 참조 문서

- [구글 드라이브](https://drive.google.com/drive/folders/1VtkdUqaUNxWOM0mLEjkU7sch0W2K6eEc)
- api 문서 : 브라우저를 통해 실행시킨 웹 서버 경로 `/docs`으로 접속