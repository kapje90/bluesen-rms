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


-- bluesen_rms 데이터베이스 구조 내보내기
CREATE DATABASE IF NOT EXISTS `bluesen_rms` /*!40100 DEFAULT CHARACTER SET utf8mb3 COLLATE utf8mb3_general_ci */;
USE `bluesen_rms`;

-- 이벤트 bluesen_rms.cleanup_rms_alarm_count 구조 내보내기
DELIMITER //
CREATE EVENT `cleanup_rms_alarm_count` ON SCHEDULE EVERY 1 DAY STARTS '2025-03-06 00:00:00' ON COMPLETION NOT PRESERVE ENABLE COMMENT '매일 자정에 3일이 지난 알람 데이터 삭제' DO BEGIN
    DELETE FROM rms_alarm_count 
    WHERE dt < DATE_SUB(CURRENT_DATE, INTERVAL 3 DAY);
END//
DELIMITER ;

-- 이벤트 bluesen_rms.cleanup_rms_password_reset_token 구조 내보내기
DELIMITER //
CREATE EVENT `cleanup_rms_password_reset_token` ON SCHEDULE EVERY 1 DAY STARTS '2025-03-06 00:00:00' ON COMPLETION NOT PRESERVE ENABLE COMMENT '매일 자정에 만료된 비밀번호 재설정 토큰 삭제' DO BEGIN
    DELETE FROM rms_password_reset_token 
    WHERE expires_at < NOW();
END//
DELIMITER ;

-- 이벤트 bluesen_rms.cleanup_rms_registration_token 구조 내보내기
DELIMITER //
CREATE EVENT `cleanup_rms_registration_token` ON SCHEDULE EVERY 1 DAY STARTS '2025-03-06 00:00:00' ON COMPLETION NOT PRESERVE ENABLE COMMENT '매일 자정에 만료된 등록 토큰 삭제' DO BEGIN
    DELETE FROM rms_registration_token 
    WHERE expires_at < NOW();
END//
DELIMITER ;

-- 이벤트 bluesen_rms.cleanup_rms_verification_code 구조 내보내기
DELIMITER //
CREATE EVENT `cleanup_rms_verification_code` ON SCHEDULE EVERY 1 DAY STARTS '2025-03-06 00:00:00' ON COMPLETION NOT PRESERVE ENABLE COMMENT '매일 자정에 만료된 검증 코드 삭제' DO BEGIN
    DELETE FROM rms_verification_code 
    WHERE expires_at < NOW();
END//
DELIMITER ;

-- 테이블 bluesen_rms.db_version 구조 내보내기
CREATE TABLE IF NOT EXISTS `db_version` (
  `idx` int(10) unsigned NOT NULL AUTO_INCREMENT COMMENT '버전 별 순서 지정(버전 인덱스)',
  `version` char(3) NOT NULL COMMENT '버전 정보(ex, 1.0)',
  `dt` timestamp(3) NOT NULL DEFAULT current_timestamp(3) COMMENT '새 버전 일시',
  PRIMARY KEY (`idx`)
) ENGINE=InnoDB AUTO_INCREMENT=2 DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='현재 적용되어 있는 디비 버전 정보 ';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_alarm_color 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_alarm_color` (
  `color` varchar(7) NOT NULL COMMENT '색상 코드(HEX)',
  `default` bit(1) NOT NULL DEFAULT b'0' COMMENT '시스템 기본 기본 설정값(삭제불가)',
  PRIMARY KEY (`color`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='경보 색상을 정의한 테이블';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_alarm_count 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_alarm_count` (
  `u_idx` int(10) unsigned NOT NULL COMMENT '사용자 인덱스',
  `d_idx` int(10) unsigned NOT NULL COMMENT '장치 인덱스',
  `dt` timestamp NOT NULL DEFAULT current_timestamp() COMMENT '경보 발생 일시',
  `rn` varchar(50) NOT NULL COMMENT '원본 onem2m 경보 리소스명',
  PRIMARY KEY (`u_idx`,`d_idx`,`dt`),
  KEY `FK_RMS_DEVICE_RMS_ALARM_COUNT_D_IDX` (`d_idx`),
  CONSTRAINT `FK_RMS_DEVICE_RMS_ALARM_COUNT_D_IDX` FOREIGN KEY (`d_idx`) REFERENCES `rms_device` (`idx`) ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT `FK_RMS_USER_RMS_ALARM_COUNT_U_IDX` FOREIGN KEY (`u_idx`) REFERENCES `rms_user` (`idx`) ON DELETE CASCADE ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='사용자가 마지막으로 경보를 확인한 이후에 발생한 경보의 개수를 추적하기 위한 테이블\r\n사용자가 확인 할 때마다 사용자 idx에 해당되는 행을 삭제.\r\n경보의 개수는 사용자 idx를 가진 행의 개수로 산출';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_alarm_data_type 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_alarm_data_type` (
  `idx` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(50) NOT NULL DEFAULT '',
  `description` varchar(50) NOT NULL DEFAULT '',
  PRIMARY KEY (`idx`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='경보 데이터 타입 정의';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_alarm_history 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_alarm_history` (
  `device_srn` varchar(50) NOT NULL COMMENT '장치일련번호',
  `device_type` varchar(50) NOT NULL COMMENT '장치타입',
  `alarm_origin` varchar(255) NOT NULL COMMENT '경보원(시스템, 사용자, 또는 추후 추가)',
  `alarm_item` varchar(50) NOT NULL COMMENT '경보항목',
  `alarm_type` tinyint(3) unsigned NOT NULL COMMENT '경보종류(0~8), 확장을 위해 두자리까지 허용',
  `alarm_level` tinyint(3) unsigned NOT NULL COMMENT '경보 레벨(0~9)',
  `alarm_value` decimal(20,6) unsigned DEFAULT NULL COMMENT '경보값(실수형)',
  `alarm_state` tinyint(3) unsigned NOT NULL COMMENT '경보상태(0, 1)',
  `occ_time` timestamp NOT NULL COMMENT '경보발생시간',
  `occ_string` varchar(255) NOT NULL DEFAULT '' COMMENT '경보발생시 표시 문자열',
  `free_time` timestamp NULL DEFAULT NULL COMMENT '경보해제시간',
  `free_string` varchar(255) NOT NULL DEFAULT '' COMMENT '경보해제시 표시 문자열',
  `duration_time` time DEFAULT NULL COMMENT '경보유지시간',
  `recog` varchar(255) DEFAULT NULL COMMENT '인식을 누른 사람의 이메일',
  `is_alarm` bit(1) NOT NULL DEFAULT b'1' COMMENT '경보에 표시해야하는 이력인지 확인',
  `created_dt` timestamp(3) NOT NULL DEFAULT current_timestamp(3) COMMENT '생성시간 정렬할 때 사용.',
  `extra_info` mediumtext NOT NULL DEFAULT '""' COMMENT '경보 발생 정보 이외의 정보를 저장하는 JSON 컬럼',
  PRIMARY KEY (`device_srn`,`created_dt`) USING BTREE,
  KEY `idx_occ_time` (`occ_time`),
  KEY `idx_device_occ` (`device_srn`,`occ_time`),
  KEY `idx_message_search` (`occ_time`,`occ_string`),
  KEY `idx_created_dt` (`created_dt`),
  KEY `idx_alarm_search` (`occ_time`,`alarm_origin`,`alarm_item`,`alarm_level`,`alarm_state`,`recog`,`alarm_type`,`device_type`) USING BTREE,
  KEY `idx_state_search` (`occ_time`,`is_alarm`,`alarm_type`,`alarm_state`,`recog`) USING BTREE,
  FULLTEXT KEY `occ_string` (`occ_string`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='모든 경보를 기록하고 조회하기 위한 테이블,\r\n기본적으로 발생한 모든 기록을 추적하기 위해 다른 상수 테이블을 외래키로 사용하지 않도록 의도함.';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_alarm_items 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_alarm_items` (
  `name` varchar(50) NOT NULL DEFAULT '',
  `type` int(10) unsigned NOT NULL,
  `ad_type` int(10) unsigned NOT NULL,
  `description` varchar(50) NOT NULL,
  `activation` bit(1) NOT NULL DEFAULT b'1',
  PRIMARY KEY (`name`),
  KEY `FK_RMS_ALRAM_ITEM_TYPE_RMS_ALRAM_ITEMS_TYPE` (`type`),
  KEY `FK_RMS_ALARM_DATA_TYPE_RMS_ALARM_ITEMS_AD_TYPE` (`ad_type`),
  CONSTRAINT `FK_RMS_ALARM_DATA_TYPE_RMS_ALARM_ITEMS_AD_TYPE` FOREIGN KEY (`ad_type`) REFERENCES `rms_alarm_data_type` (`idx`) ON DELETE NO ACTION ON UPDATE NO ACTION,
  CONSTRAINT `FK_RMS_ALRAM_ITEM_TYPE_RMS_ALRAM_ITEMS_TYPE` FOREIGN KEY (`type`) REFERENCES `rms_alarm_item_type` (`idx`) ON DELETE NO ACTION ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='경보 항목 테이블';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_alarm_item_type 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_alarm_item_type` (
  `idx` int(10) unsigned NOT NULL AUTO_INCREMENT,
  `name` varchar(50) NOT NULL,
  `description` varchar(50) NOT NULL DEFAULT '',
  PRIMARY KEY (`idx`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci;

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_alarm_level 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_alarm_level` (
  `level` int(10) unsigned NOT NULL COMMENT '레밸',
  `ai_type` int(10) unsigned NOT NULL COMMENT '알람 항목 타입',
  `color` varchar(7) NOT NULL DEFAULT '' COMMENT '색상 코드(HEX)',
  `sound` varchar(255) DEFAULT NULL COMMENT '경보음',
  `activation` bit(1) NOT NULL DEFAULT b'1',
  PRIMARY KEY (`level`),
  KEY `FK_RMS_ALRAM_ITEM_TYPE_RMS_ALRAM_LEVEL_TYPE` (`ai_type`) USING BTREE,
  KEY `FK_RMS_ALARM_SOUND_RMS_ALARM_LEVEL_SOUND` (`sound`),
  KEY `FK_RMS_ALARM_COLOR_RMS_ALARM_LEVEL_COLOR` (`color`),
  CONSTRAINT `FK_RMS_ALARM_COLOR_RMS_ALARM_LEVEL_COLOR` FOREIGN KEY (`color`) REFERENCES `rms_alarm_color` (`color`) ON DELETE NO ACTION ON UPDATE NO ACTION,
  CONSTRAINT `FK_RMS_ALARM_SOUND_RMS_ALARM_LEVEL_SOUND` FOREIGN KEY (`sound`) REFERENCES `rms_alarm_sound` (`url`) ON DELETE CASCADE ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='경보 레벨 테이블';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_alarm_sound 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_alarm_sound` (
  `url` varchar(255) NOT NULL COMMENT '사운드 url 경로',
  `name` varchar(50) NOT NULL COMMENT '사운드 이름',
  `description` varchar(50) NOT NULL DEFAULT '' COMMENT '사운드 설명',
  `licenseJSON` mediumtext NOT NULL DEFAULT '{}' COMMENT '라이센스 정보 JSON',
  PRIMARY KEY (`url`) USING BTREE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='경보 사운드 리스트';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_alarm_type 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_alarm_type` (
  `name` int(10) unsigned NOT NULL COMMENT '알람 종류',
  `ai_type` int(10) unsigned NOT NULL COMMENT '알람 항목 타입',
  `ad_type` int(10) unsigned NOT NULL COMMENT '알람 데이터 타입',
  `description` varchar(50) NOT NULL COMMENT '설명',
  PRIMARY KEY (`name`) USING BTREE,
  KEY `FK_RMS_ALRAM_ITEM_TYPE_RMS_ALRAM_TYPE_AI_TYPE` (`ai_type`),
  KEY `FK_RMS_ALARM_DATA_TYPE_RMS_ALARM_TYPE_AD_TYPE` (`ad_type`),
  CONSTRAINT `FK_RMS_ALARM_DATA_TYPE_RMS_ALARM_TYPE_AD_TYPE` FOREIGN KEY (`ad_type`) REFERENCES `rms_alarm_data_type` (`idx`) ON DELETE NO ACTION ON UPDATE NO ACTION,
  CONSTRAINT `FK_RMS_ALRAM_ITEM_TYPE_RMS_ALRAM_TYPE_AI_TYPE` FOREIGN KEY (`ai_type`) REFERENCES `rms_alarm_item_type` (`idx`) ON DELETE NO ACTION ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='경보 종류 테이블';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_device 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_device` (
  `idx` int(10) unsigned NOT NULL AUTO_INCREMENT COMMENT '인덱스',
  `srn` varchar(50) NOT NULL COMMENT '시리얼 넘버',
  `type` int(10) unsigned NOT NULL COMMENT '장치 타입',
  `city` varchar(50) NOT NULL DEFAULT '' COMMENT '설치한 도시',
  `address` varchar(255) NOT NULL DEFAULT '' COMMENT '설치한 상세주소',
  `lat` decimal(20,6) NOT NULL DEFAULT 0.000000 COMMENT '위도',
  `lng` decimal(20,6) NOT NULL DEFAULT 0.000000 COMMENT '경도',
  `install_dt` date NOT NULL DEFAULT current_timestamp() COMMENT '설치일자',
  `created_dt` timestamp(3) NOT NULL DEFAULT current_timestamp(3) COMMENT '등록일자',
  `updated_dt` timestamp(3) NOT NULL DEFAULT current_timestamp(3) ON UPDATE current_timestamp(3) COMMENT '갱신일자',
  PRIMARY KEY (`idx`),
  UNIQUE KEY `srn` (`srn`),
  KEY `FK_RMS_DEVICE_TYPE_RMS_DEVICE_TYPE` (`type`),
  FULLTEXT KEY `address` (`address`),
  CONSTRAINT `FK_RMS_DEVICE_TYPE_RMS_DEVICE_TYPE` FOREIGN KEY (`type`) REFERENCES `rms_device_type` (`idx`) ON DELETE NO ACTION ON UPDATE NO ACTION
) ENGINE=InnoDB AUTO_INCREMENT=75 DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='등록된 디바이스';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_device_type 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_device_type` (
  `idx` int(10) unsigned NOT NULL AUTO_INCREMENT COMMENT '인덱스',
  `name` varchar(50) NOT NULL COMMENT '장치 타입 명',
  `description` varchar(255) NOT NULL DEFAULT '' COMMENT '설명',
  PRIMARY KEY (`idx`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='블루센 장치 타입 종류';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_device_user 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_device_user` (
  `d_idx` int(10) unsigned NOT NULL COMMENT '장치 인덱스',
  `u_idx` int(10) unsigned NOT NULL COMMENT '사용자 인덱스',
  PRIMARY KEY (`d_idx`,`u_idx`),
  KEY `FK_RMS_USER_RMS_DEVICE_USER_U_IDX` (`u_idx`),
  CONSTRAINT `FK_RMS_DEVICE_RMS_DEVICE_USER_D_IDX` FOREIGN KEY (`d_idx`) REFERENCES `rms_device` (`idx`) ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT `FK_RMS_USER_RMS_DEVICE_USER_U_IDX` FOREIGN KEY (`u_idx`) REFERENCES `rms_user` (`idx`) ON DELETE CASCADE ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='장치와 사용자 연결 테이블';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_filter_setting 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_filter_setting` (
  `ss_id` uuid NOT NULL COMMENT '세션 아이디',
  `env` varchar(50) NOT NULL COMMENT '더이상 사용 X, 앱 등록 후 삭제예정',
  `page` varchar(50) NOT NULL COMMENT '더이상 사용 X, 앱 등록 후 삭제예정',
  `json` varchar(255) NOT NULL DEFAULT '' COMMENT '해당 설정(url의 query의 키 값)',
  PRIMARY KEY (`ss_id`,`env`,`page`) USING BTREE,
  CONSTRAINT `FK_RMS_SESSION_IDX_RMS_ALARM_FILTER_SETTING_S_IDX` FOREIGN KEY (`ss_id`) REFERENCES `rms_session` (`id`) ON DELETE CASCADE ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='사용자가 설정한 필터 정보를 세션마다 저장하는 테이블, 앱 심사 후 삭제해야함 안씀.';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_group 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_group` (
  `idx` int(10) unsigned NOT NULL AUTO_INCREMENT COMMENT '그룹 인덱스',
  `name` varchar(50) NOT NULL COMMENT '그룹 명',
  `description` varchar(50) NOT NULL COMMENT '그룹 설명(화면에 표시되는 문자열)',
  PRIMARY KEY (`idx`)
) ENGINE=InnoDB AUTO_INCREMENT=5 DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='그룹으로 묶기위한 테이블';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_password_reset_token 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_password_reset_token` (
  `token` binary(16) NOT NULL COMMENT '토큰 값',
  `u_idx` int(10) unsigned NOT NULL COMMENT '사용자 인덱스',
  `email` varchar(255) NOT NULL COMMENT '이메일 주소',
  `expires_at` timestamp(3) NOT NULL COMMENT '만료 시간',
  `is_used` bit(1) NOT NULL DEFAULT b'0' COMMENT '사용 여부',
  `created_dt` timestamp(3) NOT NULL DEFAULT current_timestamp(3) COMMENT '생성일시',
  `updated_dt` timestamp(3) NOT NULL DEFAULT current_timestamp(3) ON UPDATE current_timestamp(3) COMMENT '갱신일시',
  PRIMARY KEY (`token`) USING BTREE,
  KEY `FK_RMS_USER_RMS_PASSWORD_RESET_TOKEN_U_IDX` (`u_idx`) USING BTREE,
  CONSTRAINT `FK_RMS_USER_RMS_PASSWORD_RESET_TOKEN_U_IDX` FOREIGN KEY (`u_idx`) REFERENCES `rms_user` (`idx`) ON DELETE CASCADE ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='비밀번호 재설정을 위한 토큰 테이블';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_permissions 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_permissions` (
  `idx` int(10) unsigned NOT NULL AUTO_INCREMENT COMMENT '인덱스',
  `name` varchar(50) NOT NULL COMMENT '권한 명',
  `description` varchar(255) NOT NULL DEFAULT '' COMMENT '권한 상세 설명',
  PRIMARY KEY (`idx`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='권한 테이블';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_permissions_group 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_permissions_group` (
  `g_idx` int(10) unsigned NOT NULL COMMENT '그룹 인덱스',
  `p_idx` int(10) unsigned NOT NULL COMMENT '권한 인덱스',
  PRIMARY KEY (`g_idx`,`p_idx`),
  KEY `FK_RMS_PERMISSIONS_IDX_RMS_PERMISSIONS_GROUP_P_IDX` (`p_idx`),
  CONSTRAINT `FK_RMS_GROUP_IDX_RMS_PERMMISSIONS_GROUP_G_IDX` FOREIGN KEY (`g_idx`) REFERENCES `rms_group` (`idx`) ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT `FK_RMS_PERMISSIONS_IDX_RMS_PERMISSIONS_GROUP_P_IDX` FOREIGN KEY (`p_idx`) REFERENCES `rms_permissions` (`idx`) ON DELETE CASCADE ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='권한 - 그룹 매핑 테이블';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_privacy_policy 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_privacy_policy` (
  `version` date NOT NULL DEFAULT current_timestamp() COMMENT '개인정보 처리 방침 버전',
  `html` mediumtext NOT NULL COMMENT '개인정보 처리 방침',
  PRIMARY KEY (`version`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='개인정보정책관리';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_registration_token 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_registration_token` (
  `token` binary(16) NOT NULL COMMENT '토큰 값',
  `u_idx` int(10) unsigned NOT NULL COMMENT '사용자 인덱스',
  `email` varchar(255) NOT NULL COMMENT '이메일 주소',
  `expires_at` timestamp(3) NOT NULL COMMENT '만료 시간',
  `is_used` bit(1) NOT NULL DEFAULT b'0' COMMENT '사용 여부',
  `created_dt` timestamp(3) NOT NULL DEFAULT current_timestamp(3) COMMENT '생성일시',
  `updated_dt` timestamp(3) NOT NULL DEFAULT current_timestamp(3) ON UPDATE current_timestamp(3) COMMENT '갱신일시',
  PRIMARY KEY (`token`),
  KEY `FK_RMS_USER_RMS_REGISTRATION_TOKEN_U_IDX` (`u_idx`),
  CONSTRAINT `FK_RMS_USER_RMS_REGISTRATION_TOKEN_U_IDX` FOREIGN KEY (`u_idx`) REFERENCES `rms_user` (`idx`) ON DELETE CASCADE ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='사용자 계정 생성 시 만들어지는 url의 엔드포인트를 위한 테이블';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_roles 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_roles` (
  `idx` int(10) unsigned NOT NULL AUTO_INCREMENT COMMENT '인덱스',
  `name` varchar(50) NOT NULL COMMENT '역할 명',
  `description` varchar(255) NOT NULL DEFAULT '' COMMENT '역할에 대한 상세 설명',
  PRIMARY KEY (`idx`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=4 DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='역할 테이블';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_role_hierarchy 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_role_hierarchy` (
  `parent_r_idx` int(10) unsigned NOT NULL COMMENT '부모 역할 인덱스',
  `child_r_idx` int(10) unsigned NOT NULL COMMENT '자식 역할 인덱스',
  PRIMARY KEY (`parent_r_idx`,`child_r_idx`),
  KEY `FK_RMS_ROLES_RMS_ROLE_HIERARCHY_CHILD_R_IDX` (`child_r_idx`),
  CONSTRAINT `FK_RMS_ROLES_RMS_ROLE_HIERARCHY_CHILD_R_IDX` FOREIGN KEY (`child_r_idx`) REFERENCES `rms_roles` (`idx`) ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT `FK_RMS_ROLES_RMS_ROLE_HIERARCHY_PARENT_R_IDX` FOREIGN KEY (`parent_r_idx`) REFERENCES `rms_roles` (`idx`) ON DELETE CASCADE ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='역할 계층 테이블, 상위 계층은 하위 계층의 권한을 자동으로 가짐';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_role_permissions 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_role_permissions` (
  `idx` int(10) unsigned NOT NULL AUTO_INCREMENT COMMENT '인덱스',
  `r_idx` int(10) unsigned NOT NULL COMMENT '역할 인덱스',
  `p_idx` int(10) unsigned NOT NULL COMMENT '권한 인덱스',
  PRIMARY KEY (`idx`),
  UNIQUE KEY `r_idx_p_idx` (`r_idx`,`p_idx`),
  KEY `FK_RMS_PERMISSIONS_RMS_ROLE_PERMISSONS_P_IDX` (`p_idx`),
  KEY `FK_RMS_ROLES_RMS_ROLE_PERMISSIONS_R_IDX` (`r_idx`),
  CONSTRAINT `FK_RMS_PERMISSIONS_RMS_ROLE_PERMISSONS_P_IDX` FOREIGN KEY (`p_idx`) REFERENCES `rms_permissions` (`idx`) ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT `FK_RMS_ROLES_RMS_ROLE_PERMISSIONS_R_IDX` FOREIGN KEY (`r_idx`) REFERENCES `rms_roles` (`idx`) ON DELETE CASCADE ON UPDATE NO ACTION
) ENGINE=InnoDB AUTO_INCREMENT=28 DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='역할과 권한 매핑 테이블';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_session 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_session` (
  `id` uuid NOT NULL COMMENT '최초 리프래시 토큰 jti',
  `u_idx` int(10) unsigned NOT NULL COMMENT '사용자 인덱스',
  `created_info` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL DEFAULT '' COMMENT '세션에 대한 정보(생성시)',
  `created_dt` timestamp(3) NOT NULL DEFAULT current_timestamp(3) COMMENT '생성일시',
  `current_id` uuid NOT NULL COMMENT '현재 리프래시 토큰 jti',
  `updated_info` text CHARACTER SET utf8mb4 COLLATE utf8mb4_bin NOT NULL DEFAULT '' COMMENT '세션에 대한 정보(갱신시)',
  `fcm_token` varchar(255) DEFAULT NULL COMMENT 'Firebase Cloud Messaging 등록 토큰',
  `fcm_activation` bit(1) NOT NULL DEFAULT b'1' COMMENT 'Firebase Cloud Messaging 사용 유무',
  `activation` bit(1) NOT NULL DEFAULT b'0' COMMENT '세션 활성화 유무',
  `logout` bit(1) NOT NULL DEFAULT b'0' COMMENT '로그아웃 유무',
  `expires_at` timestamp(3) NOT NULL COMMENT '세션 만료 예정 일시',
  `updated_dt` timestamp(3) NOT NULL DEFAULT current_timestamp(3) ON UPDATE current_timestamp(3) COMMENT '갱신일시',
  PRIMARY KEY (`id`),
  KEY `current_id` (`current_id`),
  KEY `FK_RMS_USER_RMS_SESSION_U_IDX` (`u_idx`),
  CONSTRAINT `FK_RMS_USER_RMS_SESSION_U_IDX` FOREIGN KEY (`u_idx`) REFERENCES `rms_user` (`idx`) ON DELETE CASCADE ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='세션 테이블';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_user 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_user` (
  `idx` int(10) unsigned NOT NULL AUTO_INCREMENT COMMENT '인덱스',
  `name` varchar(50) NOT NULL COMMENT '사용자 명',
  `organization` varchar(100) NOT NULL COMMENT '기관 명',
  `r_idx` int(10) unsigned NOT NULL DEFAULT 0 COMMENT '사용자 등급',
  `email` varchar(255) NOT NULL COMMENT '이메일',
  `phone` varchar(13) NOT NULL COMMENT '전화번호',
  `parent_idx` int(10) unsigned DEFAULT NULL COMMENT '상위계정 인덱스 (하위계정인 경우, NULL이면 상위계정 또는 일반계정)',
  `created_dt` timestamp(3) NOT NULL DEFAULT current_timestamp(3) COMMENT '정보 생성 일자',
  `updated_dt` timestamp(3) NOT NULL DEFAULT current_timestamp(3) ON UPDATE current_timestamp(3) COMMENT '정보 갱신 일자, 만약 is_deleted가 true면 더이상의 업데이트는 없으므로 updated_dt의 값은 삭제한 날과 같음',
  PRIMARY KEY (`idx`),
  KEY `FK_RMS_ROLES_RMS_USER_R_IDX` (`r_idx`),
  KEY `email` (`email`) USING BTREE,
  KEY `FK_RMS_USER_PARENT_IDX` (`parent_idx`),
  CONSTRAINT `FK_RMS_ROLES_RMS_USER_R_IDX` FOREIGN KEY (`r_idx`) REFERENCES `rms_roles` (`idx`) ON DELETE NO ACTION ON UPDATE NO ACTION,
  CONSTRAINT `FK_RMS_USER_PARENT_IDX` FOREIGN KEY (`parent_idx`) REFERENCES `rms_user` (`idx`) ON DELETE NO ACTION ON UPDATE NO ACTION
) ENGINE=InnoDB AUTO_INCREMENT=109 DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='사용자 정보 테이블';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_user_credential 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_user_credential` (
  `u_idx` int(10) unsigned NOT NULL COMMENT '사용자 인덱스',
  `id` varchar(255) NOT NULL COMMENT '사용자 아이디',
  `pw` varchar(60) NOT NULL COMMENT '사용자 비밀번호(bcrypt 해싱)',
  `created_dt` timestamp(3) NOT NULL DEFAULT current_timestamp(3) COMMENT '생성일자',
  `updated_dt` timestamp(3) NOT NULL DEFAULT current_timestamp(3) ON UPDATE current_timestamp(3) COMMENT '갱신일자',
  PRIMARY KEY (`u_idx`),
  UNIQUE KEY `id` (`id`),
  CONSTRAINT `FK_RMS_USER_CREDENTIAL_RMS_USER_U_IDX` FOREIGN KEY (`u_idx`) REFERENCES `rms_user` (`idx`) ON DELETE CASCADE ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='사용자 인증 테이블(추후 이름 컬럼 추가 필요)';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_user_default_setting 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_user_default_setting` (
  `key` varchar(50) NOT NULL,
  `json` mediumtext DEFAULT NULL,
  `description` varchar(255) NOT NULL DEFAULT '',
  `activation` bit(1) NOT NULL DEFAULT b'1',
  PRIMARY KEY (`key`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='사용자 계정 설정의 기본 값을 정의한 테이블, 사용자 정보 생성시 이를 활용하여 rms_user_setting에 등록해야함';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_user_permissions 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_user_permissions` (
  `u_idx` int(10) unsigned NOT NULL COMMENT '사용자 인덱스',
  `rp_idx` int(10) unsigned NOT NULL COMMENT '역할 권한 매핑 인덱스',
  PRIMARY KEY (`u_idx`,`rp_idx`) USING BTREE,
  KEY `FK_RMS_ROLE_PERMISSIONS_RMS_USER_PERMISSIONS_RP_IDX` (`rp_idx`),
  CONSTRAINT `FK_RMS_ROLE_PERMISSIONS_RMS_USER_PERMISSIONS_RP_IDX` FOREIGN KEY (`rp_idx`) REFERENCES `rms_role_permissions` (`idx`) ON DELETE CASCADE ON UPDATE NO ACTION,
  CONSTRAINT `FK_RMS_USER_RMS_USER_PERMISSIONS_U_IDX` FOREIGN KEY (`u_idx`) REFERENCES `rms_user` (`idx`) ON DELETE CASCADE ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='사용자 권한 매핑 테이블';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_user_setting 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_user_setting` (
  `u_idx` int(10) unsigned NOT NULL COMMENT '사용자 인덱스',
  `key` varchar(50) NOT NULL COMMENT '설정 키',
  `json` mediumtext NOT NULL DEFAULT '""' COMMENT '설정 값',
  PRIMARY KEY (`u_idx`,`key`),
  CONSTRAINT `FK_RMS_USER_RMS_USER_SETTING_U_IDX` FOREIGN KEY (`u_idx`) REFERENCES `rms_user` (`idx`) ON DELETE CASCADE ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='사용자 계정 별 설정을 모아두는 테이블';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 테이블 bluesen_rms.rms_verification_code 구조 내보내기
CREATE TABLE IF NOT EXISTS `rms_verification_code` (
  `request_id` uuid NOT NULL COMMENT '요청 ID',
  `purpose` varchar(15) NOT NULL COMMENT '검증 코드를 사용하는 목적',
  `u_idx` int(10) unsigned NOT NULL COMMENT '사용자 인덱스',
  `code` varchar(60) NOT NULL COMMENT '코드(해쉬된 값)',
  `expires_at` timestamp(3) NOT NULL DEFAULT (current_timestamp() + interval 5 minute) COMMENT '만료됬는지',
  `is_checked` bit(1) NOT NULL DEFAULT b'0' COMMENT '확인 완료됬는지',
  PRIMARY KEY (`request_id`) USING BTREE,
  KEY `FK_RMS_USER_RMS_VERIFICATION_CODE_U_IDX` (`u_idx`),
  CONSTRAINT `FK_RMS_USER_RMS_VERIFICATION_CODE_U_IDX` FOREIGN KEY (`u_idx`) REFERENCES `rms_user` (`idx`) ON DELETE CASCADE ON UPDATE NO ACTION
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb3 COLLATE=utf8mb3_general_ci COMMENT='검증 코드 보관 테이블';

-- 내보낼 데이터가 선택되어 있지 않습니다.

-- 트리거 bluesen_rms.check_delete_device_alarm_cascade 구조 내보내기
SET @OLDTMP_SQL_MODE=@@SQL_MODE, SQL_MODE='STRICT_TRANS_TABLES,ERROR_FOR_DIVISION_BY_ZERO,NO_AUTO_CREATE_USER,NO_ENGINE_SUBSTITUTION';
DELIMITER //
CREATE TRIGGER `check_delete_device_alarm_cascade` BEFORE DELETE ON `rms_device` FOR EACH ROW BEGIN
    DELETE FROM rms_alarm_history 
    WHERE device_srn = OLD.srn;
END//
DELIMITER ;
SET SQL_MODE=@OLDTMP_SQL_MODE;

-- 트리거 bluesen_rms.check_insert_user_email 구조 내보내기
SET @OLDTMP_SQL_MODE=@@SQL_MODE, SQL_MODE='STRICT_TRANS_TABLES,ERROR_FOR_DIVISION_BY_ZERO,NO_AUTO_CREATE_USER,NO_ENGINE_SUBSTITUTION';
DELIMITER //
CREATE TRIGGER `check_insert_user_email` BEFORE INSERT ON `rms_user` FOR EACH ROW BEGIN
    DECLARE parent_email VARCHAR(255);
    
    -- parent_idx가 있는 경우(하위계정)
    IF NEW.parent_idx IS NOT NULL THEN
        -- 상위계정의 이메일 가져오기
        SELECT email INTO parent_email 
        FROM rms_user 
        WHERE idx = NEW.parent_idx;
        
        -- 상위계정 이메일과 일치하는지 확인
        IF NEW.email != parent_email THEN
            -- 자동으로 상위계정 이메일로 설정
            SET NEW.email = parent_email;
        END IF;
    ELSE
        -- parent_idx가 없는 경우(상위계정 또는 일반계정) 이메일 중복 체크
        IF EXISTS (SELECT 1 FROM rms_user WHERE email = NEW.email AND parent_idx IS NULL) THEN
            SIGNAL SQLSTATE '45000' 
            SET MESSAGE_TEXT = '이메일이 이미 존재합니다. 상위계정 또는 일반계정은 이메일 중복이 허용되지 않습니다.';
        END IF;
    END IF;
END//
DELIMITER ;
SET SQL_MODE=@OLDTMP_SQL_MODE;

-- 트리거 bluesen_rms.check_update_user_email 구조 내보내기
SET @OLDTMP_SQL_MODE=@@SQL_MODE, SQL_MODE='STRICT_TRANS_TABLES,ERROR_FOR_DIVISION_BY_ZERO,NO_AUTO_CREATE_USER,NO_ENGINE_SUBSTITUTION';
DELIMITER //
CREATE TRIGGER `check_update_user_email` BEFORE UPDATE ON `rms_user` FOR EACH ROW BEGIN
    DECLARE parent_email VARCHAR(255);
    
    -- parent_idx가 변경된 경우 확인
    IF NEW.parent_idx != OLD.parent_idx OR 
       (NEW.parent_idx IS NULL AND OLD.parent_idx IS NOT NULL) OR 
       (NEW.parent_idx IS NOT NULL AND OLD.parent_idx IS NULL) THEN
        
        -- 새로운 parent_idx가 있는 경우(하위계정)
        IF NEW.parent_idx IS NOT NULL THEN
            -- 상위계정의 이메일 가져오기
            SELECT email INTO parent_email 
            FROM rms_user 
            WHERE idx = NEW.parent_idx;
            
            -- 이메일을 상위계정 이메일로 자동 변경
            SET NEW.email = parent_email;
        ELSE
            -- parent_idx가 제거된 경우(상위계정 또는 일반계정으로 변경) 이메일 중복 체크
            IF EXISTS (SELECT 1 FROM rms_user WHERE email = NEW.email AND parent_idx IS NULL AND idx != NEW.idx) THEN
                SIGNAL SQLSTATE '45000' 
                SET MESSAGE_TEXT = '이메일이 이미 존재합니다. 상위계정 또는 일반계정은 이메일 중복이 허용되지 않습니다.';
            END IF;
        END IF;
    END IF;
    
    -- parent_idx가 변경되지 않았지만 이메일이 변경된 경우
    IF NEW.parent_idx IS NOT NULL AND NEW.email != OLD.email THEN
        -- 상위계정의 이메일 가져오기
        SELECT email INTO parent_email 
        FROM rms_user 
        WHERE idx = NEW.parent_idx;
        
        -- 상위계정 이메일과 일치하는지 확인
        IF NEW.email != parent_email THEN
            -- 자동으로 상위계정 이메일로 되돌림
            SET NEW.email = parent_email;
        END IF;
    ELSEIF NEW.parent_idx IS NULL AND NEW.email != OLD.email THEN
        -- 상위계정 또는 일반계정의 이메일 변경 시 중복 체크
        IF EXISTS (SELECT 1 FROM rms_user WHERE email = NEW.email AND parent_idx IS NULL AND idx != NEW.idx) THEN
            SIGNAL SQLSTATE '45000' 
            SET MESSAGE_TEXT = '이메일이 이미 존재합니다. 상위계정 또는 일반계정은 이메일 중복이 허용되지 않습니다.';
        END IF;
    END IF;
END//
DELIMITER ;
SET SQL_MODE=@OLDTMP_SQL_MODE;

-- 트리거 bluesen_rms.user_setting_insert_user 구조 내보내기
SET @OLDTMP_SQL_MODE=@@SQL_MODE, SQL_MODE='STRICT_TRANS_TABLES,ERROR_FOR_DIVISION_BY_ZERO,NO_AUTO_CREATE_USER,NO_ENGINE_SUBSTITUTION';
DELIMITER //
CREATE TRIGGER `user_setting_insert_user` AFTER INSERT ON `rms_user` FOR EACH ROW BEGIN
    INSERT INTO rms_user_setting (`u_idx`, `key`, `json`) 
    SELECT NEW.idx, `key`, `json`
    FROM rms_user_default_setting
    WHERE activation = 1;
END//
DELIMITER ;
SET SQL_MODE=@OLDTMP_SQL_MODE;

/*!40103 SET TIME_ZONE=IFNULL(@OLD_TIME_ZONE, 'system') */;
/*!40101 SET SQL_MODE=IFNULL(@OLD_SQL_MODE, '') */;
/*!40014 SET FOREIGN_KEY_CHECKS=IFNULL(@OLD_FOREIGN_KEY_CHECKS, 1) */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40111 SET SQL_NOTES=IFNULL(@OLD_SQL_NOTES, 1) */;
