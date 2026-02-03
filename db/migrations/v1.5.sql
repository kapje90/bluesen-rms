-- --------------------------------------------------------
-- db/migrations/v1.1.sql
-- 마이그레이션: 1.1 -> 1.2
-- 작성일: 2025-06-09
-- --------------------------------------------------------

-- 버전 변수 설정 (수정 필요한 부분)
SET @VERSION_FROM = '1.4';  -- 필요 버전 (이전 버전)
SET @VERSION_TO = '1.5';    -- 업데이트 버전 (목표 버전)
SET @VERSION_DESCRIPTION = '1. 음수기의 장치 타입명을 DISPENSER -> SWF로 수정
2. 음수기 경보 타입 추가
3. 사용자 기본 경보 세팅 수정';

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
            -- 1. 음수기의 장치 타입명을 DISPENSER -> SWF로 수정
            UPDATE `rms_device_type` SET `name`='SWF' WHERE  `idx`=2;
            --

            -- 2. 음수기 경보 타입 추가
            INSERT IGNORE INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `order`, `description`, `activation`) VALUES ('booth_human_detect_stts', 2, 1, 1, 0, '부스인체감지', b'1');
            INSERT IGNORE INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `order`, `description`, `activation`) VALUES ('booth_door_auto_stts', 2, 1, 1, 0, '부스문열림 자동', b'1');
            INSERT IGNORE INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `order`, `description`, `activation`) VALUES ('booth_door_manual_stts', 2, 1, 1, 0, '부스문열림 수동', b'1');
            INSERT IGNORE INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `order`, `description`, `activation`) VALUES ('booth_door_lock_stts', 2, 1, 1, 0, '부스문열림 잠금', b'1');
            INSERT IGNORE INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `order`, `description`, `activation`) VALUES ('i5_tu_cleaning_stts', 2, 1, 1, 0, 'TU세정상태', b'1');
            INSERT IGNORE INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `order`, `description`, `activation`) VALUES ('i5_cl_cleaning_stts', 2, 1, 1, 0, 'CL세정상태', b'1');
            INSERT IGNORE INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `order`, `description`, `activation`) VALUES ('i5_sample_water_stts', 2, 1, 1, 0, '샘플수감시', b'1');
            INSERT IGNORE INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `order`, `description`, `activation`) VALUES ('i5_ph_val', 2, 1, 2, 0, '계측기pH', b'1');
            INSERT IGNORE INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `order`, `description`, `activation`) VALUES ('i5_cl_val', 2, 1, 2, 0, '계측기CL', b'1');
            INSERT IGNORE INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `order`, `description`, `activation`) VALUES ('i5_tu_val', 2, 1, 2, 0, '계측기TU', b'1');
            INSERT IGNORE INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `order`, `description`, `activation`) VALUES ('i5_ec_val', 2, 1, 2, 0, '계측기EC', b'1');
            INSERT IGNORE INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `order`, `description`, `activation`) VALUES ('i5_water_temp_val', 2, 1, 2, 0, '계측기수온', b'1');
            INSERT IGNORE INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `order`, `description`, `activation`) VALUES ('driking_water_quality_result', 2, 1, 2, 0, '수질판정', b'1');
            INSERT IGNORE INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `order`, `description`, `activation`) VALUES ('virus_inactivation_rate', 2, 1, 2, 0, '소독능판정', b'1');
            INSERT IGNORE INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `order`, `description`, `activation`) VALUES ('food_poison_level', 2, 1, 2, 0, '식중독지수', b'1');
            INSERT IGNORE INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `order`, `description`, `activation`) VALUES ('CONTROL', 2, 2, 3, 0, '장치제어', b'1');
            INSERT IGNORE INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `order`, `description`, `activation`) VALUES ('SETTING', 2, 2, 3, 0, '장치설정', b'1');
            --

            -- 3. 사용자 기본 경보 세팅 수정
            UPDATE rms_user_default_setting
            SET json = '["1","2","3","4","5","6","7","8","9","CONTROL","ADS.i5_cl_val","ADS.i5_ec_val","ADS.i5_ph_val","ADS.i5_tu_val","ADS.i5_water_temp_val","ADS.i5_comm_stts", "UCX.ph_val", "UCX.cl_val", "UCX.tu_val", "UCX.ec_val", "UCX.watertemp_val", "UCX.ph2_val", "UCX.cl2_val", "UCX.tu2_val", "UCX.ec2_val", "UCX.sensor1_cleaning_stts", "UCX.sensor2_cleaning_stts", "SWF.i5_cl_cleaning_stts", "SWF.i5_tu_cleaning_stts", "SWF.i5_cl_val", "SWF.i5_ec_val", "SWF.i5_ph_val","SWF.i5_tu_val","SWF.i5_water_temp_val"]'
            WHERE `key` = 'alarm';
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