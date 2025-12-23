# bluesen-rms: Bluesen Remote Management System
Ubuntu 서버에서 필요한 모든 구성 요소를 순차적으로 설치하고 설정하는 방법을 제공.

- 블루센 원격 관리시스템.
- oneM2M 표준의 keti에서 개발한 [Mobius](https://github.com/IoTKETI/Mobius) 서버 필요.
- [mariadb >= 10.11.10](https://mariadb.com/kb/en/release-notes-mariadb-1011-series/) 필요
- Node.js([nvm](https://github.com/nvm-sh/nvm?tab=readme-ov-file#install--update-script)을 통한 관리) 필요.
- MQTT 브로커 (Mosquitto)
- 웹 서버 (Apache2 or Nginx)
- SSL 인증서 (Let's Encrypt)
- Firebase 설정 (Admin SDK 및 Web SDK)
- 실 서버 상수 값(바뀔 경우 수정해야함):
  - 도메인 : `remote.bluesen.com`
  - IP : `59.25.204.246`
  - DB USER(`bluesen`) PASSWORD : `!@bluesen1243`
- 개발서버:
  - 도메인 : `bluesen.brighten.team`
  - IP: `210.90.113.84`
  - 최고관리자:
    - ID: superadmin
    - PW: Superadmin0825!@
  - 코드위치: `/home/bluesen-rms`
  - 코드실행: `npm run dev:bg`
  - 로그확인: `npm run dev:bg:logs`
  - 프로세스 확인: `pm2 monit`
----------------------

## 1. 시스템 초기 설정

### 1.1. 모든 `bash` 명령어는 `root` 권한으로 진행
```bash
sudo su
```

### 1.2. 기본 시스템 업데이트 및 미러서버 설정

```bash
# sources.list 카카오 미러서버로 변경
$ sed -i 's/kr.archive.ubuntu.com/mirror.kakao.com/g' /etc/apt/sources.list
$ sed -i 's/archive.ubuntu.com/mirror.kakao.com/g' /etc/apt/sources.list
$ sed -i 's/ports.ubuntu.com/ftp.harukasan.org/g' /etc/apt/sources.list

# 시스템 업데이트 및 업그레이드
apt update
apt upgrade -y

# 기본 유틸리티 설치
apt install -y curl wget git vim htop net-tools
```

## 2. MariaDB 설치 및 초기 설정

### 2.1. MariaDB 설치

```bash
# MariaDB 9.11 저장소 추가
curl -LsS https://r.mariadb.com/downloads/mariadb_repo_setup | bash -s -- --mariadb-server-version="mariadb-10.11"

# MariaDB 설치
apt install -y mariadb-server mariadb-client

# MariaDB 서비스 활성화 및 시작
systemctl enable mariadb
systemctl start mariadb
```

### 2.2. MariaDB 초기 보안 설정

```bash
# 보안 설정 실행
mysql_secure_installation
```

설정시 다음과 같이 응답하세요:
- Enter current password for root (enter for none): (Enter 입력)
- Switch to unix_socket authentication [Y/n]: Y
- Remove anonymous users? [Y/n]: Y
- Disallow root login remotely? [Y/n]: Y
- Remove test database and access to it? [Y/n]: Y
- Reload privilege tables now? [Y/n]: Y

### 2.3. `bluesen` 사용자 생성

```bash
# MariaDB 접속
mysql -u root -p
```
아래 명령어는 MariaDB 콘솔에서 실행.
```sql
CREATE USER 'bluesen'@'%' IDENTIFIED BY '!@bluesen1243';

CREATE DATABASE IF NOT EXISTS mobiusdb;

EXIT;
```

### 2.4. Event Scheduler 영구 활성화

```bash
# my.cnf 파일 편집
cat >> /etc/mysql/my.cnf << EOF
[mysqld]
event_scheduler = on
EOF

# MariaDB 재시작
systemctl restart mariadb
```

### 2.5. SSL 설정 (원격 접속이 필요한 경우)

```bash
# SSL 인증서 디렉토리 생성
mkdir -p /etc/mysql/ssl
cd /etc/mysql/ssl

# CA 인증서 생성
openssl genrsa 2048 > ca-key.pem
openssl req -new -x509 -nodes -days 3650 -key ca-key.pem -out ca-cert.pem -subj "/CN=MariaDB-CA"

# 서버 인증서 생성
openssl req -newkey rsa:2048 -days 3650 -nodes -keyout server-key.pem -out server-req.pem -subj "/CN=59.25.204.246"
openssl x509 -req -in server-req.pem -days 3650 -CA ca-cert.pem -CAkey ca-key.pem -set_serial 01 -out server-cert.pem

# 클라이언트 인증서 생성
openssl req -newkey rsa:2048 -days 3650 -nodes -keyout client-key.pem -out client-req.pem -subj "/CN=MariaDB-Client"
openssl x509 -req -in client-req.pem -days 3650 -CA ca-cert.pem -CAkey ca-key.pem -set_serial 02 -out client-cert.pem

# 권한 설정
chown -R mysql:mysql /etc/mysql/ssl
chmod 600 /etc/mysql/ssl/ca-key.pem /etc/mysql/ssl/server-key.pem /etc/mysql/ssl/client-key.pem
chmod 644 /etc/mysql/ssl/ca-cert.pem /etc/mysql/ssl/server-cert.pem /etc/mysql/ssl/client-cert.pem
```

관리자 권한으로 `/etc/mysql/my.cnf` 파일에서 `[mysqld]` 부분에 새 설정 추가
```bash
sudo vi /etc/mysql/my.cnf
```
```/etc/mysql/my.cnf
[mysqld]
# ... 이전에 설정한 내용 유지
ssl
ssl-ca = /etc/mysql/ssl/ca-cert.pem
ssl-cert = /etc/mysql/ssl/server-cert.pem
ssl-key = /etc/mysql/ssl/server-key.pem
require_secure_transport = ON
```
저장 후
```bash
# MariaDB 재시작
systemctl restart mariadb
```

만약 `bluesen` 사용자가 외부 접속시 SSL 연결을 강제하고자 한다면
```sql
ALTER USER 'bluesen'@'%' REQUIRE SSL;

FLUSH PRIVILEGES;
```

### 2.6. 최대 연결 설정
```bash
# MariaDB 접속
mysql -u root -p
```
아래 명령어는 MariaDB 콘솔에서 실행.
```sql
-- 최대 연결 수 확인
SHOW VARIABLES LIKE 'max_connections';
```
아래 명령어는 터미널에서 실행.
```bash
node -e "const os=require('os');console.log(os.cpus().length)"
# 출력 결과 예시) 24
```

`Mobius`와 `bluesen-rms`는 클러스터로 실행되어 각각의 cpu 코어 위에 DB 연결을 수행함.   
따라서 아래의 계산 결과가 `max_connections` 낮다면 상승 시켜야 함.   

Mobius 필요 커넥션 = (CPU 코어의 개수 + 1) * 100
bluesen-rms 웹 셔버 커넥션 = CPU 코어의 개수 * 10(변동)
bluesen-rms 동기화 셔버 커넥션 = 10(변동)
최소 필요 커넥션 = Mobius 필요 커넥션 + bluesen-rms 웹 셔버 커넥션 + bluesen-rms 동기화 셔버 커넥션 + 10(여유분)
ex) 510 = ((24 + 1) * 100) + (24 * 10) + 10 + 10

### 2.6.1. 최대 커넥션 개수 수정
관리자 권한으로 `/etc/mysql/my.cnf` 파일에서 `[mysqld]` 부분에 새 설정 추가
```bash
sudo vi /etc/mysql/my.cnf
```

```/etc/mysql/my.cnf
[mysqld]
# ... 이전에 설정한 내용 유지
max_connections = 600;
```

저장 후

```bash
# MariaDB 재시작
systemctl restart mariadb
```

### 2.7. 설정 확인
```bash
# MariaDB 접속
mysql -u root -p
```
아래 명령어는 MariaDB 콘솔에서 실행.
```sql
-- SSL 설정 확인
SHOW VARIABLES LIKE '%ssl%';

-- 이벤트 스케줄러 상태 확인
SHOW VARIABLES LIKE 'event_scheduler';
```

### 2.8. 외부 접속 허용 설정(필요시)
```bash
# MariaDB 설정 파일 수정
sudo vi /etc/mysql/mariadb.conf.d/50-server.cnf
```
```txt
# 이 부분을 찾아서 수정 또는 주석 처리
# bind-address = 127.0.0.1
bind-address = 0.0.0.0 # 이 부분을 추가
```
```bash
# 저장 후 bash에서 MariaDB 재시작
sudo systemctl restart mariadb
```

## 3. Apache2 or Nginx, Let's Encrypt, Mosquitto, Node.js(NVM) 설치

### 3.1. Apache2 설치 및 설정

```bash
# Apache2 설치
apt install -y apache2

# 필요한 모듈 활성화
a2enmod ssl proxy proxy_http rewrite headers proxy_wstunnel

# 방화벽 설정 (필요시)
ufw allow 'Apache Full'

# Apache2 서비스 시작
systemctl enable apache2
systemctl restart apache2
```

### 3.2. Let's Encrypt 설치

```bash
# Certbot 설치
apt install -y certbot python3-certbot-apache
```

### 3.3. Mosquitto MQTT 브로커 설치

```bash
# Mosquitto 설치
apt install -y mosquitto mosquitto-clients

# Mosquitto 서비스 재시작
systemctl enable mosquitto
systemctl restart mosquitto
```

### 3.3.1. 인증서 설정(선택)

```bash
# Mosquitto 인증서 디렉토리 생성
mkdir -p /etc/mosquitto/certs
cd /etc/mosquitto/certs

# CA 인증서 및 키 생성
openssl genrsa -out ca-key.pem 2048
openssl req -new -x509 -days 3650 -key ca-key.pem -out ca-cert.pem -subj "/CN=Mosquitto-CA"

# 서버 인증서 및 키 생성
openssl req -newkey rsa:2048 -days 3650 -nodes -keyout server-key.pem -out server-req.pem -subj "/CN=59.25.204.246"
openssl x509 -req -in server-req.pem -CA ca-cert.pem -CAkey ca-key.pem -set_serial 01 -out server-cert.pem -days 3650

# 적절한 권한 설정
chown mosquitto:mosquitto /etc/mosquitto/certs/*.pem
chmod 600 /etc/mosquitto/certs/server-key.pem ca-key.pem
chmod 644 /etc/mosquitto/certs/ca-cert.pem server-cert.pem
```

### 3.3.2. MQTT 설정

```bash
# 구성 파일 생성
cat > /etc/mosquitto/conf.d/default.conf << EOF
# 일반 MQTT 리스너 설정
listener 1883 0.0.0.0

# 보안 리스너 설정 (MQTTS, 필요시 설정)
listener 8883 0.0.0.0
cafile /etc/mosquitto/certs/ca-cert.pem
certfile /etc/mosquitto/certs/server-cert.pem
keyfile /etc/mosquitto/certs/server-key.pem
tls_version tlsv1.2

# 익명 접속 허용
allow_anonymous true
EOF

systemctl restart mosquitto
```

### 3.4. Node.js 설치 (NVM 이용)

```bash
# NVM 설치
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.2/install.sh | bash
source ~/.bashrc

# Mobius nodejs 버전
nvm install lts/erbium
```

### 3.5. Apache2 프록시 및 SSL 설정
```bash
# HTTP -> HTTPS 리다이렉션 설정
cat > /etc/apache2/sites-available/bluesen-rms.conf << EOF
<VirtualHost *:80>
    ServerName remote.bluesen.com
    
    RewriteEngine On
    RewriteCond %{HTTPS} off
    RewriteRule ^ https://%{HTTP_HOST}%{REQUEST_URI} [L,R=301]
    
    ErrorLog \${APACHE_LOG_DIR}/bluesen-rms-error.log
    CustomLog \${APACHE_LOG_DIR}/bluesen-rms-access.log combined
</VirtualHost>
EOF

# 사이트 활성화
a2ensite bluesen-rms.conf

# Apache 설정 테스트
apache2ctl configtest

# Apache 재시작
systemctl restart apache2

# 인증서 발급
certbot --apache -d remote.bluesen.com --agree-tos --non-interactive

# HTTPS 프록시 설정 (certbot이 생성한 설정 파일 수정)
SSL_CONF="/etc/apache2/sites-available/remote.bluesen.com-le-ssl.conf"
sed -i '/<VirtualHost \*:443>/a \
    ProxyPreserveHost On\
    ProxyPass / http://localhost:9449/\
    ProxyPassReverse / http://localhost:9449/\
    \
    RewriteEngine On\
    RewriteCond %{HTTP:Upgrade} =websocket [NC]\
    RewriteRule /(.*) ws://localhost:9449/$1 [P,L]\
    \
    RequestHeader set X-Forwarded-Proto "https"\
    RequestHeader set X-Forwarded-Port "443"' ${SSL_CONF}

# Apache 재시작
apache2ctl configtest
systemctl restart apache2

# 자동 갱신 설정 확인
certbot renew --dry-run

# 인증서 자동 갱신 크론 작업 추가
echo "0 3 * * * certbot renew --quiet --post-hook 'systemctl reload apache2'" | tee -a /etc/crontab
```

### 3.6. Nginx 설치 및 설정 (Apache2 대체용)

**주의**: UDP 프록시의 지원을 원할 경우 [3.6.3. 문서](#363-mobius-coap-or-http-프록시-설정-선택사항)를 참고해 주세요.

### 3.6.1. Apache2 비활성화 및 Nginx 설치

```bash
# Apache2 중지 및 비활성화 (선택적)
systemctl stop apache2
systemctl disable apache2

# Nginx 설치
apt update
apt install -y nginx

# 방화벽 설정 (필요시)
ufw allow 'Nginx Full'

# Nginx 서비스 시작
systemctl enable nginx
systemctl start nginx
```

### 3.6.2. Let's Encrypt 인증서 발급 (Nginx 용)

```bash
# Nginx 기본 설정 최적화 (/etc/nginx/nginx.conf)
sed -i 's/worker_connections 768;/worker_connections 1024;/' /etc/nginx/nginx.conf
sed -i 's/# multi_accept on;/multi_accept on;/' /etc/nginx/nginx.conf
sed -i '/tcp_nopush on;/a \\ttcp_nodelay on;\n\tkeepalive_timeout 65;' /etc/nginx/nginx.conf
sed -i 's/# server_tokens off;/server_tokens off;/' /etc/nginx/nginx.conf
sed -i 's/^\s*gzip on;/# gzip on;/' /etc/nginx/nginx.conf

# 설정 변경 확인
grep -A 2 "worker_connections" /etc/nginx/nginx.conf
grep -A 5 "tcp_nopush" /etc/nginx/nginx.conf
grep "gzip" /etc/nginx/nginx.conf

# NGINX 설정 테스트
nginx -t

# default 설정 파일 백업
cp /etc/nginx/sites-available/default /etc/nginx/sites-available/default.bak

# default 설정 파일 수정
cat > /etc/nginx/sites-available/default << 'EOF'
# Default server configuration
server {
    listen 80 default_server;
    listen [::]:80 default_server;

    # 모든 요청을 remote.bluesen.com으로 리다이렉트
    server_name _;
    return 301 https://remote.bluesen.com$request_uri;

    # 로그 설정
    access_log /var/log/nginx/default-redirect-access.log;
    error_log /var/log/nginx/default-redirect-error.log;
}

# HTTPS default server configuration
server {
    listen 443 ssl default_server;
    listen [::]:443 ssl default_server;
    
    server_name _;
    
    # 자체 서명 인증서 사용
    include snippets/snakeoil.conf;
    
    # 모든 요청을 remote.bluesen.com으로 리다이렉트
    return 301 https://remote.bluesen.com$request_uri;
    
    # 로그 설정
    access_log /var/log/nginx/default-ssl-redirect-access.log;
    error_log /var/log/nginx/default-ssl-redirect-error.log;
}
EOF

# Nginx 설정 테스트
nginx -t

# Certbot 설치
apt install -y certbot

# 기본 Nginx 설정 생성
cat > /etc/nginx/sites-available/bluesen-rms << EOF
server {
    listen 80;
    server_name remote.bluesen.com;

    location /.well-known/ {
        root /var/www/html;
        try_files $uri $uri/ =404;
    }
    
    location / {
        proxy_pass http://localhost:9449;
        proxy_http_version 1.1;
        proxy_set_header Upgrade \$http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$scheme;
        proxy_cache_bypass \$http_upgrade;
        proxy_read_timeout 86400;
    }
    
    # 로그 설정
    access_log /var/log/nginx/bluesen-rms-access.log;
    error_log /var/log/nginx/bluesen-rms-error.log;
}
EOF

# 설정 활성화
ln -s /etc/nginx/sites-available/bluesen-rms /etc/nginx/sites-enabled/

# Nginx 설정 테스트
nginx -t

# Nginx 재시작
systemctl restart nginx

# 인증서 발급
# Certbot이 자동으로 Nginx 설정을 수정하여 SSL 설정을 추가합니다
certbot certonly --webroot -w /var/www/html -d remote.bluesen.com --agree-tos --non-interactive

# 자동 갱신 확인
certbot renew --dry-run

# 인증서 자동 갱신 크론 작업 추가
echo "0 3 * * * certbot renew --quiet --post-hook 'systemctl reload nginx'" | tee -a /etc/crontab
```

### 3.6.3. Mobius CoAP OR HTTP 프록시 설정 (선택사항)

### 3.6.3.1. 현재까지 작업된 Nginx 설정 백업
```bash
# Nginx 설정 백업
cp -r /etc/nginx /etc/nginx.backup
```

### 3.6.3.2. 기존 Nginx 제거
```bash
# Nginx 중지
systemctl stop nginx

# 설치된 Nginx 패키지 제거
apt remove nginx nginx-full nginx-common
rm -rf /etc/nginx
```

### 3.6.3.3. 빌드 의존성 설치
```bash
# 빌드에 필요한 패키지 설치
apt update
apt install -y build-essential libpcre3 libpcre3-dev zlib1g zlib1g-dev libssl-dev libgd-dev libxml2 libxml2-dev uuid-dev
```

### 3.6.3.4. Nginx 소스코드 다운로드 및 컴파일
```bash
# 소스코드 다운로드
cd /usr/local/src
wget https://nginx.org/download/nginx-1.26.3.tar.gz
tar -zxvf nginx-1.26.3.tar.gz
cd nginx-1.26.3

# 컴파일 옵션 설정 및 빌드 - 중요: 커스텀 모듈 경로 추가
./configure \
  --prefix=/usr/share/nginx \
  --sbin-path=/usr/sbin/nginx \
  --modules-path=/usr/lib/nginx/modules \
  --conf-path=/etc/nginx/nginx.conf \
  --error-log-path=/var/log/nginx/error.log \
  --http-log-path=/var/log/nginx/access.log \
  --pid-path=/var/run/nginx.pid \
  --lock-path=/var/lock/nginx.lock \
  --user=www-data \
  --group=www-data \
  --build=Ubuntu \
  --with-http_ssl_module \
  --with-http_v2_module \
  --with-http_realip_module \
  --with-http_addition_module \
  --with-http_sub_module \
  --with-http_dav_module \
  --with-http_flv_module \
  --with-http_mp4_module \
  --with-http_gunzip_module \
  --with-http_gzip_static_module \
  --with-http_random_index_module \
  --with-http_secure_link_module \
  --with-http_stub_status_module \
  --with-http_auth_request_module \
  --with-http_image_filter_module \
  --with-threads \
  --with-stream \
  --with-stream_ssl_module \
  --with-stream_ssl_preread_module \
  --with-stream_realip_module \
  --with-mail \
  --with-mail_ssl_module \
  --with-file-aio \
  --with-ipv6

# 컴파일 및 설치
make
make install
```

### 3.6.3.5. systemd 서비스 설정
```bash
# Systemd 서비스 파일 생성
cat > /lib/systemd/system/nginx.service << 'EOF'
[Unit]
Description=The NGINX HTTP and reverse proxy server
After=syslog.target network-online.target remote-fs.target nss-lookup.target
Wants=network-online.target

[Service]
Type=forking
PIDFile=/run/nginx.pid
ExecStartPre=/usr/sbin/nginx -t
ExecStart=/usr/sbin/nginx
ExecReload=/usr/sbin/nginx -s reload
ExecStop=/bin/kill -s QUIT $MAINPID
PrivateTmp=true

[Install]
WantedBy=multi-user.target
EOF
```

### 3.6.3.6. 설정 복원 및 서비스 시작
```bash
# 필요한 디렉토리 생성
mkdir -p /var/log/nginx

# 백업했던 설정 확인 및 필요한 부분 복원
cp -r /etc/nginx.backup/conf.d /etc/nginx/
cp -r /etc/nginx.backup/sites-available /etc/nginx/
cp -r /etc/nginx.backup/sites-enabled /etc/nginx/
cp -r /etc/nginx.backup/snippets /etc/nginx/

cp /etc/nginx/nginx.conf /etc/nginx/nginx.conf.backup

sed -i 's/#user  nobody;/user  www-data;/' /etc/nginx/nginx.conf
sed -i 's/worker_processes  1;/worker_processes  auto;/' /etc/nginx/nginx.conf
sed -i 's/#pid        logs/nginx.pid;/pid /run/nginx.pid;/' /etc/nginx/nginx.conf
sed -i 's/worker_connections  1024;/worker_connections  1024;\n\tmulti_accept on;/' /etc/nginx/nginx.conf
sed -i 's/#tcp_nopush     on;/tcp_nopush     on;\n\ttcp_nodelay on;/' /etc/nginx/nginx.conf
sed -i 's/keepalive_timeout  65;/keepalive_timeout  65;\n\ttypes_hash_max_size 2048;\n\tserver_tokens off;/' /etc/nginx/nginx.conf
sed -i '/^[[:space:]]*server[[:space:]]*{/,/^[[:space:]]*}/d' /etc/nginx/nginx.conf
sed -i '/#gzip  on;/a \
\tssl_protocols TLSv1 TLSv1.1 TLSv1.2 TLSv1.3; # Dropping SSLv3, ref: POODLE\
\tssl_prefer_server_ciphers on;\
\
\taccess_log /var/log/nginx/access.log;\
\terror_log /var/log/nginx/error.log;\
\
\tinclude /etc/nginx/sites-enabled/*;' nginx.conf

# Nginx 설정 테스트
nginx -t

# 서비스 활성화 및 시작
systemctl daemon-reload
systemctl enable nginx
systemctl start nginx
```

### 3.6.3.7. UDP/TCP 프록시 설정 방법
```bash
# Mobius CoAP UDP 프록시 설정 (Stream 모듈)
cat > /etc/nginx/sites-available/mobius-tcp << 'EOF'
# HTTP 요청을 프록시
server {
    listen 7580;
    server_name _;

    location / {
        proxy_pass http://localhost:7579;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    }
}
EOF

mkdir -p /etc/nginx/stream-enabled
cat > /etc/nginx/stream-enabled/mobius-udp << 'EOF'
stream {
    upstream coap_backend {
        server 127.0.0.1:7579;
    }

    server {
        listen 7580 udp;
        proxy_pass coap_backend;
    }
}
EOF

if ! grep -q "include /etc/nginx/stream-enabled/*;" /etc/nginx/nginx.conf; then
    echo -e "\ninclude /etc/nginx/stream-enabled/*;" >> /etc/nginx/nginx.conf
fi


ln -s /etc/nginx/sites-available/mobius-tcp /etc/nginx/sites-enabled/
```

### 3.6.3.8. nginx 설정 확인 및 적용
```bash
# Nginx 설정 테스트
nginx -t

# Nginx 재시작
systemctl reload nginx

# 연결 상태 확인
ss -tulpn | grep 7580
```

## 4. Mobius 설치 및 설정

```bash
# Mobius 저장소 클론
cd /opt
git clone https://github.com/IoTKETI/Mobius.git

# 데이터베이스 초기화 파일 수정
sed -i 's/utf8mb4_0900_ai_ci/utf8mb4_unicode_520_ci/g' /opt/Mobius/mobius/mobiusdb.sql

# 데이터베이스 생성
mysql -u bluesen -p mobiusdb < /opt/Mobius/mobius/mobiusdb.sql

# 데이터베이스 접속 정보 수정
sed -i $'s/db.connect(usedbhost, 3306, \'root\'/db.connect(usedbhost, 3306, \'bluesen\'/g' /opt/Mobius/app.js

# 비밀번호 설정 변경
sed -i 's/conf.dbpass = "dksdlfduq2";/conf.dbpass = "!@bluesen1243";/g' /opt/Mobius/mobius.js

# 데이터베이스 연결 제한 조정 (connectionLimit 100 -> 20으로 변경)
sed -i 's/connectionLimit: 100,/connectionLimit: 20,/g' /opt/Mobius/mobius/db_action.js

# .nvm 설정 파일 추가
echo "v12.22.12" > /opt/Mobius/.nvmrc

cd Mobius

# NVM 사용 설정
nvm install
nvm use

# 의존성 설치
npm install --unsafe-perm
```

### 4.1. HTTPS 설정(선택사항)
```bash
# https를 사용하도록 파일 수정
sed -i $'s/use_secure === \'disable\'/use_secure !== \'disable\'/g' /opt/Mobius/app.js

# CA 개인키 및 인증서 생성
openssl req -x509 -nodes -newkey rsa:4096 -days 3650 -keyout /tmp/ca-key.pem -out /opt/Mobius/ca-crt.pem -subj "/CN=Mobius-CA"
# 서버 개인키 생성
openssl genrsa -out /opt/Mobius/server-key.pem 4096
# CSR 생성
openssl req -new -key /opt/Mobius/server-key.pem -out /tmp/server.csr -subj "/CN=59.25.204.246"

# CA로 서버 인증서 서명
openssl x509 -req -in /tmp/server.csr -CA /opt/Mobius/ca-crt.pem -CAkey /tmp/ca-key.pem \
  -CAcreateserial -out /opt/Mobius/server-crt.pem -days 3650

# 적절한 소유권 및 권한 설정
chown root:root /opt/Mobius/ca-crt.pem /opt/Mobius/server-crt.pem /opt/Mobius/server-key.pem
chmod 644 /opt/Mobius/ca-crt.pem /opt/Mobius/server-crt.pem
chmod 600 /opt/Mobius/server-key.pem  # 개인키는 더 제한적인 권한 설정

# 작업 중 생성된 임시 파일 삭제
rm -f /tmp/server.csr /tmp/ca-key.pem
```

## 5. Bluesen-RMS 설치 및 설정

### 5.1. 저장소 클론 및 의존성 설치

```bash
# 저장소 클론
cd /opt
# 권한이 없을 경우, 소스코드 zip 파일을 여기에 압축해제
git clone https://gitlab.brighten.co.kr/kjg/bluesen-rms.git
cd bluesen-rms

# 데이터베이스 생성
mysql -u bluesen -p < /opt/bluesen-rms/db/debug.init.sql
# 또는 /opt/bluesen-rms/db/releases 폴더를 참조

# NVM 사용 설정
nvm install
nvm use

# 프로세스 관리자 설치
npm install -g pm2

# 의존성 설치
npm install
```

### 5.2. 환경 변수 설정

```bash
# .env 파일 생성
cp .env.example .env
sudo vi .env
```

### 5.2.1. 환경변수 설명
### 5.2.1.1. 애플리케이션 설정
| 변수명 | 필수여부 | 기본값 | 설명 |
|--------|----------|---------|------|
| NODE_ENV | 선택 | production | 실행 환경 설정 (development/production) |
| APP_PORT | 선택 | 9449 | 서버 실행 포트 |
| KEY | 선택 | - | SSL 키 파일 경로 |
| CERT | 선택 | - | SSL 인증서 파일 경로 |

### 5.2.1.2. 이메일 설정
| 변수명 | 필수여부 | 기본값 | 설명 |
|--------|----------|---------|------|
| EMAIL_HOST | **필수** | - | smtp 호스트 명(ex: smtp.gmail.com) |
| EMAIL_PORT | 선택 | - | smtp 포트 번호 |
| EMAIL_NAME | 선택 | 블루센 | 사용자 이름 |
| EMAIL_USER | **필수** | - | 사용자 이메일 |
| EMAIL_PASSWORD | **필수** | - | 사용자 비밀번호 |
| EMAIL_SECURE | 선택 | - |  ssl 또는 tls 유무(true\|false), 현재 무조건 false 들어감 작동 X |

### 5.2.1.3. 데이터베이스 설정
| 변수명 | 필수여부 | 기본값 | 설명 |
|--------|----------|---------|------|
| DB_HOST | 선택 | localhost | 데이터베이스 호스트 주소 |
| DB_USER | 선택 | root | 데이터베이스 사용자 이름 |
| DB_PASSWORD | **필수** | - | 데이터베이스 비밀번호 |
| DB_CONNECTION_LIMIT | 선택 | 10 | 최대 데이터베이스 연결 수 |
| SYNC_SERVER_DB_CONNECTION_LIMIT | 선택 | 10 | 동기화 서버의 최대 데이터베이스 연결 수 |

### 5.2.1.4. JWT 설정
| 변수명 | 필수여부 | 기본값 | 설명 |
|--------|----------|---------|------|
| JWT_ISSUER | 선택 | brigiten.co.kr | JWT 토큰 발행자 |
| JWT_ACCESS_SECRET_KEY | 선택 | - | Access 토큰 암호화 키 |
| JWT_REFRESH_SECRET_KEY | **필수** | - | Refresh 토큰 암호화 키 |
| JWT_PERMISSION_SECRET_KEY | 선택 | - | 권한 토큰 암호화 키 |
| JWT_ACCESS_EXPIRE_DELTA | 선택 | 15m | Access 토큰 만료 시간 |
| JWT_REFRESH_EXPIRE_DELTA | 선택 | 7d | Refresh 토큰 만료 시간 |

### 5.2.1.5. oneM2M 설정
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

### 5.2.1.6. 기타 설정
| 변수명 | 필수여부 | 기본값 | 설명 |
|--------|----------|---------|------|
| FAVICON_URL | **필수** | - | FCM 푸시 알림 전송시 포함될 아이콘 경로(웹에서만 필요) |
| SLOW_DOWN_DELAY_AFTER | 선택 | 100 | 1분에 몇개의 요청을 최대 속도로 받을지 정합니다. |
| MAX_MEMORY_RESTART_MEGA_BYTE | 선택 | 500 | 웹 서버 클러스터가 재시작되는 최대 메모리 (기본 500메가) |
| SYNC_SERVER_KILL_TIMEOUT | 선택 | 30000 | 동기화 서버 종료시 클린 작업을 얼마나 기다릴지 정합니다.(기본값 30초) |
| SYNC_SERVER_DUPLICATED_TTL | 선택 | 20 | 동기화 서버의 중복 확인 캐쉬의 유지시간을 정합니다.(기본값 20초) |
| SYNC_SERVER_DUPLICATED_CLEAN_PERIOD | 선택 | 120 | 동기화 서버의 중복 확인 캐쉬의 메모리 정리 간격을 정합니다.(기본값 120초) |
| SYNC_SERVER_MAX_MEMORY_RESTART_MEGA_BYTE | 선택 | 500 | 동기화 서버 클러스터가 재시작되는 최대 메모리 (기본 500메가) |
| ALARM_CHECK_NOTIFICATION_INTERVAL_MS | 선택 | 60000 | 확인하지 않은 경보가 존재할 때 반복해서 알림을 보내는 주기 (기본 60000ms) |
| LAST_MUNUAL_FILE_NAME | 선택 | 블루센원격관리시스템매뉴얼_v2.pdf | 마지막 버전의 메뉴얼 파일 명 지정 |
| KAKAO_MAP_API_KEY | **필수** | - | 카카오 지도 API 키 |

### 5.2.2. `Secret Key` 생성
cli에서 `Secret Key`를 생성하고자 한다면 아래 명령어를 사용할 수 있다.
```bash
node -e "const crypto = require('crypto'); const secretKey = crypto.randomBytes(64).toString('hex'); console.log(secretKey);"
```

### 5.3. Firebase 설정

```bash
# Admin SDK 설정
cp firebase.admin.sdk.json.example firebase.admin.sdk.json

# Web SDK 설정
cp firebase.web.sdk.js.example firebase.web.sdk.js

# 각 파일을 Firebase 콘솔에서 생성한 설정으로 수정하세요
```

### 5.3.1. admin adk config 설정
1. [firebase](https://console.firebase.google.com/u/0/)로 접속 및 프로젝트 선택(또는 생성)
2. 프로젝트 설정 -> 서비스 계정 -> 새 비공개 키 생성(못찾을 경우) 후 생성된 json 데이터를 복사하여 파일에 붙여 넣으세요.

### 5.3.2. web sdk config 설정
1. [firebase](https://console.firebase.google.com/u/0/)로 접속 및 프로젝트 선택(또는 생성)
2. 프로젝트 설정 -> 일반 -> 웹 앱이 없을 경우 앱 추가 ->  sdk 설정 및 구성 -> 구성 -> `const firebaseConfig = { ... }` 부분을 복사하여 파일의 동일한 부분에 붙여 넣으세요.

## 6. DB `bluesen` 사용자에 테이블 연결
```bash
# MariaDB 접속
mysql -u root -p
```
아래 명령어는 MariaDB 콘솔에서 실행.
```sql
-- bluesen 사용자에게 mobiusdb 데이터베이스에 대한 권한 부여
GRANT ALL PRIVILEGES ON mobiusdb.* TO 'bluesen'@'%';

-- bluesen 사용자에게 bluesen_rms 데이터베이스에 대한 권한 부여
GRANT ALL PRIVILEGES ON bluesen_rms.* TO 'bluesen'@'%';

-- 변경사항 적용
FLUSH PRIVILEGES;
```

## 7. Mobius 실행 및 서비스 등록

아래의 텍스트를 복사.
```txt
[Unit]
Description=Mobius Server
After=network.target

[Service]
Type=simple
User=root
WorkingDirectory=/opt/Mobius
ExecStart=/root/.nvm/versions/node/v12.22.12/bin/node mobius.js
Restart=always
RestartSec=10
StandardOutput=syslog
StandardError=syslog
SyslogIdentifier=mobius

[Install]
WantedBy=multi-user.target
```
`mobius.service` 파일 생성 및 편집 시작
```bash
sudo vi /etc/systemd/system/mobius.service
```
입력모드에서  마우스 오른쪽 버튼 클릭 또는 Shift+Insert 키를 사용하여 붙여넣기   
저장 후 아래 쉘 명령어 실행
```bash
sudo systemctl daemon-reload
sudo systemctl enable mobius.service
sudo systemctl start mobius.service
```

### 7.1. 로그 확인
```bash
sudo journalctl -u mobius.service

# 실시간 로그 확인
sudo journalctl -u mobius.service -f
```

## 8. bluesen-rms 실행 및 서비스 등록

```bash
# 소스코드로 이동
cd /opt/bluesen-rms

# NVM 사용 설정
nvm use
```

### 8.1. 개발환경 실행
```bash
# nodemon을 통한 개발 서버 실행
npm run dev

# PM2를 통한 백그라운드 개발 서버 실행
npm run dev:bg

# 개발환경 서버 리로드
npm run dev:bg:reload

# 백그라운드 개발 서버 중지
npm run dev:bg:stop

# 백그라운드 개발 서버 로그 확인
npm run dev:bg:logs
```

### 8.2. 운영환경 실행
```bash
# PM2 클러스터 모드로 서버 실행
npm start

# 서버 중지
npm stop

# 운영서버 리로드
npm run reload

# 운영서버 정지
npm run stop

# 운영 서버 로그 확인
npm run prod:logs
```

### 8.3. 서비스 등록
pm2로 운영중인 경우에만 가능.
```bash
pm2 startup
```
아래의 형식으로 나올 경우(예시)
```bash
[PM2] You have to run this command as root. Execute the following command:
      sudo su -c "env PATH=$PATH:/home/unitech/.nvm/versions/node/v14.3/bin pm2 startup <distribution> -u <user> --hp <home-path>
```
표시된 명령을 터미널에 복사/붙여넣기(예시)
```bash
sudo su -c "env PATH=$PATH:/home/unitech/.nvm/versions/node/v14.3/bin pm2 startup <distribution> -u <user> --hp <home-path>
```
이후
```bash
pm2 save
```

## 9. 확인 및 문제 해결

### 9.1. 서비스 상태 확인

```bash
# 주요 서비스 상태 확인
systemctl status mariadb
systemctl status apache2
systemctl status mosquitto

# PM2 프로세스 확인
pm2 list
```

### 9.2. 로그 확인

```bash
# MariaDB 로그
tail -f /var/log/mysql/error.log

# Apache 로그
tail -f /var/log/apache2/error.log

# Mobius 로그
jouralctl -u mobius.service -f

# Bluesen-RMS 로그
# 웹 로그 [date]는 오늘 일자를 입력 ex) 2025-01-01
tail -f /etc/bluesen-rms/logs/app-[date].log
# 에러 로그 [date]는 오늘 일자를 입력 ex) 2025-01-01
tail -f /etc/bluesen-rms/logs/error-[date].log
# apache2 로그
tail -f /var/log/apache2/bluesen-rms-access.log
# nginx 로그
tail -f /var/log/nginx/bluesen-rms-access.log
```

## 10. 추가 설정 및 참고사항

### 10.1. 방화벽 설정이 필요한 경우:
```bash
ufw allow 22    # SSH 또는 다른 SSH 포트
ufw allow 80    # HTTP
ufw allow 443   # HTTPS
ufw allow 1883  # MQTT
ufw allow 8883  # MQTT over SSL
ufw allow 3306  # Mariadb
ufw allow 7580/tcp # Mobius
ufw allow 7580/udp # Mobius
ufw enable
```

### 10.2. 백업 설정:
```bash
# 데이터베이스 자동 백업 스크립트 생성
cat > /opt/backup_db.sh << 'EOF'
#!/bin/bash

DATE=$(date +%Y%m%d)
BACKUP_DIR=/opt/backups
LOG_FILE=/opt/backup_db.log
MAX_LOG_SIZE=10485760  # 10MB (10485760 바이트)
mkdir -p $BACKUP_DIR

# 로그 파일 크기 확인 및 순환
if [ -f "$LOG_FILE" ] && [ $(stat -c%s "$LOG_FILE") -ge $MAX_LOG_SIZE ]; then
    mv "$LOG_FILE" "$LOG_FILE.old"
    echo "[$(date)] Log file rotated. Previous log saved as $LOG_FILE.old" > "$LOG_FILE"
fi

# 데이터베이스 백업 함수
backup_db() {
    local db_name=$1
    local backup_file=$BACKUP_DIR/${db_name}_${DATE}.sql

    echo "[$(date)] Starting backup for database: $db_name" >> $LOG_FILE

    if mysqldump -u root "$db_name" > "$backup_file"; then
        echo "[$(date)] Successfully backed up $db_name to $backup_file" >> $LOG_FILE
    else
        echo "[$(date)] ERROR: Failed to back up $db_name" >> $LOG_FILE
    fi
}

# 데이터베이스 백업 실행
backup_db bluesen_rms
backup_db mobiusdb

# 동일 날짜로 생성된 백업 파일들을 압축
tar -czf $BACKUP_DIR/backup_$DATE.tar.gz $BACKUP_DIR/*_$DATE.sql
rm -f $BACKUP_DIR/*_$DATE.sql

# 백업 파일 개수를 확인하고 오래된 파일 삭제 (7개 유지)
FILE_COUNT=$(ls -1 $BACKUP_DIR/backup_*.tar.gz | wc -l)
if [ "$FILE_COUNT" -gt 7 ]; then
    OLDEST_FILE=$(ls -1t $BACKUP_DIR/backup_*.tar.gz | tail -n 1)
    echo "[$(date)] Deleting oldest backup file: $OLDEST_FILE" >> $LOG_FILE
    rm -f "$OLDEST_FILE"
fi
EOF

chmod +x /opt/backup_db.sh

# Cron에 매일 백업 작업 추가
(crontab -l 2>/dev/null; echo "0 2 * * * /opt/backup_db.sh") | crontab -
```

## 11. 사이트 맵 (25.02.28 갱신)

### 11.1. 웹 인터페이스
### 11.1.1 데스크톱 뷰 `/`
  - 11.1.1.1 로그인 페이지 `/login`
  - 11.1.1.2 메인 대시보드 `/main`
  - 11.1.1.3 장치 목록 - ADS `/list/ADS/:deviceSrn`
  - 11.1.1.4 모니터링 `/monitoring`
  - 11.1.1.5 알람 모니터링 `/alarm` 
  - 11.1.1.6 알람 이력 조회 `/history`
  - 11.1.1.7 장치 관리 `/device`
  - 11.1.1.8 사용자 관리 `/user`
  - 11.1.1.9 인증 관련 `/auth/certified/:token`
  - 11.1.1.10 개인정보처리방침 `/privacy-policy/:version`
  - 11.1.1.11 라이선스 정보 `/licenses` (개발 환경만)

### 11.1.2 모바일 뷰 `/m`
  - 11.1.2.1 로그인 페이지 `/m/login`
  - 11.1.2.2 메인 대시보드 `/m/main`
  - 11.1.2.3 장치 목록 - ADS `/m/list/ADS`
  - 11.1.2.4 장치 상세 정보 
    - 인덱스 페이지 `/m/list/ADS/:deviceSrn`
    - 파이프라인 보기 `/m/list/ADS/:deviceSrn/pipeline`
    - 제어 페이지 `/m/list/ADS/:deviceSrn/control`
    - 동향 분석 `/m/list/ADS/:deviceSrn/tendency`
    - 이력 조회 `/m/list/ADS/:deviceSrn/history`
    - 설정 페이지 `/m/list/ADS/:deviceSrn/setting`
  - 11.1.2.5 지도 보기 `/m/map`
  - 11.1.2.6 알람 모니터링 `/m/alarm`
  - 11.1.2.7 이력 조회 
    - 필터 페이지 `/m/history`
    - 결과 페이지 `/m/history/result`
  - 11.1.2.8 로그아웃 `/m/logout`

### 11.1.3 액션 페이지 `/actions`
  - 11.1.3.1 새로고침 `/actions/refresh`
  - 11.1.3.2 새로고침 완료 `/actions/refresh-ok`

### 11.1.4 API 문서 `/docs` (개발 환경만)
  
### 11.2. API 엔드포인트
### 11.2.1 기본 상태 확인 
  - 11.2.1.1 네트워크 상태 확인 `GET /api/ping`

### 11.2.2 인증 API `/api/auth`
  - 11.2.2.1 세션 정보 `GET /api/auth`
  - 11.2.2.2 로그인 `POST /api/auth/login`
  - 11.2.2.3 로그아웃 `POST /api/auth/logout`
  - 11.2.2.4 토큰 갱신 `POST /api/auth/token/refresh`
  - 11.2.2.5 신규 토큰 갱신 `POST /api/auth/token/freshRefresh`
  - 11.2.2.6 토큰 확인 `POST /api/auth/token/ok`
  - 11.2.2.7 사용자 정보 관리
    - 사용자 정보 조회 `GET /api/auth/user`
    - 사용자 정보 수정 `PUT /api/auth/user`
    - 회원 탈퇴 `DELETE /api/auth/user`
    - 비밀번호 수정 `PUT /api/auth/user/password`
    - 비밀번호 생성 `POST /api/auth/password/:idx`
  - 11.2.2.8 FCM 토큰 관리
    - FCM 토큰 조회 `GET /api/auth/fcm`
    - FCM 토큰 생성 `POST /api/auth/fcm`
    - FCM 토큰 수정 `PUT /api/auth/fcm`
    - FCM 토큰 부분 수정 `PATCH /api/auth/fcm`
  - 11.2.2.9 알람 설정
    - 알람 설정 조회 `GET /api/auth/settings/alarm`
    - 알람 설정 생성 `POST /api/auth/settings/alarm`

### 11.2.3 장치 API `/api/devices`
  - 11.2.3.1 장치 목록 조회 `GET /api/devices`
  - 11.2.3.2 ADS 장치 관리
    - ADS 장치 추가 `POST /api/devices/ADS`
    - ADS 장치 목록 조회 `GET /api/devices/ADS`
    - 특정 ADS 장치 정보 조회 `GET /api/devices/ADS/:deviceSrn`
    - 특정 ADS 장치 정보 수정 `PUT /api/devices/ADS/:deviceSrn`
    - 특정 ADS 장치 삭제 `DELETE /api/devices/ADS/:deviceSrn`
  - 11.2.3.3 ADS 장치 알람 관리
    - 알람 설정 추가 `POST /api/devices/ADS/:deviceSrn/Alarm/Setting`
    - 알람 설정 수정 `PUT /api/devices/ADS/:deviceSrn/Alarm/Setting/:rn`
    - 알람 설정 삭제 `DELETE /api/devices/ADS/:deviceSrn/Alarm/Setting/:rn`
    - 알람 인식 처리 `POST /api/devices/ADS/:deviceSrn/Alarm/:rn/recog`
  - 11.2.3.4 ADS 장치 제어
    - 데이터 갱신 요청 `POST /api/devices/ADS/:deviceSrn/refresh`
    - 원격 부팅 요청 `POST /api/devices/ADS/:deviceSrn/rebooting`
    - DO 값 설정 `POST /api/devices/ADS/:deviceSrn/DO`
    - AO 값 설정 `POST /api/devices/ADS/:deviceSrn/AO`
  - 11.2.3.5 ADS 장치 데이터 조회
    - AI 값 조회 `GET /api/devices/ADS/:deviceSrn/AI`
    - 최근 AI 값 조회 `GET /api/devices/ADS/:deviceSrn/AI/last`
    - DI 값 조회 `GET /api/devices/ADS/:deviceSrn/DI`
    - 최근 DI 값 조회 `GET /api/devices/ADS/:deviceSrn/DI/last`
    - AIDI 값 조회 `GET /api/devices/ADS/:deviceSrn/AIDI`
  - 11.2.3.6 알람 이력 관리
    - 알람 이력 조회 `GET /api/devices/history/alarm`
    - 알람 카운트 리셋 `DELETE /api/devices/history/alarm/count`

### 11.2.4 사용자 API `/api/users`
  - 11.2.4.1 사용자 목록 조회 `GET /api/users`
  - 11.2.4.2 사용자 추가 `POST /api/users`
  - 11.2.4.3 여러 사용자 삭제 `DELETE /api/users`
  - 11.2.4.4 특정 사용자 조회 `GET /api/users/:userIdx`
  - 11.2.4.5 특정 사용자 정보 수정 `PUT /api/users/:userIdx`
  - 11.2.4.6 특정 사용자 삭제 `DELETE /api/users/:userIdx`

### 11.3. 주요 권한 체계
- `SENSOR_CLEANING`: 센서 세척 관련 권한
- `VALVE_CONTROL`: 밸브 제어 관련 권한
- `FAN_HEATER_SETTINGS`: 팬/히터 설정 관련 권한
- `OPERATION_SETTINGS`: 운전설정 관련 권한
- `PHASE_SETTINGS`: 단계설정 관련 권한
- `FORCE_SETTINGS`: 강제설정 관련 권한
- `ALARM_SETTINGS`: 알람 설정 관련 권한
- `ALARM_MONITORING`: 알람 모니터링 관련 권한
- `ALARM_HISTORY`: 알람 이력 조회 권한
- `DEVICE_MANAGEMENT`: 장치 관리 관련 권한
- `USER_MANAGEMENT`: 사용자 관리 관련 권한

### 11.4. 사용자 역할
- `SUPER_ADMIN`: 최고 관리자
- `ADMIN`: 일반 관리자
- `USER`: 일반 사용자

## 13. 참조 문서

- [구글 드라이브](https://drive.google.com/drive/folders/1VtkdUqaUNxWOM0mLEjkU7sch0W2K6eEc)
- api 문서 : 브라우저를 통해 실행시킨 웹 서버 경로 `/docs`으로 접속(개발 환경만)