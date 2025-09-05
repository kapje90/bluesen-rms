-- --------------------------------------------------------
-- db/migrations/v1.1.sql
-- 마이그레이션: 1.1 -> 1.2
-- 작성일: 2025-06-09
-- --------------------------------------------------------

-- 버전 변수 설정 (수정 필요한 부분)
SET @VERSION_FROM = '1.3';  -- 필요 버전 (이전 버전)
SET @VERSION_TO = '1.4';    -- 업데이트 버전 (목표 버전)
SET @VERSION_DESCRIPTION = '1. 경보 이력 테이블의 경보유지시간 타입을 TIME -> VARCHAR로 수정';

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
            -- 1. 1. 경보 이력 테이블의 경보유지시간 타입을 TIME -> VARCHAR로 수정
            ALTER TABLE `rms_alarm_history`
            CHANGE COLUMN `duration_time` `duration_time` VARCHAR(50) NULL DEFAULT NULL COMMENT '경보유지시간' AFTER `free_string`;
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