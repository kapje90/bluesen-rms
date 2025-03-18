-- --------------------------------------------------------
-- 호스트:                          210.90.113.84
-- 서버 버전:                        10.11.11-MariaDB-ubu2204 - mariadb.org binary distribution
-- 서버 OS:                        debian-linux-gnu
-- HeidiSQL 버전:                  12.10.0.7000
-- --------------------------------------------------------

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET NAMES utf8 */;
/*!50503 SET NAMES utf8mb4 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

-- 테이블 데이터 bluesen_rms.db_version:~1 rows (대략적) 내보내기
DELETE FROM `db_version`;
INSERT INTO `db_version` (`idx`, `version`, `dt`) VALUES
	(1, '1.0', '2025-03-18 04:16:15.998');

-- 테이블 데이터 bluesen_rms.rms_alarm_color:~20 rows (대략적) 내보내기
DELETE FROM `rms_alarm_color`;
INSERT INTO `rms_alarm_color` (`color`, `default`) VALUES
	('#0343C2', b'1'),
	('#0394C2', b'1'),
	('#039D68', b'1'),
	('#222222', b'1'),
	('#6CC901', b'1'),
	('#BB0101', b'1'),
	('#C100E6', b'1'),
	('#C500A3', b'1'),
	('#E80150', b'1'),
	('#F23BFF', b'1'),
	('0', b'0'),
	('1', b'0'),
	('2', b'0'),
	('3', b'0'),
	('4', b'0'),
	('5', b'0'),
	('6', b'0'),
	('7', b'0'),
	('8', b'0'),
	('9', b'0');

-- 테이블 데이터 bluesen_rms.rms_alarm_data_type:~3 rows (대략적) 내보내기
DELETE FROM `rms_alarm_data_type`;
INSERT INTO `rms_alarm_data_type` (`idx`, `name`, `description`) VALUES
	(1, 'digital', '디지털'),
	(2, 'analog', '아날로그'),
	(3, 'event', '이벤트');

-- 테이블 데이터 bluesen_rms.rms_alarm_items:~31 rows (대략적) 내보내기
DELETE FROM `rms_alarm_items`;
INSERT INTO `rms_alarm_items` (`name`, `type`, `ad_type`, `description`, `activation`) VALUES
	('cl_driving_stts', 1, 1, 'CL 운전상태', b'1'),
	('CONTROL', 2, 3, '장치제어', b'1'),
	('ctrlbox_temp_val', 1, 2, '제어반온도', b'1'),
	('driving_emission_val', 1, 2, '운전배출량', b'1'),
	('ec_driving_stts', 1, 1, 'EC 운전상태', b'1'),
	('evalve_fopen_stts', 1, 1, '밸브 FullOpen', b'1'),
	('evalve_openrate_val', 1, 2, '밸브개도율', b'1'),
	('fan_driving_stts', 1, 1, '팬운전상태', b'1'),
	('flowmeter_accum_val', 1, 2, '적산유량', b'1'),
	('flowmeter_comm_stts', 1, 1, '유량계통신상태', b'1'),
	('flowmeter_inst_val', 1, 2, '순시유량', b'1'),
	('heater_driving_stts', 1, 1, '히터운전상태', b'1'),
	('i5_cl_cleaning_stts', 1, 1, 'CL 세정상태', b'1'),
	('i5_cl_val', 1, 2, '계측기 CL', b'1'),
	('i5_comm_stts', 1, 1, '계측기통신상태', b'1'),
	('i5_ec_val', 1, 2, '계측기 EC', b'1'),
	('i5_ph_val', 1, 2, '계측기 pH', b'1'),
	('i5_sample_water_stts', 1, 1, '샘플수감시', b'1'),
	('i5_tu_cleaning_stts', 1, 1, 'TU 세정상태', b'1'),
	('i5_tu_val', 1, 2, '계측기 TU', b'1'),
	('i5_water_temp_val', 1, 2, '계측기수온', b'1'),
	('local_driving_stts', 1, 1, '현장운전상태', b'1'),
	('LOGIN', 2, 3, '로그인', b'0'),
	('LOGOUT', 2, 3, '로그아웃', b'0'),
	('ph_driving_stts', 1, 1, 'pH 운전상태', b'1'),
	('pipe_pressure_val', 1, 2, '관압', b'1'),
	('plc_comm_stts', 1, 1, 'PLC 통신상태', b'1'),
	('power_monitor_stts', 1, 1, '정전감시상태', b'1'),
	('RECOGNITION', 2, 3, '경보인식', b'0'),
	('SETTING', 2, 3, '장치설정', b'1'),
	('tu_driving_stts', 1, 1, 'TU 운전상태', b'1');

-- 테이블 데이터 bluesen_rms.rms_alarm_item_type:~2 rows (대략적) 내보내기
DELETE FROM `rms_alarm_item_type`;
INSERT INTO `rms_alarm_item_type` (`idx`, `name`, `description`) VALUES
	(1, 'System', '시스템'),
	(2, 'Event', '사용자');

-- 테이블 데이터 bluesen_rms.rms_alarm_level:~10 rows (대략적) 내보내기
DELETE FROM `rms_alarm_level`;
INSERT INTO `rms_alarm_level` (`level`, `ai_type`, `color`, `sound`, `activation`) VALUES
	(0, 2, '#222222', '/sounds/경보음10.wav', b'0'),
	(1, 1, '#BB0101', '/sounds/냉장고 경보음.wav', b'1'),
	(2, 1, '#E80150', '/sounds/냉장고 경보음.wav', b'1'),
	(3, 1, '#C500A3', '/sounds/냉장고 경보음.wav', b'1'),
	(4, 1, '#C100E6', '/sounds/냉장고 경보음.wav', b'1'),
	(5, 1, '#F23BFF', '/sounds/냉장고 경보음.wav', b'1'),
	(6, 1, '#0343C2', '/sounds/냉장고 경보음.wav', b'1'),
	(7, 1, '#0394C2', '/sounds/냉장고 경보음.wav', b'1'),
	(8, 1, '#039D68', '/sounds/냉장고 경보음.wav', b'1'),
	(9, 1, '#6CC901', '/sounds/냉장고 경보음.wav', b'1');

-- 테이블 데이터 bluesen_rms.rms_alarm_sound:~16 rows (대략적) 내보내기
DELETE FROM `rms_alarm_sound`;
INSERT INTO `rms_alarm_sound` (`url`, `name`, `description`, `licenseJSON`) VALUES
	('/sounds/K드라마 효과음 (667).wav', 'K드라마 효과음 (667)', '', '{"author":"김용배","copyright_year":2020,"license_type":"CC BY 4.0","source":"공유마당 저작권 위원회","source_url":"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252816&menuNo=200020","attribution_html":"<div class=\\"attribution\\">\\"K드라마 효과음 (667)\\" © 2020 김용배, <a href=\\"https://creativecommons.org/licenses/by/4.0/\\">CC BY 4.0</a> | 출처: <a href=\\"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13281950&menuNo=200020\\">공유마당 저작권 위원회</a></div>"}'),
	('/sounds/K드라마 효과음 (957).wav', 'K드라마 효과음 (957)', '', '{"author":"김용배","copyright_year":2020,"license_type":"CC BY 4.0","source":"공유마당 저작권 위원회","source_url":"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252816&menuNo=200020","attribution_html":"<div class=\\"attribution\\">\\"K드라마 효과음 (957)\\" © 2020 김용배, <a href=\\"https://creativecommons.org/licenses/by/4.0/\\">CC BY 4.0</a> | 출처: <a href=\\"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13282240&menuNo=200026\\">공유마당 저작권 위원회</a></div>"}'),
	('/sounds/경보음1.wav', '경보음1', '', '{"author":"김용배","copyright_year":2020,"license_type":"CC BY 4.0","source":"공유마당 저작권 위원회","source_url":"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252816&menuNo=200020","attribution_html":"<div class=\\"attribution\\">\\"경보음1\\" © 2020 김용배, <a href=\\"https://creativecommons.org/licenses/by/4.0/\\">CC BY 4.0</a> | 출처: <a href=\\"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252816&menuNo=200020\\">공유마당 저작권 위원회</a></div>"}'),
	('/sounds/경보음10.wav', '경보음10', '', '{"author":"김용배","copyright_year":2020,"license_type":"CC BY 4.0","source":"공유마당 저작권 위원회","source_url":"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252816&menuNo=200020","attribution_html":"<div class=\\"attribution\\">\\"경보음10\\" © 2020 김용배, <a href=\\"https://creativecommons.org/licenses/by/4.0/\\">CC BY 4.0</a> | 출처: <a href=\\"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252817&menuNo=200020\\">공유마당 저작권 위원회</a></div>"}'),
	('/sounds/경보음12.wav', '경보음12', '', '{"author":"김용배","copyright_year":2020,"license_type":"CC BY 4.0","source":"공유마당 저작권 위원회","source_url":"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252816&menuNo=200020","attribution_html":"<div class=\\"attribution\\">\\"경보음12\\" © 2020 김용배, <a href=\\"https://creativecommons.org/licenses/by/4.0/\\">CC BY 4.0</a> | 출처: <a href=\\"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252819&menuNo=200020\\">공유마당 저작권 위원회</a></div>"}'),
	('/sounds/경보음14.wav', '경보음14', '', '{"author":"김용배","copyright_year":2020,"license_type":"CC BY 4.0","source":"공유마당 저작권 위원회","source_url":"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252816&menuNo=200020","attribution_html":"<div class=\\"attribution\\">\\"경보음14\\" © 2020 김용배, <a href=\\"https://creativecommons.org/licenses/by/4.0/\\">CC BY 4.0</a> | 출처: <a href=\\"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252820&menuNo=200026\\">공유마당 저작권 위원회</a></div>"}'),
	('/sounds/경보음19.wav', '경보음19', '', '{"author":"김용배","copyright_year":2020,"license_type":"CC BY 4.0","source":"공유마당 저작권 위원회","source_url":"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252816&menuNo=200020","attribution_html":"<div class=\\"attribution\\">\\"경보음19\\" © 2020 김용배, <a href=\\"https://creativecommons.org/licenses/by/4.0/\\">CC BY 4.0</a> | 출처: <a href=\\"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252821&menuNo=200020\\">공유마당 저작권 위원회</a></div>"}'),
	('/sounds/경보음2.wav', '경보음2', '', '{"author":"김용배","copyright_year":2020,"license_type":"CC BY 4.0","source":"공유마당 저작권 위원회","source_url":"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252816&menuNo=200020","attribution_html":"<div class=\\"attribution\\">\\"경보음2\\" © 2020 김용배, <a href=\\"https://creativecommons.org/licenses/by/4.0/\\">CC BY 4.0</a> | 출처: <a href=\\"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252822&menuNo=200026\\">공유마당 저작권 위원회</a></div>"}'),
	('/sounds/경보음3.wav', '경보음3', '', '{"author":"김용배","copyright_year":2020,"license_type":"CC BY 4.0","source":"공유마당 저작권 위원회","source_url":"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252816&menuNo=200020","attribution_html":"<div class=\\"attribution\\">\\"경보음3\\" © 2020 김용배, <a href=\\"https://creativecommons.org/licenses/by/4.0/\\">CC BY 4.0</a> | 출처: <a href=\\"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252823&menuNo=200020\\">공유마당 저작권 위원회</a></div>"}'),
	('/sounds/경보음4.wav', '경보음4', '', '{"author":"김용배","copyright_year":2020,"license_type":"CC BY 4.0","source":"공유마당 저작권 위원회","source_url":"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252816&menuNo=200020","attribution_html":"<div class=\\"attribution\\">\\"경보음4\\" © 2020 김용배, <a href=\\"https://creativecommons.org/licenses/by/4.0/\\">CC BY 4.0</a> | 출처: <a href=\\"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252824&menuNo=200020\\">공유마당 저작권 위원회</a></div>"}'),
	('/sounds/경보음5.wav', '경보음5', '', '{"author":"김용배","copyright_year":2020,"license_type":"CC BY 4.0","source":"공유마당 저작권 위원회","source_url":"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252816&menuNo=200020","attribution_html":"<div class=\\"attribution\\">\\"경보음5\\" © 2020 김용배, <a href=\\"https://creativecommons.org/licenses/by/4.0/\\">CC BY 4.0</a> | 출처: <a href=\\"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252825&menuNo=200020\\">공유마당 저작권 위원회</a></div>"}'),
	('/sounds/경보음6.wav', '경보음6', '', '{"author":"김용배","copyright_year":2020,"license_type":"CC BY 4.0","source":"공유마당 저작권 위원회","source_url":"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252816&menuNo=200020","attribution_html":"<div class=\\"attribution\\">\\"경보음6\\" © 2020 김용배, <a href=\\"https://creativecommons.org/licenses/by/4.0/\\">CC BY 4.0</a> | 출처: <a href=\\"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252826&menuNo=200020\\">공유마당 저작권 위원회</a></div>"}'),
	('/sounds/경보음7.wav', '경보음7', '', '{"author":"김용배","copyright_year":2020,"license_type":"CC BY 4.0","source":"공유마당 저작권 위원회","source_url":"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252816&menuNo=200020","attribution_html":"<div class=\\"attribution\\">\\"경보음7\\" © 2020 김용배, <a href=\\"https://creativecommons.org/licenses/by/4.0/\\">CC BY 4.0</a> | 출처: <a href=\\"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252827&menuNo=200020\\">공유마당 저작권 위원회</a></div>"}'),
	('/sounds/경보음8.wav', '경보음8', '', '{"author":"김용배","copyright_year":2020,"license_type":"CC BY 4.0","source":"공유마당 저작권 위원회","source_url":"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252816&menuNo=200020","attribution_html":"<div class=\\"attribution\\">\\"경보음8\\" © 2020 김용배, <a href=\\"https://creativecommons.org/licenses/by/4.0/\\">CC BY 4.0</a> | 출처: <a href=\\"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252828&menuNo=200020\\">공유마당 저작권 위원회</a></div>"}'),
	('/sounds/냉장고 경보음.wav', '냉장고 경보음', '', '{"author":"김용배","copyright_year":2020,"license_type":"CC BY 4.0","source":"공유마당 저작권 위원회","source_url":"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252816&menuNo=200020","attribution_html":"<div class=\\"attribution\\">\\"냉장고 경보음\\" © 2020 김용배, <a href=\\"https://creativecommons.org/licenses/by/4.0/\\">CC BY 4.0</a> | 출처: <a href=\\"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13253082&menuNo=200026\\">공유마당 저작권 위원회</a></div>"}'),
	('/sounds/스타렉스(경보음).wav', '스타렉스(경보음)', '', '{"author":"김용배","copyright_year":2020,"license_type":"CC BY 4.0","source":"공유마당 저작권 위원회","source_url":"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13252816&menuNo=200020","attribution_html":"<div class=\\"attribution\\">\\"스타렉스(경보음)\\" © 2020 김용배, <a href=\\"https://creativecommons.org/licenses/by/4.0/\\">CC BY 4.0</a> | 출처: <a href=\\"https://gongu.copyright.or.kr/gongu/wrt/wrt/view.do?wrtSn=13254014&menuNo=200026\\">공유마당 저작권 위원회</a></div>"}');

-- 테이블 데이터 bluesen_rms.rms_alarm_type:~9 rows (대략적) 내보내기
DELETE FROM `rms_alarm_type`;
INSERT INTO `rms_alarm_type` (`name`, `ai_type`, `ad_type`, `description`) VALUES
	(0, 1, 2, 'HiHi 이상'),
	(1, 1, 2, 'High 이상'),
	(2, 1, 2, 'Low 이하'),
	(3, 1, 2, 'LoLo 이하'),
	(4, 1, 2, 'HiHi 이상, LoLo 이하'),
	(5, 1, 2, 'High 이상, Low 이하'),
	(6, 1, 1, 'ON'),
	(7, 1, 1, 'OFF'),
	(8, 2, 3, 'EVENT');

-- 테이블 데이터 bluesen_rms.rms_device_type:~3 rows (대략적) 내보내기
DELETE FROM `rms_device_type`;
INSERT INTO `rms_device_type` (`idx`, `name`, `description`) VALUES
	(1, 'ADS', 'ADS'),
	(2, 'DISPENSER', '음수기'),
	(3, 'TU90', 'TU90'),
	(4, 'AQUA2000-5X', 'Aqua2000-5x');

-- 테이블 데이터 bluesen_rms.rms_group:~4 rows (대략적) 내보내기
DELETE FROM `rms_group`;
INSERT INTO `rms_group` (`idx`, `name`, `description`) VALUES
	(1, 'operation', '운영'),
	(2, 'alarm', '경보'),
	(3, 'control', '제어'),
	(4, 'setting', '설정');

-- 테이블 데이터 bluesen_rms.rms_permissions:~11 rows (대략적) 내보내기
DELETE FROM `rms_permissions`;
INSERT INTO `rms_permissions` (`idx`, `name`, `description`) VALUES
	(1, 'SENSOR_CLEANING', '센서세정'),
	(2, 'VALVE_CONTROL', '밸브제어'),
	(3, 'FAN_HEATER_SETTINGS', '팬,히터설정'),
	(4, 'OPERATION_SETTINGS', '운전설정'),
	(5, 'PHASE_SETTINGS', '단계설정'),
	(6, 'FORCE_SETTINGS', '강제설정'),
	(7, 'ALARM_SETTINGS', '경보설정'),
	(8, 'ALARM_MONITORING', '경보모니터링'),
	(9, 'ALARM_HISTORY', '경보이력'),
	(10, 'DEVICE_MANAGEMENT', '장치관리'),
	(11, 'USER_MANAGEMENT', '사용자관리');

-- 테이블 데이터 bluesen_rms.rms_permissions_group:~11 rows (대략적) 내보내기
DELETE FROM `rms_permissions_group`;
INSERT INTO `rms_permissions_group` (`g_idx`, `p_idx`) VALUES
	(1, 10),
	(1, 11),
	(2, 7),
	(2, 8),
	(2, 9),
	(3, 1),
	(3, 2),
	(4, 3),
	(4, 4),
	(4, 5),
	(4, 6);

-- 테이블 데이터 bluesen_rms.rms_privacy_policy:~2 rows (대략적) 내보내기
DELETE FROM `rms_privacy_policy`;
INSERT INTO `rms_privacy_policy` (`version`, `html`) VALUES
	('2025-01-07', '<style>\r\n		/* 초기화 */\r\n		* {\r\n			margin: 0;\r\n			padding: 0;\r\n			box-sizing: border-box;\r\n		}\r\n\r\n		a {\r\n			color: #222;\r\n			text-decoration: none;\r\n			font-family: "Pretendard";\r\n		}\r\n\r\n		img {\r\n			border: none;\r\n			vertical-align: middle;\r\n		}\r\n\r\n		ul, ol, li {\r\n			list-style: none;\r\n		}\r\n\r\n		html {\r\n\r\n		}\r\n		html.over_h{\r\n			overflow: hidden;\r\n		}\r\n		*::-webkit-scrollbar {\r\n			width: 4px;\r\n		}\r\n\r\n		body::-webkit-scrollbar {\r\n			width: 0px;\r\n		}\r\n\r\n		*::-webkit-scrollbar-thumb {\r\n			background: #939CBE; \r\n		}\r\n\r\n		*::-webkit-scrollbar-thumb:hover {\r\n			background: #555;\r\n		}\r\n\r\n		*::-webkit-scrollbar-track {\r\n			background: #F2F2F2;\r\n		}\r\n		html>/**/body{overflow-y: scroll; }\r\n		html, body {\r\n			padding: 0;\r\n			margin: 0;\r\n			width: 100%;\r\n			font-family: \'Pretendard\';\r\n			font-weight: 400;\r\n			word-break: keep-all;\r\n			color: #222;\r\n		}\r\n		html, body > * {\r\n\r\n		}\r\n		body.no_scroll{\r\n			overflow: hidden;\r\n		}\r\n		button {\r\n			cursor: pointer;\r\n			font-family: "Pretendard";\r\n			color: inherit;\r\n			background-color: transparent;\r\n			border: 1px solid transparent;\r\n		}\r\n		input{\r\n			font-family: "Pretendard";\r\n		}\r\n		select {\r\n			font-family: "Pretendard";\r\n			padding-right: 25px;\r\n		}\r\n		textarea{\r\n			font-family: "Pretendard";\r\n		}\r\n		caption {\r\n			position: absolute;\r\n			width:0px;\r\n			height: 0px;\r\n			overflow: hidden;\r\n		}\r\n		table{\r\n			width:100%;\r\n			table-layout:fixed;\r\n			word-break:break-all;\r\n			border-collapse:collapse;\r\n			border-spacing:0;\r\n		}\r\n		i{\r\n			font-style: normal;\r\n		}\r\n		*::after, *::before {\r\n			box-sizing: border-box;\r\n		}\r\n		.borderLN{\r\n			border-left: 0 !important;\r\n		}\r\n		.borderRN{\r\n			border-right: 0 !important;\r\n		}\r\n\r\n\r\n\r\n		/* 폰트 */\r\n		@font-face {\r\n			font-family: \'Pretendard\';\r\n			src: url(\'https://cdn.jsdelivr.net/gh/Project-Noonnu/noonfonts_2107@1.1/Pretendard-Light.woff\') format(\'woff\');\r\n			font-weight: 300;\r\n			font-style: normal;\r\n		}\r\n		@font-face {\r\n			font-family: \'Pretendard\';\r\n			src: url(\'https://cdn.jsdelivr.net/gh/Project-Noonnu/noonfonts_2107@1.1/Pretendard-Regular.woff\') format(\'woff\');\r\n			font-weight: 400;\r\n			font-style: normal;\r\n		}\r\n		@font-face {\r\n			font-family: \'Pretendard\';\r\n			src: url(\'https://cdn.jsdelivr.net/gh/Project-Noonnu/noonfonts_2107@1.1/Pretendard-Medium.woff\') format(\'woff\');\r\n			font-weight: 500;\r\n			font-style: normal;\r\n		}\r\n		@font-face {\r\n			font-family: \'Pretendard\';\r\n			src: url(\'https://cdn.jsdelivr.net/gh/Project-Noonnu/noonfonts_2107@1.1/Pretendard-SemiBold.woff\') format(\'woff\');\r\n			font-weight: 600;\r\n			font-style: normal;\r\n		}\r\n		@font-face {\r\n			font-family: \'Pretendard\';\r\n			src: url(\'https://cdn.jsdelivr.net/gh/Project-Noonnu/noonfonts_2107@1.1/Pretendard-Bold.woff\') format(\'woff\');\r\n			font-weight: 700;\r\n			font-style: normal;\r\n		}\r\n\r\n		\r\n		/* 레이아웃 */\r\n		.provision_layout{\r\n			display: flex;\r\n			flex-direction: column;\r\n			height: 100%;\r\n			padding: 40px;\r\n			letter-spacing: -0.03em;\r\n		}\r\n		.provision_layout .con_area .tbl-data1{\r\n			margin-top: 10px;\r\n		}\r\n		.provision_layout .con_area .tbl-data1 tr th{\r\n			border-top: 1px solid #424e74;\r\n			border-right: 1px solid #ddd;\r\n			border-bottom: 0;\r\n			padding: 10px 10px;\r\n			font-size: 16px;\r\n			word-break: keep-all;\r\n			background-color: #9fa4ba;\r\n			color: #fff;\r\n		}\r\n		.provision_layout .con_area .tbl-data1 tr td{\r\n			border: none;\r\n			padding: 10px 10px;\r\n			font-size: 16px;\r\n			border-bottom: 1px solid #ddd;\r\n			border-right: 1px solid #ddd;\r\n		}\r\n		.provision_layout .con_area{\r\n			height: calc(100% - 70px);\r\n			margin: 0;\r\n			padding: 0;\r\n			background-color: transparent;\r\n			line-height: 1.5;\r\n		}\r\n		.provision_layout .con_area .in{\r\n			height: 100%;\r\n		}\r\n		.provision_layout .con_area ul.con{\r\n			display: flex;\r\n			flex-direction: column;\r\n			gap: 30px;\r\n		}\r\n		.provision_layout .con_area ul.con li{\r\n			\r\n		}\r\n		.provision_layout .con_area ul.con li dl{\r\n			display: flex;\r\n			flex-direction: column;\r\n			gap: 10px;\r\n		}\r\n		.provision_layout .con_area ul.con li dl dt{\r\n			font-size: 18px;\r\n			font-weight: 700;\r\n			color: #25408F;\r\n		}\r\n		.provision_layout .con_area ul.con li dl dt span{\r\n			display: inline-block;\r\n			padding-right: 3px;\r\n		}\r\n		.provision_layout .con_area ul.con li dl dd{}\r\n		.provision_layout .con_area ul.con li dl dd .subcon{\r\n			padding-top: 5px;\r\n		}\r\n		.provision_layout .tit_area{\r\n			margin-bottom: 15px;\r\n		}\r\n		.provision_layout .tit_area .left{\r\n			letter-spacing: -2.1px;\r\n			color: #222;\r\n			font-size: 35px;\r\n			font-weight: 700;\r\n			line-height: 1.4;\r\n		}\r\n		.provision_layout .sub_t{\r\n			color: #222;\r\n			font-size: 17px;\r\n			font-weight: 500;\r\n		}\r\n		.provision_layout .nav_ul{\r\n			display: flex;\r\n			flex-direction: column;\r\n			gap: 4px;\r\n			margin-top: 15px;\r\n			margin-bottom: 35px;\r\n		}\r\n		.provision_layout h3{\r\n			/* color: #222; */\r\n		}\r\n		.closePopup{\r\n			position: absolute;\r\n			top: 0;\r\n			right: 0;\r\n		}\r\n		.overlay {\r\n			display: none;\r\n			position: fixed;\r\n			top: 0;\r\n			left: 0;\r\n			width: 100%;\r\n			height: 100%;\r\n			background-color: #000000B3;\r\n			z-index: 1002;\r\n		}\r\n		.select_wrap{\r\n			display: flex;\r\n			justify-content: flex-end;\r\n			padding: 40px;\r\n			padding-top: 0;\r\n		}\r\n		.select_wrap .ver_select{\r\n			margin-top: 50px;\r\n			width: auto;\r\n			height: 45px;\r\n			padding: 0 15px;\r\n			padding-right: 25px;\r\n		}\r\n\r\n\r\n		@media screen and (max-width:1024px){\r\n			.provision_layout{\r\n				padding: 20px;\r\n			}\r\n			.select_wrap{\r\n				padding: 20px;\r\n				padding-top: 0;\r\n			}\r\n			.provision_layout .nav_ul{\r\n				margin-bottom: 30px;\r\n			}\r\n			.provision_layout .tit_area .left{\r\n				font-size: 23px;\r\n			}\r\n			.provision_layout .con_area .tbl-data1 tr th{\r\n				padding: 10px;\r\n				text-align: center;\r\n				font-size: 15px;\r\n			}\r\n			.provision_layout .con_area .tbl-data1 tr td{\r\n				padding: 10px;\r\n			}\r\n		\r\n		}\r\n		@media screen and (max-width:767px){\r\n			.provision_layout{\r\n				padding: 15px;\r\n			}\r\n			.select_wrap{\r\n				padding: 15px;\r\n				padding-top: 0;\r\n			}\r\n			.provision_layout .tit_area{\r\n				margin-bottom: 30px;\r\n				height: auto;\r\n			}\r\n			.provision_layout .tit_area .left{\r\n				font-size: 21px;\r\n				padding-right: 40px;\r\n			}\r\n			.provision_layout .con_area::-webkit-scrollbar {\r\n				width: 3px;\r\n			}\r\n			.provision_layout .con_area::-webkit-scrollbar-thumb {\r\n				background: #a9a9a9;\r\n			}\r\n			.provision_layout .sub_t{\r\n				font-size: 15px;\r\n			}\r\n			.provision_layout .nav_ul{\r\n				font-size: 14px;\r\n			}\r\n			.provision_layout .con_area ul.con li dl dd{\r\n				font-size: 15px;\r\n			}\r\n			.provision_layout .con_area .tbl-data1 tr td{\r\n				font-size: 15px;\r\n			}\r\n			.provision_layout .con_area ul.con li dl dd .subcon{\r\n				font-size: 14px;\r\n			}\r\n			\r\n		}\r\n		@media screen and (max-width:425px){\r\n			.provision_layout .tit_area .left{\r\n				font-size: 18px;\r\n			}\r\n		}\r\n		/* 팝업 end */\r\n	</style>\r\n \r\n<div class="provision_layout">\r\n		<div class="tit_area">\r\n			<div class="left">개인정보 수집 및 이용동의</div>\r\n		</div>\r\n		<div class="con_area">\r\n			<div class="sub_t">(주)블루센(이하 \'회사\')은 정보주체의 자유와 권리 보호를 위해 「개인정보 보호법」 및 관계 법령이 정한 바를 준수하여, 적법하게 개인정보를 처리하고 안전하게 관리하고 있습니다. 이에 「개인정보 보호법」 제30조에 따라 정보주체에게 개인정보 처리에 관한 절차 및 기준을 안내하고, 이와 관련한 고충을 신속하고 원활하게 처리할 수 있도록 하기 위하여 다음과 같이 개인정보 처리방침을 수립∙공개합니다.</div>\r\n			<ul class=nav_ul>\r\n				<li><a href=#policy_01><span>1.</span>개인정보의 처리 목적</a></li>\r\n				<li><a href=#policy_02><span>2.</span>개인정보의 처리 및 보유 기간</a></li>\r\n				<li><a href=#policy_03><span>3.</span>개인정보의 제3자 제공</a></li>\r\n				<li><a href=#policy_04><span>4.</span>개인정보처리 위탁</a></li>\r\n				<li><a href=#policy_05><span>5.</span>정보주체와 법정대리인의 권리·의무 및 행사방법</a></li>\r\n				<li><a href=#policy_06><span>6.</span>개인정보의 파기절차 및 방법</a></li>\r\n				<li><a href=#policy_07><span>7.</span>개인정보의 안전성 확보조치</a></li>\r\n				<li><a href=#policy_08><span>8.</span>개인정보 보호책임자</a></li>\r\n				<li><a href=#policy_09><span>9.</span>개인정보 처리방침 변경</a></li>\r\n			</ul>\r\n			<ul class=con>\r\n				<li>\r\n					<dl>\r\n						<dt><span>1</span>개인정보의 처리 목적</dt>\r\n						<dd>회사는 다음의 목적을 위하여 개인정보를 처리합니다. 처리하고 있는 개인정보는 다음의 목적 이외의 용도로는 이용되지 않으며, 이용 목적이 변경되는 경우에는 「개인정보 보호법」 제18조에 따라 별도의 동의를 받는 등 필요한 조치를 이행할 예정입니다.\r\n							<div class=tbl-data1>\r\n								<table>\r\n									<caption>개인정보의 처리 목적</caption>\r\n									<colgroup>\r\n										<col style=width:30%>\r\n										<col>\r\n									</colgroup>\r\n									<thead>\r\n										<tr>\r\n											<th scope=col class="borderLN">구분</th>\r\n											<th scope=col class="borderRN">처리목적</th>\r\n										</tr>\r\n									</thead>\r\n									<tbody>\r\n										<tr>\r\n											<td class="borderLN">회원가입 및 관리</td>\r\n											<td class="borderRN text_left">- 회원제 서비스 제공<br>- 회원 식별 및 본인확인<br>- 서비스 부정이용 방지</td>\r\n										</tr>\r\n										<tr>\r\n											<td class="borderLN">장치 원격관리 서비스 제공</td>\r\n											<td class="borderRN text_left">- 장치 상태 모니터링 및 알림 서비스 제공<br>- 긴급상황 발생 시 신속한 대응을 위한 연락<br>- 서비스 관련 안내 및 공지사항 전달</td>\r\n										</tr>\r\n									</tbody>\r\n								</table>\r\n							</div>\r\n						</dd>\r\n					</dl>\r\n				</li>\r\n				<li>\r\n					<dl>\r\n						<dt><span>2</span>개인정보의 처리 및 보유기간</dt>\r\n						<dd>회사는 법령에 따른 개인정보 보유·이용기간 또는 정보주체로부터 개인정보 수집 시 동의받은 개인정보 보유·이용기간 내에서 개인정보를 처리·보유합니다.<div class=tbl-data1>\r\n								<table>\r\n									<caption>개인정보의 처리 및 보유기간</caption>\r\n									<colgroup>\r\n										<col style=width:30%>\r\n										<col style=width:35%>\r\n										<col>\r\n									</colgroup>\r\n									<thead>\r\n										<tr>\r\n											<th class="borderLN" scope=col>수집항목</th>\r\n											<th scope=col>이용목적</th>\r\n											<th class="borderRN" scope=col>보유기간</th>\r\n										</tr>\r\n									</thead>\r\n									<tbody>\r\n										<tr>\r\n											<td class="borderLN text_left">필수항목<br>- 이름<br>- 소속조직<br>- 이메일<br>- 전화번호</td>\r\n											<td class="text_left">- 서비스 이용자 식별<br>- 긴급상황 알림<br>- 공지사항 전달<br>- FCM 푸시알림 제공</td>\r\n											<td class="borderRN">회원 탈퇴 시까지</td>\r\n										</tr>\r\n									</tbody>\r\n								</table>\r\n							</div>\r\n						</dd>\r\n					</dl>\r\n				</li>\r\n				<li>\r\n					<dl>\r\n						<dt><span>3</span>개인정보의 제3자 제공</dt>\r\n						<dd>회사는 정보주체의 개인정보를 제1조(개인정보의 처리 목적)에서 명시한 범위 내에서만 처리하며, 정보주체의 동의, 법률의 특별한 규정 등 「개인정보 보호법」 제17조 및 제18조에 해당하는 경우에만 개인정보를 제3자에게 제공합니다.</dd>\r\n					</dl>\r\n				</li>\r\n				<li>\r\n					<dl>\r\n						<dt><span>4</span>개인정보처리 위탁</dt>\r\n						<dd>① 회사는 원활한 개인정보 업무처리를 위하여 다음과 같이 개인정보 처리업무를 위탁하고 있습니다.<div class=tbl-data1>\r\n								<table>\r\n									<caption>개인정보처리 위탁</caption>\r\n									<colgroup>\r\n										<col style=width:35%>\r\n										<col style=width:35%>\r\n										<col>\r\n									</colgroup>\r\n									<thead>\r\n										<tr>\r\n											<th class="borderLN" scope=col>위탁받는 자</th>\r\n											<th scope=col>위탁업무</th>\r\n											<th class="borderRN" scope=col>보유 및 이용기간</th>\r\n										</tr>\r\n									</thead>\r\n									<tbody>\r\n										<tr>\r\n											<td class="borderLN">Google Firebase</td>\r\n											<td>FCM 푸시알림 서비스 제공</td>\r\n											<td class="borderRN">회원 탈퇴 시 까지</td>\r\n										</tr>\r\n									</tbody>\r\n								</table>\r\n							</div>\r\n						</dd>\r\n						<dd>② 회사는 위탁계약 체결시 「개인정보 보호법」 제26조에 따라 위탁업무 수행목적 외 개인정보 처리금지, 기술적·관리적 보호조치, 재위탁 제한, 수탁자에 대한 관리·감독, 손해배상 등 책임에 관한 사항을 계약서 등 문서에 명시하고, 수탁자가 개인정보를 안전하게 처리하는지를 감독하고 있습니다.</dd>\r\n					</dl>\r\n				</li>\r\n				<li>\r\n					<dl>\r\n						<dt><span>5</span>정보주체와 법정대리인의 권리·의무 및 행사방법</dt>\r\n						<dd>① 정보주체는 회사에 대해 언제든지 개인정보 열람·정정·삭제·처리정지 요구 등의 권리를 행사할 수 있습니다.</dd>\r\n						<dd>② 권리 행사는 회사에 대해 「개인정보 보호법」 시행령 제41조 제1항에 따라 서면, 전자우편 등을 통하여 하실 수 있으며, 회사는 이에 대해 지체없이 조치하겠습니다.</dd>\r\n						<dd>③ 권리 행사는 정보주체의 법정대리인이나 위임을 받은 자 등 대리인을 통하여 하실 수도 있습니다. 이 경우 "개인정보 처리 방법에 관한 고시"별지 제11호 서식에 따른 위임장을 제출하셔야 합니다.</dd>\r\n					</dl>\r\n				</li>\r\n				<li>\r\n					<dl>\r\n						<dt><span>6</span>개인정보의 파기절차 및 방법</dt>\r\n						<dd>회사는 개인정보 보유기간의 경과, 처리목적 달성 등 개인정보가 불필요하게 되었을 때에는 지체없이 해당 개인정보를 파기합니다.</dd>\r\n						<dd><strong>파기절차</strong><br>1. 파기 사유가 발생한 개인정보를 선정<br>2. 개인정보 보호책임자의 승인을 받아 개인정보 파기 실시</dd>\r\n						<dd><strong>파기방법</strong><br>1. 전자적 파일 형태인 경우: 복구 및 재생되지 않도록 안전하게 삭제<br>2. 인쇄물 등의 경우: 분쇄하거나 소각</dd>\r\n					</dl>\r\n				</li>\r\n				<li>\r\n					<dl>\r\n						<dt><span>7</span>개인정보의 안전성 확보조치</dt>\r\n						<dd>회사는 개인정보의 안전성 확보를 위해 다음과 같은 조치를 취하고 있습니다:</dd>\r\n						<dd>1. 관리적 조치\r\n							<ul class="subcon txt-bul3">\r\n								<li>- 내부관리계획 수립 및 시행</li>\r\n								<li>- 개인정보 취급 직원 최소화 및 교육</li>\r\n							</ul>\r\n						</dd>\r\n						<dd>2. 기술적 조치\r\n							<ul class="subcon txt-bul3">\r\n								<li>- 개인정보처리시스템 접근 제한</li>\r\n								<li>- 암호화 통신 사용</li>\r\n								<li>- 보안프로그램 설치 및 주기적 점검/갱신</li>\r\n								<li>- 접속기록의 보관 및 위변조 방지</li>\r\n							</ul>\r\n						</dd>\r\n						<dd>3. 물리적 조치\r\n							<ul class="subcon txt-bul3">\r\n								<li>- 전산실, 자료보관실 등의 접근통제</li>\r\n							</ul>\r\n						</dd>\r\n					</dl>\r\n				</li>\r\n				<li>\r\n					<dl>\r\n						<dt><span>8</span>개인정보 보호책임자</dt>\r\n						<dd>① 회사는 개인정보 처리에 관한 업무를 총괄해서 책임지고, 개인정보 처리와 관련한 정보주체의 불만처리 및 피해구제를 위하여 아래와 같이 개인정보 보호책임자를 지정하고 있습니다.<div class=tbl-data1>\r\n								<table>\r\n									<caption>개인정보 보호책임자</caption>\r\n									<colgroup>\r\n										<col style=width:30%>\r\n										<col style=width:20%>\r\n										<col style=width:25%>\r\n										<col>\r\n									</colgroup>\r\n									<thead>\r\n										<tr>\r\n											<th class="borderLN" scope=col>구분</th>\r\n											<th scope=col>성명 (직책)</th>\r\n											<th scope=col>연락처</th>\r\n											<th class="borderRN" scope=col>이메일</th>\r\n										</tr>\r\n									</thead>\r\n									<tbody>\r\n										<tr>\r\n											<td class="borderLN">개인정보 보호책임자</td>\r\n											<td>유경석 책임연구원</td>\r\n											<td>053-615-7084</td>\r\n											<td class="borderRN">yks@bluesen.com</td>\r\n										</tr>\r\n									</tbody>\r\n								</table>\r\n							</div>\r\n						</dd>\r\n						<dd>② 정보주체께서는 회사의 서비스를 이용하시면서 발생한 모든 개인정보 보호 관련 문의, 불만처리, 피해구제 등에 관한 사항을 개인정보 보호책임자에게 문의하실 수 있습니다. 회사는 정보주체의 문의에 대해 지체 없이 답변 및 처리해드릴 것입니다.</dd>\r\n					</dl>\r\n				</li>\r\n				<li>\r\n					<dl>\r\n						<dt><span>9</span>개인정보 처리방침 변경</dt>\r\n						<dd>① 이 개인정보 처리방침은 2025년 1월 7일부터 적용됩니다.</dd>\r\n						<dd>② 이전의 개인정보 처리방침은 아래에서 확인하실 수 있습니다.</dd>\r\n					</dl>\r\n				</li>\r\n			</ul>\r\n		</div>\r\n	</div>');

-- 테이블 데이터 bluesen_rms.rms_roles:~2 rows (대략적) 내보내기
DELETE FROM `rms_roles`;
INSERT INTO `rms_roles` (`idx`, `name`, `description`) VALUES
	(1, 'SUPER_ADMIN', '최고관리자'),
	(2, 'ADMIN', '관리자'),
	(3, 'USER', '사용자');

-- 테이블 데이터 bluesen_rms.rms_role_hierarchy:~2 rows (대략적) 내보내기
DELETE FROM `rms_role_hierarchy`;
INSERT INTO `rms_role_hierarchy` (`parent_r_idx`, `child_r_idx`) VALUES
	(1, 2),
	(2, 3);

-- 테이블 데이터 bluesen_rms.rms_role_permissions:~27 rows (대략적) 내보내기
DELETE FROM `rms_role_permissions`;
INSERT INTO `rms_role_permissions` (`idx`, `r_idx`, `p_idx`) VALUES
	(1, 1, 1),
	(2, 1, 2),
	(3, 1, 3),
	(4, 1, 4),
	(5, 1, 5),
	(6, 1, 6),
	(7, 1, 7),
	(8, 1, 8),
	(9, 1, 9),
	(10, 1, 10),
	(11, 1, 11),
	(12, 2, 1),
	(13, 2, 2),
	(14, 2, 3),
	(15, 2, 4),
	(16, 2, 5),
	(17, 2, 6),
	(18, 2, 7),
	(19, 2, 8),
	(20, 2, 9),
	(21, 2, 10),
	(22, 2, 11),
	(23, 3, 1),
	(24, 3, 2),
	(25, 3, 7),
	(26, 3, 8),
	(27, 3, 9);

-- 테이블 데이터 bluesen_rms.rms_user_default_setting:~0 rows (대략적) 내보내기
DELETE FROM `rms_user_default_setting`;
INSERT INTO `rms_user_default_setting` (`key`, `json`, `description`, `activation`) VALUES
	('alarm', '["1","2","3","4","5","6","7","8","9","CONTROL","i5_cl_val","i5_ec_val","i5_ph_val","i5_tu_val","i5_water_temp_val","i5_comm_stts"]', '경보 필터 기본 값(경보레벨 1,9, 계측기항목, 이벤트는 장치제어에만 선택)]', b'1');

/*!40103 SET TIME_ZONE=IFNULL(@OLD_TIME_ZONE, 'system') */;
/*!40101 SET SQL_MODE=IFNULL(@OLD_SQL_MODE, '') */;
/*!40014 SET FOREIGN_KEY_CHECKS=IFNULL(@OLD_FOREIGN_KEY_CHECKS, 1) */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40111 SET SQL_NOTES=IFNULL(@OLD_SQL_NOTES, 1) */;
