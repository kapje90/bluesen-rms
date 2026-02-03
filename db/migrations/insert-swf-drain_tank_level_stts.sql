-- --------------------------------------------------------
-- SWF(음수기) 경보 항목 "배수통 수위" 추가
-- 실서버 경보 등록 > 경보항목 드롭다운에 표시되도록 합니다.
-- 실행 후 앱 서버(PM2) 재시작 필요.
-- --------------------------------------------------------

SET @swf_d_type = 2;   -- SWF 장치타입 idx (필요 시 변경)
SET @type = 2;         -- Event (경보 등록 팝업에 표시)

INSERT IGNORE INTO `rms_alarm_items` (`name`, `d_type`, `type`, `ad_type`, `order`, `description`, `activation`) VALUES
('drain_tank_level_stts', @swf_d_type, @type, 1, 0, '배수통 수위', b'1');
