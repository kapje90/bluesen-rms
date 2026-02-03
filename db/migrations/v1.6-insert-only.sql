-- --------------------------------------------------------
-- v1.6 음수기 경보 항목 6종만 추가 (버전 체크 없이 실행)
-- 실서버에서 v1.6 프로시저가 버전 조건으로 INSERT를 건너뛴 경우,
-- 이 파일만 실행한 뒤 **앱 서버(PM2/Node)를 재시작**하세요.
-- --------------------------------------------------------

-- 1) 실서버 SWF 장치타입 idx 확인 (보통 2)
-- SELECT idx, name FROM rms_device_type WHERE name = 'SWF';

-- 2) 아래 @swf_d_type 에 실서버의 SWF idx 를 넣고 실행 (기본 2)
SET @swf_d_type = 2;

INSERT IGNORE INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `order`, `description`, `activation`) VALUES
('disinfection_ct', @swf_d_type, 1, 2, 0, '소독능', b'1'),
('food_poison_index', @swf_d_type, 1, 2, 0, '식중독', b'1'),
('daily_saved_carbon_amount', @swf_d_type, 1, 2, 0, '탄소배출량', b'1'),
('daily_cold_water_amount', @swf_d_type, 1, 2, 0, '출수량(냉수)', b'1'),
('daily_hot_water_amount', @swf_d_type, 1, 2, 0, '출수량(온수)', b'1'),
('daily_user_count', @swf_d_type, 1, 2, 0, '음수기 사용자수', b'1'),
('drain_tank_level_stts', @swf_d_type, 2, 1, 0, '배수통 수위', b'1');
