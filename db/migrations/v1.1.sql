-- --------------------------------------------------------
-- db/migrations/v1.1.sql
-- 마이그레이션: 1.0 -> 1.1
-- 작성일: 2025-05-15
-- --------------------------------------------------------

-- 버전 변수 설정 (수정 필요한 부분)
SET @VERSION_FROM = '1.0';  -- 필요 버전 (이전 버전)
SET @VERSION_TO = '1.1';    -- 업데이트 버전 (목표 버전)
SET @VERSION_DESCRIPTION = '1. db_version 테이블에 description 컬럼 추가
2. rms_device_type 테이블의 TU90을 UCX로 변경 및 P2, P3 타입 추가
3. rms_device 테이블에 extra_json 컬럼 추가
4. rms_alarm_items 테이블에 device_type을 기본키에 추가 및 새 장치 타입 지원
5. rms_user_default_setting의 "alarm" 기본값 수정, rms_user_setting 에 `ADS.` 접두사 추가';

-- 마이그레이션 시작
DELIMITER //
CREATE PROCEDURE migrate_to_new_version()
BEGIN
    DECLARE current_ver CHAR(10);
    
    -- 현재 버전 가져오기
    SELECT version INTO current_ver FROM db_version ORDER BY idx DESC LIMIT 1;
    
    IF current_ver = @VERSION_FROM THEN
        -- 트랜잭션 시작
        START TRANSACTION;
        
        BEGIN
            -- 예외 발생 시 롤백을 위한 핸들러
            DECLARE EXIT HANDLER FOR SQLEXCEPTION
            BEGIN
                ROLLBACK;
                SELECT CONCAT('마이그레이션 중 오류가 발생했습니다. ', @VERSION_FROM, ' -> ', @VERSION_TO, ' 변경사항이 롤백되었습니다.') AS 'Error';
            END;

            -- 여기에 마이그레이션 SQL 작성
            -- 1. db_version 테이블에 description 컬럼 추가
            ALTER TABLE db_version 
            ADD COLUMN `description` TEXT NOT NULL DEFAULT '' COMMENT '버전 변경 내역' 
            AFTER `version`;
            --

            -- 2. rms_device_type 테이블의 TU90을 UCX로 변경 및 P2, P3 타입 추가
            UPDATE rms_device_type 
            SET name = 'UCX', description = 'UCX' 
            WHERE idx = 3 AND name = 'TU90';
            
            INSERT INTO rms_device_type (name, description)
            SELECT 'P2', 'P2'
            WHERE NOT EXISTS (SELECT 1 FROM rms_device_type WHERE name = 'P2');
            
            INSERT INTO rms_device_type (name, description)
            SELECT 'P3', 'P3'
            WHERE NOT EXISTS (SELECT 1 FROM rms_device_type WHERE name = 'P3');
            --

            -- 3. rms_device 테이블에 extra_json 컬럼 추가
            ALTER TABLE `rms_device` 
            ADD COLUMN `extra_json` MEDIUMTEXT NOT NULL DEFAULT '{}' COMMENT '장치 타입별 추가 정보 (JSON 형식)' 
            AFTER `lng`;
            --

            -- 4. rms_alarm_items 테이블에 device_type을 기본키에 추가 및 새 장치 타입 지원
            ALTER TABLE `rms_alarm_items` DROP PRIMARY KEY;
            ALTER TABLE `rms_alarm_items` 
            ADD COLUMN `d_type` INT(10) UNSIGNED NOT NULL DEFAULT 1 COMMENT '장치 타입 (rms_device_type.idx 참조)' 
            AFTER `name`;
            ALTER TABLE `rms_alarm_items` 
            ADD CONSTRAINT `FK_RMS_DEVICE_TYPE_RMS_ALARM_ITEMS_D_TYPE` 
            FOREIGN KEY (`d_type`) REFERENCES `rms_device_type` (`idx`) 
            ON UPDATE NO ACTION ON DELETE NO ACTION;
            ALTER TABLE `rms_alarm_items` 
            ADD PRIMARY KEY (`name`, `d_type`);
            ALTER TABLE `rms_alarm_items` 
            ALTER COLUMN `d_type` DROP DEFAULT;
            INSERT INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `description`, `activation`) VALUES
            ('ph_val', 3, 1, 2, '계측기 pH', b'1'),
            ('cl_val', 3, 1, 2, '계측기 CL', b'1'),
            ('tu_val', 3, 1, 2, '계측기 TU', b'1'),
            ('ec_val', 3, 1, 2, '계측기 EC', b'1'),
            ('watertemp_val', 3, 1, 2, '계측기 수온', b'1'),
            ('color_val', 3, 1, 2, '계측기 색도', b'1'),
            ('ph2_val', 3, 1, 2, '계측기 pH 2', b'1'),
            ('cl2_val', 3, 1, 2, '계측기 CL 2', b'1'),
            ('tu2_val', 3, 1, 2, '계측기 TU 2', b'1'),
            ('ec2_val', 3, 1, 2, '계측기 EC 2', b'1'),
            ('watertemp2_val', 3, 1, 2, '계측기 수온 2', b'1'),
            ('color2_val', 3, 1, 2, '계측기 색도 2', b'1'),
            ('sample_water_stts', 3, 1, 2, '샘플수감시', b'1'),
            ('evalve_fclose_stts', 3, 1, 1, '밸브 FullClose', b'1'),
            ('evalve_fopen_stts', 3, 1, 1, '밸브 FullOpen', b'1'),
            ('evalve_stop_stts', 3, 1, 1, '밸브 Stop', b'1'),
            ('evalve_closing_stts', 3, 1, 1, '밸브 Closing', b'1'),
            ('evalve_opening_stts', 3, 1, 1, '밸브 Opening', b'1'),
            ('evalve_auto_stts', 3, 1, 1, '밸브 자동 모드', b'1'),
            ('evalve_manual_stts', 3, 1, 1, '밸브 수동 모드', b'1'),
            ('evalve_auto_quality_mode', 3, 1, 1, '밸브 자동 수질 모드', b'1'),
            ('tu_cleaning_stts', 3, 1, 1, '탁도 세정 상태', b'1'),
            ('cl_cleaning_stts', 3, 1, 1, '염소 세정 상태', b'1'),
            ('CONTROL', 3, 2, 3, '장치제어', b'1'),
            ('SETTING', 3, 2, 3, '장치설정', b'1');
            INSERT INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `description`, `activation`) VALUES
            ('ph_val', 5, 1, 2, '계측기 pH', b'1'),
            ('cl_val', 5, 1, 2, '계측기 CL', b'1'),
            ('tu_val', 5, 1, 2, '계측기 TU', b'1'),
            ('ec_val', 5, 1, 2, '계측기 EC', b'1'),
            ('watertemp_val', 5, 1, 2, '계측기 수온', b'1'),
            ('color_val', 5, 1, 2, '계측기 색도', b'1'),
            ('ph2_val', 5, 1, 2, '계측기 pH 2', b'1'),
            ('cl2_val', 5, 1, 2, '계측기 CL 2', b'1'),
            ('tu2_val', 5, 1, 2, '계측기 TU 2', b'1'),
            ('ec2_val', 5, 1, 2, '계측기 EC 2', b'1'),
            ('watertemp2_val', 5, 1, 2, '계측기 수온 2', b'1'),
            ('color2_val', 5, 1, 2, '계측기 색도 2', b'1'),
            ('sample_water_stts', 5, 1, 2, '샘플수감시', b'1'),
            ('evalve_fclose_stts', 5, 1, 1, '밸브 FullClose', b'1'),
            ('evalve_fopen_stts', 5, 1, 1, '밸브 FullOpen', b'1'),
            ('evalve_stop_stts', 5, 1, 1, '밸브 Stop', b'1'),
            ('evalve_closing_stts', 5, 1, 1, '밸브 Closing', b'1'),
            ('evalve_opening_stts', 5, 1, 1, '밸브 Opening', b'1'),
            ('evalve_auto_stts', 5, 1, 1, '밸브 자동 모드', b'1'),
            ('evalve_manual_stts', 5, 1, 1, '밸브 수동 모드', b'1'),
            ('evalve_auto_quality_mode', 5, 1, 1, '밸브 자동 수질 모드', b'1'),
            ('tu_cleaning_stts', 5, 1, 1, '탁도 세정 상태', b'1'),
            ('cl_cleaning_stts', 5, 1, 1, '염소 세정 상태', b'1'),
            ('CONTROL', 5, 2, 3, '장치제어', b'1'),
            ('SETTING', 5, 2, 3, '장치설정', b'1');
            INSERT INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `description`, `activation`) VALUES
            ('ph_val', 6, 1, 2, '계측기 pH', b'1'),
            ('cl_val', 6, 1, 2, '계측기 CL', b'1'),
            ('tu_val', 6, 1, 2, '계측기 TU', b'1'),
            ('ec_val', 6, 1, 2, '계측기 EC', b'1'),
            ('watertemp_val', 6, 1, 2, '계측기 수온', b'1'),
            ('color_val', 6, 1, 2, '계측기 색도', b'1'),
            ('ph2_val', 6, 1, 2, '계측기 pH 2', b'1'),
            ('cl2_val', 6, 1, 2, '계측기 CL 2', b'1'),
            ('tu2_val', 6, 1, 2, '계측기 TU 2', b'1'),
            ('ec2_val', 6, 1, 2, '계측기 EC 2', b'1'),
            ('watertemp2_val', 6, 1, 2, '계측기 수온 2', b'1'),
            ('color2_val', 6, 1, 2, '계측기 색도 2', b'1'),
            ('sample_water_stts', 6, 1, 2, '샘플수감시', b'1'),
            ('evalve_fclose_stts', 6, 1, 1, '밸브 FullClose', b'1'),
            ('evalve_fopen_stts', 6, 1, 1, '밸브 FullOpen', b'1'),
            ('evalve_stop_stts', 6, 1, 1, '밸브 Stop', b'1'),
            ('evalve_closing_stts', 6, 1, 1, '밸브 Closing', b'1'),
            ('evalve_opening_stts', 6, 1, 1, '밸브 Opening', b'1'),
            ('evalve_auto_stts', 6, 1, 1, '밸브 자동 모드', b'1'),
            ('evalve_manual_stts', 6, 1, 1, '밸브 수동 모드', b'1'),
            ('evalve_auto_quality_mode', 6, 1, 1, '밸브 자동 수질 모드', b'1'),
            ('tu_cleaning_stts', 6, 1, 1, '탁도 세정 상태', b'1'),
            ('cl_cleaning_stts', 6, 1, 1, '염소 세정 상태', b'1'),
            ('CONTROL', 6, 2, 3, '장치제어', b'1'),
            ('SETTING', 6, 2, 3, '장치설정', b'1');
            --

            -- 5. rms_user_default_setting의 "alarm" 기본값 수정, rms_user_setting 에 `ADS.` 접두사 추가
            UPDATE rms_user_default_setting
            SET json = '["1","2","3","4","5","6","7","8","9","CONTROL","ADS.i5_cl_val","ADS.i5_ec_val","ADS.i5_ph_val","ADS.i5_tu_val","ADS.i5_water_temp_val","ADS.i5_comm_stts"]'
            WHERE `key` = 'alarm';
            UPDATE rms_user_setting
            SET json = REGEXP_REPLACE(json, '"([a-zA-Z0-9]+_[a-zA-Z0-9_]+)"', '"ADS.\\1"');
            UPDATE rms_user_setting
            SET json = REGEXP_REPLACE(json, '"ADS.(\\d+)"', '"\\1"');
            UPDATE rms_user_setting
            SET json = REPLACE(json, '"ADS.CONTROL"', '"CONTROL"');
            UPDATE rms_user_setting
            SET json = REPLACE(json, '"ADS.SETTING"', '"SETTING"');
            --
            
            -- 버전 업데이트 (상세 변경 내역 포함)
            INSERT INTO db_version (version, description, dt) 
            VALUES (@VERSION_TO, @VERSION_DESCRIPTION, CURRENT_TIMESTAMP(3));
            
            -- 모든 작업이 성공적으로 완료되면 커밋
            COMMIT;
            
            SELECT CONCAT('성공적으로 버전 ', @VERSION_TO, '로 마이그레이션되었습니다.') AS 'Success';
        END;
        
    ELSEIF current_ver >= @VERSION_TO THEN
        SELECT CONCAT('이미 최신 버전(', current_ver, ')입니다. 마이그레이션이 필요하지 않습니다.') AS 'Info';
    
    ELSE
        SELECT CONCAT('현재 버전(', current_ver, ')이 필요한 버전(', @VERSION_FROM, ')과 다릅니다. 먼저 이전 마이그레이션을 실행하세요.') AS 'Warning';
    END IF;
END //
DELIMITER ;

-- 프로시저 실행
CALL migrate_to_new_version();

-- 프로시저 삭제
DROP PROCEDURE IF EXISTS migrate_to_new_version;