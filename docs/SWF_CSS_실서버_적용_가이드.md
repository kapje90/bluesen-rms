# SWF(음용수) CSS 실서버 적용 가이드

## 개요
개발서버의 CSS 파일(`public/css/desktop/layout.css`)에서 SWF(음용수) 장치 상세 페이지에만 적용되는 CSS 스타일을 추출하여 실서버에 적용하는 가이드입니다.

## 적용 대상 페이지
- `/list/SWF/:deviceSrn` (SWF 장치 상세 페이지)

## 적용할 CSS 스타일

### 1. `.data_water` 관련 스타일 (1254-1405줄)

```css
/* 장비 데이터 - 수질값 start */
.data_water{

}
.data_water .contents{
	background-color: #EEF4FE;
}
.data_water .contents .list_val{
	display: flex;
	flex-wrap: wrap;
	gap: 20px 10px;
	padding-left: 20px;
	padding-right: 20px;
	padding-top: 28px;
	padding-bottom: 40px;
}
.data_water .contents .list_val .item{
	width: calc(50% - 5px);
	display: flex;
	flex-direction: column;
}
.data_water .contents .list_val .item .title{
	color: #374371;
	font-size: 14px;
	font-weight: 500;
	padding-bottom: 7px;
	padding-left: 10px;
}
.data_water .contents .list_val .item .info{
	position: relative;
	flex: 1;
	background-color: #fff;
	box-shadow: 0px 0px 10px #D8E1F2;
	border-radius: 10px;
	padding: 13px 14px 12px;
	padding-top: 34px;
}
.data_water .contents .list_val .item .info .num{
	color: #344A9A;
	font-size: 20px;
	font-weight: 500;
}
.data_water .contents .list_val .item .info .num.orange{
	color: #FF6600;
}
.data_water .contents .list_val .item .info .unit{
	color: #B7C3DB;
	position: absolute;
	top: 10px;
	right: 10px;
	font-size: 12px;
	font-weight: 400;
}
.data_water .contents .list_val .item .info.center{
	padding-top: 15px;
}	
.data_water .contents .list_val .item .info.center .cnter_text{
	width: 100%;
	height: 100%;
	display: flex;
	align-items: center;
	justify-content: center;
	color: #344A9A;
	font-weight: 500;
	font-size: 15px;
}

.data_water .contents .sensor_btn{
	padding-left: 20px;
	padding-right: 20px;
	padding-bottom: 30px;
}
.data_water .contents .sensor_btn .area_tit{
	position: relative;
	font-size: 15px;
	font-weight: 500;
	color: #000000;
}
.data_water .contents .sensor_btn .area_tit::before{
	content: "";
	display: inline-block;
	position: relative;
	width: 4px;
	height: 10px;
	border-radius: 5px;
	background-color: orange;
	transform: translateY(-4px);
}
.data_water .contents .sensor_btn .box_wrap{
	display: flex;
	padding-top: 15px;
}
.data_water .contents .sensor_btn .box_wrap .box {
	width: 50%;
	padding-top: 15px;
	border-right: 1px solid #D5E0F1;
	padding-top: 10px;
	padding-bottom: 10px;
	display: flex;
	flex-direction: column;
}
.data_water .contents .sensor_btn .box_wrap .box:first-of-type{
	padding-right: 20px;
	padding-left: 5px;
}
.data_water .contents .sensor_btn .box_wrap .box:last-of-type{
	padding-left: 20px;
	padding-right: 5px;
	border-right: 0;
}
.data_water .contents .sensor_btn .box_wrap .box{
	flex: 1;
}
.data_water .contents .sensor_btn .box_wrap .box .tit{
	font-size: 15px;
	font-weight: 600;
	color: #222222;
	padding-bottom: 7px;
}
.data_water .contents .sensor_btn .box_wrap .box .state{
	display: flex;
	justify-content: space-between;
	align-items: flex-end;
}
.data_water .contents .sensor_btn .box_wrap .box .state button{
	display: flex;
	align-items: center;
	justify-content: center;
	text-align: center;
	height: auto;
	/* padding: 6px 10px; */
	color: #344A9A;
	box-shadow: 0px 3px 7px #00000014;
	border: 1px solid #344A9A;
	border-radius: 2px;
	background-color: #fff;
	font-size: 13px;
    font-weight: 500;
	width: 65px;
	height: 27px;
}
.data_water .contents .sensor_btn .box_wrap .box .state.ing button{
	opacity: .3;
	cursor: default;
}
.data_water .contents .sensor_btn .box_wrap .box .img_zone{
	width: 35px;
	height: 35px;
}
.data_water .contents .sensor_btn .box_wrap .box .img_zone img{

}
/* 장비 데이터 수질값 end */
```

### 2. `.water_quality_status` 관련 스타일 (4907-4957줄)

```css
.sensor_btn:has(.water_quality_status) {
	padding-top: 32px;
	padding-bottom: 0 !important;
}
.sensor_btn:has(.water_quality_status) .area_tit::before{
	margin-right: 6px;
}
.water_quality_status {
    display: flex;
    justify-content: space-between;
    align-items: center;
    width: 100%;
    padding: 10px 20px;
    box-shadow: 0 0 5px #b2c1D833;
    border-radius: 10px;
    margin-top: 10px
}

.water_quality_status.status01 {
    background-color: #006dd9
}

.water_quality_status.status02 {
    background-color: #16a800
}

.water_quality_status.status03 {
    background-color: #ee1c04
}

.water_quality_status .left .big_t {
    color: #fff;
    font-size: 20px;
    font-weight: 500
}

.water_quality_status .left .small_t {
    color: #fff;
    font-size: 14px;
    font-weight: 500;
    margin-top: 5px;
    opacity: .75
}

.water_quality_status .right .circle {
    height: 60px;
    aspect-ratio: 1/1;
    background-color: rgba(0,0,0,.2);
    border-radius: 50%;
    padding: 13px
}
```

## 실서버 적용 방법

### 방법 1: CSS 파일 직접 수정 (권장)

1. 실서버에서 `public/css/desktop/layout.css` 파일을 열기
2. 위의 CSS 스타일을 해당 위치에 추가 또는 수정
   - `.data_water` 관련 스타일: 약 1254줄 근처
   - `.water_quality_status` 관련 스타일: 약 4907줄 근처
3. 파일 저장 후 브라우저 캐시 클리어

### 방법 2: 개발서버에서 파일 복사

```bash
# 개발서버에서 실서버로 CSS 파일 복사
scp /home/bluesen-rms/public/css/desktop/layout.css user@remote.bluesen.com:/opt/bluesen-rms/public/css/desktop/layout.css
```

**주의:** 이 방법은 전체 CSS 파일을 덮어쓰므로, 실서버에 다른 수정사항이 있다면 방법 1을 사용하세요.

## 적용 후 확인 사항

1. SWF 상세 페이지 접속: `https://remote.bluesen.com/list/SWF/SWF-25-000`
2. 다음 항목들이 정상적으로 표시되는지 확인:
   - 수질 데이터 필드 (탁도, 잔류염소, 수소이온, 수온, 전기전도도, 유량)
   - 수질 음용 적합성 판정 영역 (배경색, 텍스트 색상, 아이콘 크기)
   - 센서 세정 버튼 영역
   - 전체 레이아웃이 정상적으로 표시되는지

3. 브라우저 개발자 도구에서 확인:
   - Elements 탭: HTML 구조 확인
   - Computed 탭: CSS 스타일이 제대로 적용되었는지 확인
   - Network 탭: CSS 파일이 제대로 로드되었는지 확인

## 문제 해결

### CSS가 적용되지 않는 경우
1. 브라우저 캐시 클리어 (Ctrl+Shift+R 또는 Cmd+Shift+R)
2. CSS 파일 경로 확인: `/css/desktop/layout.css`
3. CSS 파일이 제대로 저장되었는지 확인
4. 서버 재시작 필요 여부 확인 (일반적으로 불필요)

### 스타일이 깨지는 경우
1. CSS 선택자가 정확한지 확인
2. 다른 CSS 규칙과 충돌하는지 확인
3. 브라우저 개발자 도구에서 Computed 탭 확인

## 참고 사항

- 이 CSS 스타일은 SWF(음용수) 장치 상세 페이지에만 적용됩니다.
- 다른 장치 타입(ADS, UCX 등)에는 영향을 주지 않습니다.
- CSS 파일 위치: `public/css/desktop/layout.css`
- 개발서버 경로: `/home/bluesen-rms/public/css/desktop/layout.css`
- 실서버 경로: `/opt/bluesen-rms/public/css/desktop/layout.css` (예상)
