-- --------------------------------------------------------
-- db/migrations/v1.1.sql
-- 마이그레이션: 1.1 -> 1.2
-- 작성일: 2025-06-09
-- --------------------------------------------------------

-- 버전 변수 설정 (수정 필요한 부분)
SET @VERSION_FROM = '1.2';  -- 필요 버전 (이전 버전)
SET @VERSION_TO = '1.3';    -- 업데이트 버전 (목표 버전)
SET @VERSION_DESCRIPTION = '1. UCX 타입의 경보 항목 중 수온 2 는 비활성화
2. 경보항목 테이블에 정렬순서 열 추가 및 기본 정렬 순서 추가
3. 기본 설정 테이블 업데이트 (UCX.watertemp2_val 삭제) (rms_user_default_setting)';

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
            -- 1. UCX 타입의 경보 항목 중 수온 2 는 비활성화
            UPDATE `bluesen_rms`.`rms_alarm_items` SET `activation`=b'0' WHERE  `name`='watertemp2_val' AND `d_type`=3;
            --

            -- 2. 경보항목 테이블에 정렬순서 열 추가 및 기본 정렬 순서 추가
            ALTER TABLE `rms_alarm_items`
	        ADD COLUMN `order` INT UNSIGNED NOT NULL DEFAULT '0' COMMENT '정렬순서' AFTER `ad_type`;
            UPDATE `bluesen_rms`.`rms_alarm_items` SET `order`=1 WHERE  `name`='cl_val' AND `d_type`=3;
            UPDATE `bluesen_rms`.`rms_alarm_items` SET `order`=2 WHERE  `name`='ec_val' AND `d_type`=3;
            UPDATE `bluesen_rms`.`rms_alarm_items` SET `order`=3 WHERE  `name`='ph_val' AND `d_type`=3;
            UPDATE `bluesen_rms`.`rms_alarm_items` SET `order`=4 WHERE  `name`='tu2_val' AND `d_type`=3;
            UPDATE `bluesen_rms`.`rms_alarm_items` SET `order`=5 WHERE  `name`='cl2_val' AND `d_type`=3;
            UPDATE `bluesen_rms`.`rms_alarm_items` SET `order`=6 WHERE  `name`='ec2_val' AND `d_type`=3;
            UPDATE `bluesen_rms`.`rms_alarm_items` SET `order`=7 WHERE  `name`='ph2_val' AND `d_type`=3;
            UPDATE `bluesen_rms`.`rms_alarm_items` SET `order`=8 WHERE  `name`='watertemp_val' AND `d_type`=3;
            UPDATE `bluesen_rms`.`rms_alarm_items` SET `order`=9 WHERE  `name`='watertemp2_val' AND `d_type`=3;
            UPDATE `bluesen_rms`.`rms_alarm_items` SET `order`=10 WHERE  `name`='sensor1_cleaning_stts' AND `d_type`=3;
            UPDATE `bluesen_rms`.`rms_alarm_items` SET `order`=11 WHERE  `name`='sensor2_cleaning_stts' AND `d_type`=3;
            --

            -- 3. 기본 설정 테이블 업데이트 (UCX.watertemp2_val 삭제) (rms_user_default_setting)
            UPDATE rms_user_default_setting
            SET json = '["1","2","3","4","5","6","7","8","9","CONTROL","ADS.i5_cl_val","ADS.i5_ec_val","ADS.i5_ph_val","ADS.i5_tu_val","ADS.i5_water_temp_val","ADS.i5_comm_stts", "UCX.ph_val", "UCX.cl_val", "UCX.tu_val", "UCX.ec_val", "UCX.watertemp_val", "UCX.ph2_val", "UCX.cl2_val", "UCX.tu2_val", "UCX.ec2_val", "UCX.sensor1_cleaning_stts", "UCX.sensor2_cleaning_stts"]'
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