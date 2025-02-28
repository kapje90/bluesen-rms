# bluesen-rms: Bluesen Remote Management System

- 블루센 원격 관리시스템.
- oneM2M 표준의 keti에서 개발한 `Mobus` 서버 필요.
- mariadb >= 10.11.10 필요
- [nvm](https://github.com/nvm-sh/nvm?tab=readme-ov-file#install--update-script) 필요.
- Firbase admin sdk config 및 Firebase web sdk config 필요
----------------------

## 프로젝트 구동

### 필수 구성요소 설정

1. 환경 변수 설정
    1. 프로젝트 루트의 `.env.example` 파일을 복사 및 `.env` 라는 파일 명으로 붙여 넣으세요.
    2. 주석이 되어 있는 부분은 옵션, 아닌 부분은 필수 값 입니다.
    3. 환경변수 설명
        ## 애플리케이션 설정
        | 변수명 | 필수여부 | 기본값 | 설명 |
        |--------|----------|---------|------|
        | NODE_ENV | 선택 | production | 실행 환경 설정 (development/production) |
        | APP_VERSION | 선택 | 1.0.0 | 애플리케이션 버전 |
        | APP_PORT | 선택 | 9449 | 서버 실행 포트 |
        | KEY | 선택 | - | SSL 키 파일 경로 |
        | CERT | 선택 | - | SSL 인증서 파일 경로 |

        ## 이메일 설정
        | 변수명 | 필수여부 | 기본값 | 설명 |
        |--------|----------|---------|------|
        | EMAIL_HOST | **필수** | - | smtp 호스트 명(ex: smtp.gmail.com) |
        | EMAIL_PORT | 선택 | - | smtp 포트 번호 |
        | EMAIL_NAME | 선택 | 블루센 | 사용자 이름 |
        | EMAIL_USER | **필수** | - | 사용자 이메일 |
        | EMAIL_PASSWORD | **필수** | - | 사용자 비밀번호 |
        | EMAIL_SECURE | 선택 | - |  ssl 또는 tls 유무(true\|false) |

        ## 데이터베이스 설정
        | 변수명 | 필수여부 | 기본값 | 설명 |
        |--------|----------|---------|------|
        | DB_HOST | 선택 | localhost | 데이터베이스 호스트 주소 |
        | DB_USER | 선택 | root | 데이터베이스 사용자 이름 |
        | DB_PASSWORD | **필수** | - | 데이터베이스 비밀번호 |
        | DB_CONNECTION_LIMIT | 선택 | 10 | 최대 데이터베이스 연결 수 |

        ## JWT 설정
        | 변수명 | 필수여부 | 기본값 | 설명 |
        |--------|----------|---------|------|
        | JWT_ISSUER | 선택 | brigiten.co.kr | JWT 토큰 발행자 |
        | JWT_ACCESS_SECRET_KEY | 선택 | - | Access 토큰 암호화 키 |
        | JWT_REFRESH_SECRET_KEY | **필수** | - | Refresh 토큰 암호화 키 |
        | JWT_PERMISSION_SECRET_KEY | 선택 | - | 권한 토큰 암호화 키 |
        | JWT_ACCESS_EXPIRE_DELTA | 선택 | 15m | Access 토큰 만료 시간 |
        | JWT_REFRESH_EXPIRE_DELTA | 선택 | 7d | Refresh 토큰 만료 시간 |

        ## oneM2M 설정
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

        ## 기타 설정
        | 변수명 | 필수여부 | 기본값 | 설명 |
        |--------|----------|---------|------|
        | FAVICON_URL | **필수** | - | FCM 푸시 알림 전송시 포함될 아이콘 경로(웹에서만 필요) |
        | SLOW_DOWN_DELAY_AFTER | 선택 | 100 | 1분에 몇개의 요청을 최대 속도로 받을지 정합니다. |
        | SYNC_SERVER_KILL_TIMEOUT | 선택 | 30000 | 동기화 서버 종료시 클린 작업을 얼마나 기다릴지 정합니다.(기본값 30초) |
        | SYNC_SERVER_DUPLICATED_TTL | 선택 | 20 | 동기화 서버의 중복 확인 캐쉬의 유지시간을 정합니다.(기본값 20초) |
        | SYNC_SERVER_DUPLICATED_CLEAN_PERIOD | 선택 | 120 | 동기화 서버의 중복 확인 캐쉬의 메모리 정리 간격을 정합니다.(기본값 120초) |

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

### 참조 문서

- [구글 드라이브](https://drive.google.com/drive/folders/1VtkdUqaUNxWOM0mLEjkU7sch0W2K6eEc)
- api 문서 : 브라우저를 통해 실행시킨 웹 서버 경로 `/docs`으로 접속