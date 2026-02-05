-- =============================================================================
-- "대구광역시 달성군 구지면 본사공장#01" 같은 주소/이름으로 장치 SRN 찾기
-- 및 해당 장치의 모비우스 lookup 행 조회
-- =============================================================================

-- 1) Bluesen RMS: 주소로 장치 SRN 조회
SELECT idx, srn, city, address, extra_json
FROM bluesen_rms.rms_device
WHERE address LIKE '%본사공장#01%'
   OR address LIKE '%구지면%';

-- 결과 예: srn = 'ADS_27710380_02'


-- 2) Mobius: 위에서 나온 SRN으로 lookup에서 해당 장치만 조회
--    (아래 'ADS_27710380_02'를 1) 결과의 srn 값으로 바꿔서 사용)
SELECT pi, ri, ty, rn, ct, lt
FROM mobiusdb.lookup
WHERE ri LIKE '%/ADS_27710380_02%'
ORDER BY ri;

-- ty: 2=AE(장치), 3=컨테이너(DI/AI/Info 등), 4=CIN(데이터 한 건)


-- 3) 특정 장치에 CIN 넣을 때 사용할 컨테이너 ri 확인 (DI 기준)
SELECT ri
FROM mobiusdb.lookup
WHERE ri LIKE '%/ADS_27710380_02/DI'
  AND ty = 3;

-- 결과 예: /Mobius/ADS_27710380_02/DI  → insert-ads-test-cin.sql 의 @CONTAINER_RI 에 사용
