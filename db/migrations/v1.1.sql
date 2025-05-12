-- --------------------------------------------------------
-- db/migrations/VERSION_TO.sql
-- 마이그레이션: 1.0 -> 1.1
-- 작성일: 2025-05-12
-- --------------------------------------------------------

-- 버전 변수 설정 (수정 필요한 부분)
SET @VERSION_FROM = '1.0';  -- 필요 버전 (이전 버전)
SET @VERSION_TO = '1.1';    -- 업데이트 버전 (목표 버전)
SET @VERSION_DESCRIPTION = '1. db_version 테이블에 description 컬럼 추가
2. rms_device_type 테이블의 TU90을 UCX로 변경 및 P2, P3 타입 추가
3. rms_device 테이블에 extra_json 컬럼 추가';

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