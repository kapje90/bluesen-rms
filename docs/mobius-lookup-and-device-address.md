# 모비우스 lookup 테이블과 장치 주소(이름) 관계

## 1. "대구광역시 달성군 구지면 본사공장#01"은 어디에 있나?

이 **주소/장치 이름**은 **모비우스 DB의 lookup 테이블에는 없습니다.**

| 저장 위치 | 내용 |
|-----------|------|
| **bluesen_rms.rms_device** | `address` 컬럼에 "대구광역시 달성군 구지면 본사공장#01" 저장 |
| **mobiusdb.lookup** | 주소/이름 없음. **장치 식별은 경로(ri)만 사용** (예: `/Mobius/ADS_27710380_02`) |

즉, **같은 장치**를  
- Bluesen RMS에서는 **주소(또는 이름)** 로 보고  
- 모비우스에서는 **SRN(시리얼 번호)** 기반 경로로 씁니다.

---

## 2. lookup 테이블에는 어떻게 들어가나?

장치를 등록하면 Bluesen RMS가 **OneM2M API**로 모비우스에 다음을 만듭니다.

1. **AE(Application Entity)**  
   - `createAE(serial_number)` 호출  
   - 예: serial_number = `ADS_27710380_02`  
   - 모비우스에 **리소스 타입 ty=2** 인 행이 생기고,  
     **ri** = `/Mobius/ADS_27710380_02`, **rn** = `ADS_27710380_02` 형태로 들어갑니다.

2. **컨테이너(CNT, ty=3)**  
   - AE 아래에 `DI`, `AI`, `Info` 등 컨테이너 생성  
   - 예: **ri** = `/Mobius/ADS_27710380_02/DI`, **pi** = `/Mobius/ADS_27710380_02`

3. **CIN(Content Instance, ty=4)**  
   - 장치가 데이터를 보낼 때마다 해당 컨테이너 아래에 CIN 추가  
   - **pi** = 해당 컨테이너의 ri (예: `/Mobius/ADS_27710380_02/DI`)

lookup에는 **pi, ri, ty, ct, lt, rn** 등 OneM2M 리소스 메타만 있고,  
**주소나 "본사공장#01" 같은 이름 문자열은 저장되지 않습니다.**  
장치를 구분하는 키는 **ri(경로)** 이고, 그 경로에 **SRN(예: ADS_27710380_02)** 이 들어갑니다.

---

## 3. 해당 장치를 “특정”해서 넣는 방법

“대구광역시 달성군 구지면 본사공장#01”에 데이터를 넣으려면:

1. **Bluesen RMS DB에서 주소/이름으로 SRN 찾기**
2. **그 SRN으로 모비우스 경로(ri/pi)를 정해서** CIN을 넣기 (API 또는 직접 SQL)

### 3.1. 주소(또는 이름)로 SRN 찾기 (bluesen_rms)

```sql
-- 주소에 "본사공장#01" 또는 "구지면"이 포함된 장치
SELECT idx, srn, type, city, address, extra_json
FROM bluesen_rms.rms_device
WHERE address LIKE '%본사공장#01%'
   OR address LIKE '%구지면%';
```

예시 결과: **srn = ADS_27710380_02** (본사공장#01은 이 SRN과 매핑됨)

### 3.2. 해당 장치만 모비우스 lookup에서 보기 (mobiusdb)

SRN을 알았다면 **ri**에 SRN이 들어간 행만 보면 됩니다.

```sql
-- SRN으로 해당 장치의 모든 리소스 (AE, 컨테이너, CIN 등)
SELECT pi, ri, ty, rn, ct, lt
FROM mobiusdb.lookup
WHERE ri LIKE '%/ADS_27710380_02%'
ORDER BY ri;
```

- **ty=2**: 해당 장치 AE  
- **ty=3**: DI, AI, Info 등 컨테이너  
- **ty=4**: CIN(실제 데이터)

### 3.3. 해당 장치에만 CIN(데이터) 넣기

- **API 사용(권장)**  
  - 이미 만든 스크립트처럼 **SRN**을 사용해 해당 장치에만 넣을 수 있습니다.  
  - 예: `createContent('ADS_27710380_02', 'DI', con)`  
  - “대구광역시 달성군 구지면 본사공장#01” = **ADS_27710380_02** 이므로,  
    `insert_test_cin.js`에서 `DEVICE_SRN = 'ADS_27710380_02'` 로 두면 이 장치에만 들어갑니다.

- **직접 SQL로 넣을 때**  
  - `db/insert-ads-test-cin.sql` 에서  
    `@CONTAINER_RI = '/Mobius/ADS_27710380_02/DI'`  
  - 즉, **1) 주소로 SRN 조회 → 2) CONTAINER_RI를 `/Mobius/{SRN}/DI`(또는 AI 등)로 설정** 하면 이 장치만 특정됩니다.

---

## 4. 요약

| 질문 | 답변 |
|------|------|
| “대구광역시 달성군 구지면 본사공장#01”이 lookup에 어떻게 들어가나? | **들어가지 않습니다.** 주소/이름은 **bluesen_rms.rms_device.address** 에 있고, lookup에는 **리소스 경로(ri)** 만 들어갑니다. |
| lookup에는 뭐가 들어가나? | 장치당 **AE(ty=2)** 한 개, 그 아래 **컨테이너(ty=3)**, 그 아래 **CIN(ty=4)**. 모두 **ri/pi**에 **SRN**(예: ADS_27710380_02)이 포함된 경로로 저장됩니다. |
| 이 장치를 특정해서 넣는 방법? | ① **bluesen_rms**에서 주소로 **SRN** 조회 (예: ADS_27710380_02)  
② 모비우스에서는 **그 SRN**으로 경로 지정: `/Mobius/ADS_27710380_02/DI` 등  
③ API면 `createContent('ADS_27710380_02', 'DI', con)`, SQL이면 `CONTAINER_RI = '/Mobius/ADS_27710380_02/DI'` |

이렇게 하면 “대구광역시 달성군 구지면 본사공장#01” 장치만 골라서 mobiusdb에 값을 넣을 수 있습니다.
