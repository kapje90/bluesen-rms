-- --------------------------------------------------------
-- db/migrations/v1.6.sql
-- 마이그레이션: 1.5 -> 1.6
-- 작성일: 2025-02-02
-- --------------------------------------------------------

-- 버전 변수 설정
SET @VERSION_FROM = '1.5';
SET @VERSION_TO = '1.6';
SET @VERSION_DESCRIPTION = '1. 음수기(SWF) 경보 항목 6종 추가 - 실서버 경보 페이지 19개 항목 반영';

DELIMITER //
CREATE PROCEDURE migrate_to_new_version()
BEGIN
    DECLARE current_ver CHAR(10);

    SELECT version INTO current_ver FROM db_version ORDER BY idx DESC LIMIT 1;

    IF current_ver = @VERSION_FROM THEN
        START TRANSACTION;

        BEGIN
            DECLARE EXIT HANDLER FOR SQLEXCEPTION
            BEGIN
                ROLLBACK;
                SELECT CONCAT('마이그레이션 중 오류가 발생했습니다. ', @VERSION_FROM, ' -> ', @VERSION_TO, ' 변경사항이 롤백되었습니다.') AS 'Error';
            END;

            -- 음수기(SWF) 경보 항목 6종 추가 (개발서버 19개와 동일하게)
            -- d_type=2(SWF), type=1(System), ad_type=2(아날로그)
            INSERT IGNORE INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `order`, `description`, `activation`) VALUES ('disinfection_ct', 2, 1, 2, 0, '소독능', b'1');
            INSERT IGNORE INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `order`, `description`, `activation`) VALUES ('food_poison_index', 2, 1, 2, 0, '식중독', b'1');
            INSERT IGNORE INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `order`, `description`, `activation`) VALUES ('daily_saved_carbon_amount', 2, 1, 2, 0, '탄소배출량', b'1');
            INSERT IGNORE INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `order`, `description`, `activation`) VALUES ('daily_cold_water_amount', 2, 1, 2, 0, '출수량(냉수)', b'1');
            INSERT IGNORE INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `order`, `description`, `activation`) VALUES ('daily_hot_water_amount', 2, 1, 2, 0, '출수량(온수)', b'1');
            INSERT IGNORE INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `order`, `description`, `activation`) VALUES ('daily_user_count', 2, 1, 2, 0, '음수기 사용자수', b'1');

            INSERT INTO db_version (version, description, dt)
            VALUES (@VERSION_TO, @VERSION_DESCRIPTION, CURRENT_TIMESTAMP(3));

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

CALL migrate_to_new_version();
DROP PROCEDURE IF EXISTS migrate_to_new_version;
