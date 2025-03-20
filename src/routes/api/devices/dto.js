
const Joi = require('joi');
const {
  AccessTokenDTO,
  CsrfAccessTokenDTO,
  DeviceSrnDTO
} = require('../dto');
const { ValidateSchema: AdsSchemas } = require('../../../utils/bluesen/ads/define');

// TODO: responses 정의해야 함.

// manage
const DevicesRequestDTO = {
  summary: '장치 목록',
  description: '장치 목록을 가져옵니다.',
  tags: ['장치관리'],
  ...AccessTokenDTO,
  query: Joi.object({
    p: Joi.number().integer().min(0).description('페이지 번호'),
    ps: Joi.number().integer().min(0).description('페이지 크기'),
    ds: Joi.string().min(1).max(50).description('장치 일련번호'),
    dt: Joi.string().min(1).case('upper').description('장치 타입'),
    tu: Joi.number().integer().positive().description('사용자'),
    il: Joi.string().min(1).max(255).description('장치 설치 주소'),
    sns: Joi.string().valid('asc', 'desc').description('장치 일련번호로 정렬'),
    dts: Joi.string().valid('asc', 'desc').description('장치 타입로 정렬'),
    rds: Joi.string().valid('asc', 'desc').description('장치 설치위치로 정렬'),
    ils: Joi.string().valid('asc', 'desc').description('장치 주소로 정렬'),
    mode: Joi.string().valid('api', 'download').default('api').description('요청 모드를 설정'),
    format: Joi.string().valid('xlsx', 'csv', 'json').default('xlsx').description('<b>mode<b>가 <b>download</b>일 때 다운로드할 파일 서식 지정')
  }).required()
};

const DevicesCreateByFileRequestDTO = {
  summary: '장치 일괄등록',
  description: '파일을 통해서 장치를 일괄 등록합니다.',
  tags: ['장치관리'],
  ...CsrfAccessTokenDTO,
};


const ADSDeviceCreateRequestDTO = {
  summary: 'ADS 타입 장치 추가',
  description: 'ADS 타입의 장치를 추가합니다.',
  tags: ['장치관리'],
  ...CsrfAccessTokenDTO,
  body: Joi.object({
    serial_number: Joi.string().pattern(/^[A-Z]{3}-[0-9]{2}-[0-9]{3}$/).required(),
    installation_date: Joi.date().required().example(new Date()),
    city: Joi.string().min(1).max(50).required(),
    address: Joi.string().min(1).max(255).required(),
    latitude: Joi.number().precision(6).required(),
    longitude: Joi.number().precision(6).required(),
    user_list: Joi.array().items(Joi.number().integer().min(1)).unique().required(),
  }).required()
};

const ADSDeviceUpdateRequestDTO = {
  summary: 'ADS 타입 장치 수정',
  description: 'ADS 타입의 장치를 수정합니다.',
  tags: ['장치관리'],
  ...CsrfAccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
  }).required(),
  body: Joi.object({
    // serial_number: Joi.string().min(1).max(50).required(),
    installation_date: Joi.date().required().example(new Date()),
    city: Joi.string().min(1).max(50).required(),
    address: Joi.string().min(1).max(255).required(),
    latitude: Joi.number().precision(6).required(),
    longitude: Joi.number().precision(6).required(),
    user_list: Joi.array().items(Joi.number().integer().min(1)).unique().required(),
  }).required()
};

const ADSDeviceDeleteRequestDTO = {
  summary: 'ADS 타입 장치 삭제',
  description: 'ADS 타입의 장치를 삭제합니다.',
  tags: ['장치관리'],
  ...CsrfAccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
  }).required()
};

const ADSDeviceAIListRequestDTO = {
  summary: 'ADS 타입 장치 AI 기록 목록',
  description: 'ADS 타입의 장치에서 AI 데이터의 기록들을 가져옵니다.',
  tags: ['장치관리'],
  ...AccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
  }).required(),
  query: Joi.object({
    start: Joi.date(),
    end: Joi.date(),
  }).required(),
};

const ADSDeviceAILastRequestDTO = {
  summary: 'ADS 타입 장치 AI 마지막 값',
  description: 'ADS 타입의 장치에서 AI 데이터의 마지막 값을 가져옵니다.',
  tags: ['장치관리'],
  ...AccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
  }).required(),
};

const ADSDeviceDIListRequestDTO = {
  summary: 'ADS 타입 장치 DI 기록 목록',
  description: 'ADS 타입의 장치에서 DI 데이터의 기록들을 가져옵니다.',
  tags: ['장치관리'],
  ...AccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
  }).required(),
  query: Joi.object({
    start: Joi.date(),
    end: Joi.date(),
  }).required(),
};

const ADSDeviceDILastRequestDTO = {
  summary: 'ADS 타입 장치 DI 마지막 값',
  description: 'ADS 타입의 장치에서 DI 데이터의 마지막 값을 가져옵니다.',
  tags: ['장치관리'],
  ...AccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
  }).required(),
};

const ADSDeviceAIDIListRequestDTO = {
  summary: 'ADS 타입 장치 AI, DI 기록 목록',
  description: 'ADS 타입의 장치에서 AI, DI 데이터의 기록들을 가져옵니다.',
  tags: ['장치관리'],
  ...AccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
  }).required(),
  query: Joi.object({
    start: Joi.date(),
    end: Joi.date(),
    mode: Joi.string().valid('api', 'download').default('api').description('요청 모드를 설정'),
    format: Joi.string().valid('xlsx', 'csv', 'json').default('xlsx').description('<b>mode<b>가 <b>download</b>일 때 다운로드할 파일 서식 지정')
  }).required(),
};

// alarm
const ADSAlarmCreateRequestDTO = {
  summary: 'ADS 타입 장치 경보 설정 추가',
  description: 'ADS 타입의 장치에 경보 설정을 추가합니다.',
  tags: ['경보설정'],
  ...CsrfAccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
  }).required(),
  body: AdsSchemas['Alarm/Setting']
};

const ADSAlarmUpdateRequestDTO = {
  summary: 'ADS 타입 장치 경보 설정 수정',
  description: 'ADS 타입의 장치에 경보 설정을 수정합니다.',
  tags: ['경보설정'],
  ...CsrfAccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
    rn: Joi.string().required().pattern(/^[a-zA-Z1-5\_]+:[0-8]$/)
      .description('경보 항목과 경보 종류가 클론으로 구분된 경보 설정 리소스 명')
  }).required(),
  body: AdsSchemas['Alarm/Setting']
};

const ADSAlarmDeleteRequestDTO = {
  summary: 'ADS 타입 장치 경보 설정 삭제',
  description: 'ADS 타입의 장치에 경보 설정을 삭제합니다.',
  tags: ['경보설정'],
  ...CsrfAccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
    rn: Joi.string().required().pattern(/^[a-zA-Z1-5\_]+:[0-8]$/)
      .description('경보 항목과 경보 종류가 클론으로 구분된 경보 설정 리소스 명')
  }).required(),
};

const ADSAlarmAlertRequestDTO = {
  summary: 'ADS 타입 장치 경보 발생',
  description: `ADS 타입의 장치로 경보를 방생 시킵니다. 이 API는 개발 환경에서만 나타납니다.
개발 환경이 아니지만 API를 테스트할 수 있을 경우 실행환경을 확인해 주세요.`,
  tags: ['경보설정'],
  ...CsrfAccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
  }).required(),
  body: AdsSchemas['Alarm/Setting']
};

const ADSAlarmRecogRequestDTO = {
  summary: 'ADS 타입 장치 경보 인식',
  description: `ADS 타입의 장치에서 발생한 경보를 인식 상태로 변경합니다.`,
  tags: ['경보설정'],
  ...CsrfAccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
    rn: Joi.string().required()
      .description('장치 내에 발생한 경보의 이름과 중복되지 않는 이름, ISO format')
  }).required(),
};


// control
const ADSDeviceRefreshRequestDTO = {
  summary: 'ADS 타입 장치 새 데이터 요청',
  description: `ADS 타입의 장치 데이터를 최신 데이터로 나오도록 요청 합니다.`,
  tags: ['장치제어'],
  ...CsrfAccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
  }).required(),
};

const ADSDevicReboodRequestDTO = {
  summary: 'ADS 타입 장치 재부팅 요청',
  description: `ADS 타입의 장치를 재부팅 시키는 요청을 전송합니다.`,
  tags: ['장치제어'],
  ...CsrfAccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
  }).required(),
};

const ADSDevicDORequestDTO = {
  summary: 'ADS 타입 장치 작업 요청',
  description: `ADS 타입의 장치로 디지털 정보와 함께 작업 요청을 전송합니다.`,
  tags: ['장치제어'],
  ...CsrfAccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
  }).required(),
  body: AdsSchemas.DO.humanSchema
};

const ADSDevicAORequestDTO = {
  summary: 'ADS 타입 장치 작업 요청',
  description: `ADS 타입의 장치로 아날로그 정보와 함께 작업 요청을 전송합니다.`,
  tags: ['장치제어'],
  ...CsrfAccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
  }).required(),
  body: AdsSchemas.AO.humanSchema
};



// history
const DevicesHistoryRequestDTO = {
  summary: '장치 경보 기록',
  description: `장치에서 발생한 경보의 이력을 가져옵니다.`,
  tags: ['장치이력'],
  ...AccessTokenDTO,
  query: Joi.object({
    ds: Joi.alternatives().try(
      Joi.array().items(Joi.string()),
      Joi.string().custom((value, helpers) => [value])
    ).description('장치 일련번호'),
    d: Joi.number().integer().min(0).description('가져올 범위(단위: 일)'),
    m: Joi.number().integer().min(0).description('가져올 범위(단위: 개월)'),
    dt: Joi.string().min(1).case('upper').description('장치 타입'),
    al: Joi.number().integer().min(0).max(9).description('경보 레벨'),
    at: Joi.number().integer().min(0).max(8).description('경보 종류'),
    as: Joi.alternatives().try(
      Joi.array().items(Joi.number().integer().valid(0, 1, 2)),
      Joi.number().integer().valid(0, 1, 2).custom((value, helpers) => [value])
    ).description('경보 상태(해제: 0, 발생: 1, 인식: 2)'),
    sm: Joi.date().description('범위, 시작 일시, 사용시 `m` 쿼리는 무시됩니다.'),
    em: Joi.date().description('범위, 종료 일시, 사용시 `m` 쿼리는 무시됩니다.'),
    ait: Joi.string().min(1).description('장치 설치 지역'),
    am: Joi.string().min(1).description('경보 메시지'),
    p: Joi.number().integer().min(0).description('페이지 번호'),
    ps: Joi.number().integer().min(0).description('페이지 크기'),
    dts: Joi.string().valid('asc', 'desc').description('장치 타입로 정렬'),
    ils: Joi.string().valid('asc', 'desc').description('장치 주소로 정렬'),
    ots: Joi.string().valid('asc', 'desc').description('경보 발생 시간으로 정렬'),
    dus: Joi.string().valid('asc', 'desc').description('경보 유지 시간으로 정렬'),
    lvs: Joi.string().valid('asc', 'desc').description('경보 레벨로 정렬'),
    mode: Joi.string().valid('api', 'download').default('api').description('요청 모드를 설정'),
    format: Joi.string().valid('xlsx', 'csv', 'json').default('xlsx').description('<b>mode<b>가 <b>download</b>일 때 다운로드할 파일 서식 지정')
  }).required()
};

const DevicesResetAlarmCountRequestDTO = {
  summary: '신규 경보 발생 건수 초기화',
  description: `모든 장치들에게서 발생한 신규 경보 발생 건수를 0으로 초기화 합니다.`,
  tags: ['장치이력'],
  ...AccessTokenDTO,
};

module.exports = {
  manage: {
    DevicesRequestDTO,
    DevicesCreateByFileRequestDTO,
    ADS: {
      ADSDeviceCreateRequestDTO,
      ADSDeviceUpdateRequestDTO,
      ADSDeviceDeleteRequestDTO,
      ADSDeviceAIListRequestDTO,
      ADSDeviceAILastRequestDTO,
      ADSDeviceDIListRequestDTO,
      ADSDeviceDILastRequestDTO,
      ADSDeviceAIDIListRequestDTO,
    }
  },
  alarm: {
    ADS: {
      ADSAlarmCreateRequestDTO,
      ADSAlarmUpdateRequestDTO,
      ADSAlarmDeleteRequestDTO,
      ADSAlarmAlertRequestDTO,
      ADSAlarmRecogRequestDTO,
    }
  },
  control: {
    ADS: {
      ADSDeviceRefreshRequestDTO,
      ADSDevicReboodRequestDTO,
      ADSDevicDORequestDTO,
      ADSDevicAORequestDTO,
    }
  },
  history: {
    DevicesHistoryRequestDTO,
    DevicesResetAlarmCountRequestDTO,
  }
};