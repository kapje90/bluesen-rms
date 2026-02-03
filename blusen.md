# Bluesen RMS 프로젝트 분석 문서

## 📋 목차
1. [프로젝트 개요](#프로젝트-개요)
2. [사용 기술 및 언어](#사용-기술-및-언어)
3. [운영 환경](#운영-환경)
4. [프로젝트 구조 및 파일 역할](#프로젝트-구조-및-파일-역할)
5. [주요 기능](#주요-기능)
6. [시스템 아키텍처](#시스템-아키텍처)
7. [실행 방법](#실행-방법)

---

## 프로젝트 개요

**Bluesen RMS (Bluesen Remote Management System)**는 IoT 장치를 원격으로 관리하고 모니터링하는 웹 기반 시스템입니다.

### 프로젝트의 목적
- 다양한 IoT 장치(ADS, SWF, UCX, P2, P3 등)를 원격에서 제어하고 모니터링
- 실시간 데이터 수집 및 알람 관리
- 사용자 인증 및 권한 관리
- 웹 브라우저와 모바일 기기에서 접근 가능한 인터페이스 제공

### 프로젝트 버전
- **현재 버전**: 1.2.0
- **필요한 데이터베이스 버전**: 1.5

---

## 사용 기술 및 언어

### 프로그래밍 언어
- **JavaScript (Node.js)**: 서버 측 프로그래밍 언어
  - Node.js 버전: LTS/Erbium (v12.22.12) - Mobius 호환성
  - 최신 Node.js 버전도 사용 가능

### 주요 프레임워크 및 라이브러리

#### 백엔드
- **Express.js**: 웹 서버 프레임워크
- **Socket.io**: 실시간 양방향 통신 (WebSocket)
- **MQTT**: IoT 장치와의 메시지 통신 프로토콜
- **MySQL2**: MariaDB/MySQL 데이터베이스 연결
- **JWT (JSON Web Token)**: 사용자 인증 및 권한 관리
- **Firebase Admin SDK**: 푸시 알림 서비스

#### 프론트엔드
- **EJS (Embedded JavaScript)**: 서버 사이드 템플릿 엔진
- **Chart.js**: 데이터 시각화 (그래프)
- **Kakao Map API**: 지도 서비스

#### 프로세스 관리
- **PM2**: Node.js 프로세스 관리자 (클러스터 모드 지원)

#### 보안 및 기타
- **Helmet**: HTTP 보안 헤더 설정
- **Bcrypt**: 비밀번호 암호화
- **Winston**: 로깅 시스템
- **Joi**: 데이터 검증
- **Axios**: HTTP 클라이언트

### 데이터베이스
- **MariaDB 10.11+**: 관계형 데이터베이스 관리 시스템
- **oneM2M Mobius**: IoT 플랫폼 서버 (별도 설치 필요)

### 인프라
- **Apache2 또는 Nginx**: 웹 서버 (리버스 프록시)
- **Mosquitto**: MQTT 브로커
- **Let's Encrypt**: SSL/TLS 인증서

---

## 운영 환경

### 서버 요구사항
- **운영체제**: Ubuntu Linux
- **웹 서버**: Apache2 또는 Nginx
- **데이터베이스**: MariaDB >= 10.11.10
- **Node.js**: NVM을 통한 버전 관리
- **MQTT 브로커**: Mosquitto
- **SSL 인증서**: Let's Encrypt (HTTPS 지원)

### 네트워크 포트
- **9449**: 웹 서버 포트 (내부)
- **80**: HTTP 포트
- **443**: HTTPS 포트
- **1883**: MQTT 포트
- **8883**: MQTT over SSL 포트
- **3306**: MariaDB 포트
- **7579**: Mobius 서버 포트
- **7580**: Mobius 프록시 포트

### 실행 모드
1. **개발 모드 (Development)**
   - 파일 변경 시 자동 재시작
   - 상세한 로그 출력
   - API 문서 접근 가능 (`/docs`)

2. **운영 모드 (Production)**
   - PM2 클러스터 모드로 실행
   - 최적화된 성능
   - 보안 강화

---

## 프로젝트 구조 및 파일 역할

```
bluesen-rms/
├── config/                 # 설정 파일들
│   ├── index.js           # 메인 설정 파일 (환경 변수 로드)
│   ├── db.js              # 데이터베이스 연결 설정
│   ├── email.js           # 이메일 서비스 설정
│   ├── firebase.js        # Firebase 설정
│   ├── jwt.js             # JWT 토큰 설정
│   ├── onem2m.js          # oneM2M 서버 설정
│   └── const.js           # 상수 정의
│
├── src/                    # 소스 코드
│   ├── app.js             # Express 애플리케이션 메인 파일
│   ├── dbConstInit.js     # 데이터베이스 상수 초기화
│   │
│   ├── controllers/       # 컨트롤러 (비즈니스 로직)
│   │   ├── auth/         # 인증 관련 컨트롤러
│   │   ├── devices/      # 장치 관련 컨트롤러
│   │   │   ├── ADS/     # ADS 장치 컨트롤러
│   │   │   ├── SWF/     # SWF 장치 컨트롤러
│   │   │   ├── UCX/     # UCX 장치 컨트롤러
│   │   │   └── ...
│   │   ├── users/        # 사용자 관리 컨트롤러
│   │   ├── views/        # 뷰 렌더링 컨트롤러
│   │   │   ├── desktop/ # 데스크톱 뷰
│   │   │   └── mobile/  # 모바일 뷰
│   │   └── settings/     # 설정 컨트롤러
│   │
│   ├── core/              # 핵심 모듈
│   │   ├── model/        # 데이터 모델 (스키마)
│   │   ├── repository/   # 데이터베이스 접근 계층
│   │   └── service/      # 비즈니스 서비스 계층
│   │
│   ├── routes/            # 라우팅 설정
│   │   ├── api/          # API 라우트
│   │   │   ├── auth/    # 인증 API
│   │   │   ├── devices/ # 장치 API
│   │   │   └── users/   # 사용자 API
│   │   └── views/        # 뷰 라우트
│   │
│   ├── middleware/        # 미들웨어
│   │   ├── jwt.js        # JWT 인증 미들웨어
│   │   ├── errorHandlers.js # 에러 처리
│   │   └── ...
│   │
│   ├── messaging/         # 메시징 시스템
│   │   ├── socket/       # Socket.io 설정
│   │   └── mqtt/         # MQTT 클라이언트
│   │
│   └── utils/             # 유틸리티 함수
│       ├── bluesen/      # Bluesen 장치 관련 유틸
│       ├── data.js       # 데이터 처리 유틸
│       └── fcm.js        # Firebase Cloud Messaging
│
├── sync-server/           # 동기화 서버 (별도 프로세스)
│   ├── index.js          # 동기화 서버 메인 파일
│   ├── fcm.js            # FCM 푸시 알림 처리
│   └── stores/           # 캐시 스토어
│
├── public/                # 정적 파일 (프론트엔드 리소스)
│   ├── css/              # 스타일시트
│   ├── js/               # 클라이언트 JavaScript
│   ├── images/           # 이미지 파일
│   ├── fonts/            # 폰트 파일
│   └── manuals/          # 매뉴얼 PDF 파일
│
├── views/                 # EJS 템플릿 파일
│   ├── desktop/          # 데스크톱 뷰 템플릿
│   └── mobile/           # 모바일 뷰 템플릿
│
├── db/                    # 데이터베이스 스크립트
│   └── releases/         # 데이터베이스 마이그레이션 파일
│
├── logs/                  # 로그 파일 저장 디렉토리
│
├── web-server.js          # 웹 서버 진입점
├── ecosystem.config.js    # PM2 설정 파일
├── package.json           # 프로젝트 의존성 및 스크립트
├── logger.js              # 로거 설정
├── firebase.admin.sdk.json # Firebase Admin SDK 설정
└── firebase.web.sdk.js    # Firebase Web SDK 설정
```

### 주요 파일 상세 설명

#### 1. `web-server.js`
- **역할**: 웹 서버의 진입점 (Entry Point)
- **기능**:
  - HTTP/HTTPS 서버 생성
  - 클러스터 모드 설정
  - 데이터베이스 연결 초기화
  - Socket.io 및 MQTT 초기화
  - 프로세스 종료 시 정리 작업

#### 2. `src/app.js`
- **역할**: Express 애플리케이션 설정
- **기능**:
  - 미들웨어 설정 (보안, 로깅, 파싱 등)
  - 라우팅 설정
  - 에러 핸들러 설정
  - 정적 파일 서빙

#### 3. `sync-server/index.js`
- **역할**: 동기화 서버 (별도 프로세스)
- **기능**:
  - MQTT 메시지 수신 및 처리
  - 장치 데이터 캐싱
  - 알람 모니터링 및 푸시 알림
  - oneM2M 리소스 관리

#### 4. `config/index.js`
- **역할**: 전체 애플리케이션 설정 통합
- **기능**:
  - 환경 변수 로드
  - 데이터베이스, 이메일, Firebase, JWT 등 설정 통합
  - 버전 정보 관리

#### 5. `src/routes/index.js`
- **역할**: 라우팅 메인 파일
- **기능**:
  - API 라우트와 뷰 라우트 분리
  - 개발 환경에서 Swagger API 문서 제공
  - 에러 핸들러 연결

#### 6. `src/controllers/`
- **역할**: 비즈니스 로직 처리
- **구조**:
  - `auth/`: 로그인, 회원가입, 토큰 관리
  - `devices/`: 장치 제어, 데이터 조회, 알람 설정
  - `users/`: 사용자 관리 (CRUD)
  - `views/`: 웹 페이지 렌더링

#### 7. `src/core/`
- **역할**: 핵심 비즈니스 로직
- **구조**:
  - `model/`: 데이터베이스 스키마 정의
  - `repository/`: 데이터베이스 쿼리 실행
  - `service/`: 복잡한 비즈니스 로직 처리

#### 8. `src/messaging/`
- **역할**: 실시간 통신 관리
- **구조**:
  - `socket/`: Socket.io 이벤트 처리
  - `mqtt/`: MQTT 메시지 구독 및 발행

#### 9. `src/utils/bluesen/`
- **역할**: Bluesen 장치별 프로토콜 처리
- **기능**:
  - 각 장치 타입(ADS, SWF, UCX, P2, P3 등)별 통신 로직
  - 데이터 파싱 및 변환
  - oneM2M 리소스 관리

---

## 주요 기능

### 1. 사용자 인증 및 권한 관리
- **로그인/로그아웃**: JWT 기반 인증
- **토큰 관리**: Access Token, Refresh Token
- **권한 체계**: 
  - SUPER_ADMIN: 최고 관리자
  - ADMIN: 일반 관리자
  - USER: 일반 사용자
- **세부 권한**: 센서 세척, 밸브 제어, 알람 설정 등 10가지 권한

### 2. 장치 관리
- **지원 장치 타입**:
  - ADS: 수질 관리 장치
  - SWF: 정수 처리 장치
  - UCX: 통합 제어 장치
  - P2, P3: 파이프라인 모니터링 장치
- **기능**:
  - 장치 등록/수정/삭제
  - 실시간 데이터 모니터링
  - 원격 제어 (DO, AO 설정)
  - 장치 부팅 제어

### 3. 실시간 모니터링
- **Socket.io**: 웹소켓을 통한 실시간 데이터 전송
- **MQTT**: IoT 장치와의 실시간 통신
- **대시보드**: 실시간 데이터 시각화

### 4. 알람 관리
- **알람 설정**: 장치별 알람 임계값 설정
- **알람 모니터링**: 실시간 알람 상태 확인
- **알람 이력**: 과거 알람 기록 조회
- **푸시 알림**: Firebase를 통한 모바일 푸시 알림

### 5. 데이터 조회 및 분석
- **AI (Analog Input)**: 아날로그 입력 데이터
- **DI (Digital Input)**: 디지털 입력 데이터
- **AIDI**: 통합 입력 데이터
- **이력 조회**: 과거 데이터 검색 및 다운로드
- **차트**: Chart.js를 이용한 데이터 시각화

### 6. 웹 인터페이스
- **데스크톱 뷰**: 관리자용 전체 기능 인터페이스
- **모바일 뷰**: 모바일 최적화 인터페이스
- **반응형 디자인**: 다양한 화면 크기 지원

### 7. 지도 기능
- **Kakao Map API**: 장치 위치 표시
- **지도 기반 모니터링**: 지도에서 장치 상태 확인

---

## 시스템 아키텍처

### 전체 구조

```
┌─────────────┐
│   클라이언트   │ (웹 브라우저, 모바일)
└──────┬──────┘
       │ HTTPS (443)
       ↓
┌─────────────┐
│  Apache/Nginx │ (리버스 프록시)
└──────┬──────┘
       │ HTTP (9449)
       ↓
┌─────────────────────────┐
│   Web Server (PM2)      │
│  ┌───────────────────┐  │
│  │  Express App      │  │
│  │  - REST API       │  │
│  │  - Socket.io      │  │
│  │  - Views          │  │
│  └───────────────────┘  │
└───────────┬─────────────┘
            │
            ├──────────────┐
            ↓              ↓
    ┌─────────────┐  ┌─────────────┐
    │   MariaDB    │  │  Sync Server│
    │  (데이터베이스) │  │  (MQTT)    │
    └─────────────┘  └──────┬──────┘
                            │
                            ↓
                    ┌─────────────┐
                    │   MQTT      │
                    │   Broker    │
                    └──────┬──────┘
                           │
                           ↓
                    ┌─────────────┐
                    │   Mobius     │
                    │ (oneM2M)    │
                    └──────┬──────┘
                           │
                           ↓
                    ┌─────────────┐
                    │  IoT 장치들   │
                    └─────────────┘
```

### 프로세스 구조

1. **Web Server (web-server.js)**
   - PM2 클러스터 모드로 실행
   - CPU 코어 수만큼 인스턴스 생성
   - HTTP 요청 처리, Socket.io 서비스

2. **Sync Server (sync-server/index.js)**
   - 단일 프로세스로 실행
   - MQTT 메시지 수신 및 처리
   - 장치 데이터 캐싱
   - 알람 모니터링

3. **데이터 흐름**
   - IoT 장치 → MQTT → Sync Server → MariaDB
   - IoT 장치 → MQTT → Sync Server → Web Server → Socket.io → 클라이언트
   - 클라이언트 → Web Server → oneM2M → IoT 장치

### 통신 프로토콜

1. **HTTP/HTTPS**: 웹 브라우저와의 통신
2. **WebSocket (Socket.io)**: 실시간 양방향 통신
3. **MQTT**: IoT 장치와의 경량 메시지 통신
4. **oneM2M**: IoT 플랫폼 표준 프로토콜

---

## 실행 방법

### 개발 환경 실행

```bash
# 의존성 설치
npm install

# 개발 서버 실행 (nodemon 사용)
npm run dev

# 또는 PM2로 백그라운드 실행
npm run dev:bg

# 로그 확인
npm run dev:bg:logs
```

### 운영 환경 실행

```bash
# 프로덕션 모드로 시작
npm start

# 서버 중지
npm stop

# 서버 재시작
npm run restart

# 서버 리로드 (무중단)
npm run reload

# 로그 확인
npm run logs
```

### 환경 변수 설정

`.env` 파일을 생성하고 다음 변수들을 설정해야 합니다:

```env
# 애플리케이션
NODE_ENV=production
APP_PORT=9449

# 데이터베이스
DB_HOST=localhost
DB_USER=bluesen
DB_PASSWORD=!@bluesen1243

# JWT
JWT_REFRESH_SECRET_KEY=your-secret-key
JWT_ACCESS_SECRET_KEY=your-secret-key

# 이메일
EMAIL_HOST=smtp.gmail.com
EMAIL_USER=your-email@gmail.com
EMAIL_PASSWORD=your-password

# oneM2M
ONEM2M_URL=http://localhost
ONEM2M_MQTT_PROTOCOL=mqtt
ONEM2M_MQTT_HOST=localhost
ONEM2M_MQTT_PORT=1883

# Firebase
FAVICON_URL=/images/favicon.ico
KAKAO_MAP_API_KEY=your-kakao-api-key
```

---

## 주요 API 엔드포인트

### 인증 API (`/api/auth`)
- `POST /api/auth/login`: 로그인
- `POST /api/auth/logout`: 로그아웃
- `POST /api/auth/token/refresh`: 토큰 갱신

### 장치 API (`/api/devices`)
- `GET /api/devices`: 장치 목록 조회
- `GET /api/devices/ADS/:deviceSrn`: 특정 장치 정보
- `POST /api/devices/ADS/:deviceSrn/refresh`: 데이터 갱신
- `POST /api/devices/ADS/:deviceSrn/DO`: 디지털 출력 제어

### 사용자 API (`/api/users`)
- `GET /api/users`: 사용자 목록
- `POST /api/users`: 사용자 추가
- `PUT /api/users/:userIdx`: 사용자 정보 수정

---

## 보안 기능

1. **Helmet**: HTTP 보안 헤더 설정
2. **Rate Limiting**: 요청 제한 (Slow Down)
3. **JWT 인증**: 토큰 기반 인증
4. **Bcrypt**: 비밀번호 암호화
5. **HTTPS**: SSL/TLS 암호화 통신
6. **CORS**: Cross-Origin 리소스 공유 제어

---

## 로깅 시스템

- **Winston**: 로그 라이브러리
- **Daily Rotate File**: 일별 로그 파일 생성
- **로그 위치**: `/logs/` 디렉토리
- **로그 파일**:
  - `app-[날짜].log`: 일반 로그
  - `error-[날짜].log`: 에러 로그

---

## 데이터베이스 구조

주요 테이블:
- `users`: 사용자 정보
- `devices`: 장치 정보
- `alarm_items`: 알람 항목
- `sessions`: 세션 정보
- `verification_codes`: 인증 코드
- `password_reset_tokens`: 비밀번호 재설정 토큰

---

## 문제 해결

### 일반적인 문제

1. **데이터베이스 연결 실패**
   - MariaDB 서비스 상태 확인
   - 데이터베이스 사용자 권한 확인
   - 방화벽 설정 확인

2. **MQTT 연결 실패**
   - Mosquitto 서비스 상태 확인
   - MQTT 브로커 설정 확인

3. **포트 충돌**
   - 다른 프로세스가 포트를 사용 중인지 확인
   - `netstat -tulpn | grep 9449` 명령어로 확인

---

## 참고 자료

- **프로젝트 README**: `readme.md` 파일 참조
- **API 문서**: 개발 환경에서 `/docs` 접속
- **구글 드라이브**: 프로젝트 관련 문서

---

## 결론

Bluesen RMS는 IoT 장치를 원격으로 관리하고 모니터링하는 종합적인 웹 기반 시스템입니다. Node.js와 Express를 기반으로 하며, 실시간 통신을 위해 Socket.io와 MQTT를 사용합니다. 다양한 장치 타입을 지원하며, 웹과 모바일 인터페이스를 모두 제공합니다.

이 문서는 프로젝트의 전체적인 구조와 기능을 이해하는 데 도움이 되도록 작성되었습니다. 더 자세한 내용은 각 파일의 주석과 코드를 참조하시기 바랍니다.

