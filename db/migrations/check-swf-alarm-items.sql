-- --------------------------------------------------------
-- 실서버 DB 점검: 음수기(SWF) 경보 항목 개수 및 v1.6 추가분 존재 여부
-- --------------------------------------------------------

-- 1) SWF 장치타입 idx
SELECT idx, name AS device_type_name FROM rms_device_type WHERE name = 'SWF';

-- 2) 음수기 경보 항목 전체 (d_type = SWF의 idx)
SELECT ai.name, ai.d_type, ai.type, ai.activation, ai.description
FROM rms_alarm_items ai
JOIN rms_device_type dt ON ai.d_type = dt.idx AND dt.name = 'SWF'
ORDER BY ai.name;

-- 3) v1.6에서 추가한 6개 항목 존재 여부 (없으면 0건)
SELECT ai.name, ai.description, ai.activation
FROM rms_alarm_items ai
JOIN rms_device_type dt ON ai.d_type = dt.idx AND dt.name = 'SWF'
WHERE ai.name IN (
  'disinfection_ct', 'food_poison_index', 'daily_saved_carbon_amount',
  'daily_cold_water_amount', 'daily_hot_water_amount', 'daily_user_count'
);

-- 4) db_version (마이그레이션 버전 확인)
SELECT * FROM db_version ORDER BY idx DESC LIMIT 3;
