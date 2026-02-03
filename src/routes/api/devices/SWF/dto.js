
const Joi = require('joi');
const {
  AccessTokenDTO,
  CsrfAccessTokenDTO,
  DeviceSrnDTO
} = require('../../dto');
const { ValidateSchema: SWFSchemas } = require('../../../../utils/bluesen/swf/define');

// TODO: responses 정의해야 함.

// manage
const SWFDeviceCreateRequestDTO = {
  summary: 'SWF 타입 장치 추가',
  description: 'SWF 타입의 장치를 추가합니다.',
  tags: ['장치관리'],
  ...CsrfAccessTokenDTO,
  body: Joi.object({
    serial_number: Joi.string().pattern(/^[A-Z]{3}-[0-9]{2}-[0-9]{3}$/).required(),
    installation_date: Joi.date().required().example(new Date()),
    city: Joi.string().min(1).max(50).required(),
    address: Joi.string().min(1).max(255).required(),
    latitude: Joi.number().precision(6).required(),
    longitude: Joi.number().precision(6).required(),
    instrument_type: Joi.valid('Aqua2000-i5', 'None').required(),
    booth_type: Joi.valid('wf_mc1', 'wf_mc2', 'None').required(),
    parent_ae_name: Joi.string().required().allow(''),
    protocol_version: Joi.string().required(),
    device_name: Joi.string().required(),
    operation_start_time: Joi.string().pattern(/^([01]\d|2[0-3])[0-5]\d$/).required(),
    operation_end_time: Joi.string().pattern(/^([01]\d|2[0-3])[0-5]\d$/).required(),
    user_list: Joi.array().items(Joi.number().integer().min(1)).unique().required(),
  }).required()
};

const SWFDeviceUpdateRequestDTO = {
  summary: 'SWF 타입 장치 수정',
  description: 'SWF 타입의 장치를 수정합니다.',
  tags: ['장치관리'],
  ...CsrfAccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
  }).required(),
  body: Joi.object({
    installation_date: Joi.date().required().example(new Date()),
    city: Joi.string().min(1).max(50).required(),
    address: Joi.string().min(1).max(255).required(),
    latitude: Joi.number().precision(6).required(),
    longitude: Joi.number().precision(6).required(),
    instrument_type: Joi.valid('Aqua2000-i5', 'None').required(),
    booth_type: Joi.valid('wf_mc1', 'wf_mc2', 'None').required(),
    parent_ae_name: Joi.string().required().allow(''),
    protocol_version: Joi.string().required(),
    device_name: Joi.string().required(),
    operation_start_time: Joi.string().pattern(/^([01]\d|2[0-3])[0-5]\d$/).required(),
    operation_end_time: Joi.string().pattern(/^([01]\d|2[0-3])[0-5]\d$/).required(),
    user_list: Joi.array().items(Joi.number().integer().min(1)).unique().required(),
  }).required()
};

const SWFDeviceDeleteRequestDTO = {
  summary: 'SWF 타입 장치 삭제',
  description: 'SWF 타입의 장치를 삭제합니다.',
  tags: ['장치관리'],
  ...CsrfAccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
  }).required()
};

const SWFDeviceAIListRequestDTO = {
  summary: 'SWF 타입 장치 AI 기록 목록',
  description: 'SWF 타입의 장치에서 AI 데이터의 기록들을 가져옵니다.',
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

const SWFDeviceAILastRequestDTO = {
  summary: 'SWF 타입 장치 AI 마지막 값',
  description: 'SWF 타입의 장치에서 AI 데이터의 마지막 값을 가져옵니다.',
  tags: ['장치관리'],
  ...AccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
  }).required(),
};

const SWFDeviceDIListRequestDTO = {
  summary: 'SWF 타입 장치 DI 기록 목록',
  description: 'SWF 타입의 장치에서 DI 데이터의 기록들을 가져옵니다.',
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

const SWFDeviceDILastRequestDTO = {
  summary: 'SWF 타입 장치 DI 마지막 값',
  description: 'SWF 타입의 장치에서 DI 데이터의 마지막 값을 가져옵니다.',
  tags: ['장치관리'],
  ...AccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
  }).required(),
};

const SWFDeviceAIDIListRequestDTO = {
  summary: 'SWF 타입 장치 AI, DI 기록 목록',
  description: 'SWF 타입의 장치에서 AI, DI 데이터의 기록들을 가져옵니다.',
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
const SWFAlarmCreateRequestDTO = {
  summary: 'SWF 타입 장치 경보 설정 추가',
  description: 'SWF 타입의 장치에 경보 설정을 추가합니다.',
  tags: ['경보설정'],
  ...CsrfAccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
  }).required(),
  body: SWFSchemas['Alarm/Setting']
};

const SWFAlarmUpdateRequestDTO = {
  summary: 'SWF 타입 장치 경보 설정 수정',
  description: 'SWF 타입의 장치에 경보 설정을 수정합니다.',
  tags: ['경보설정'],
  ...CsrfAccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
    rn: Joi.string().required().pattern(/^[a-zA-Z1-5\_]+:[0-8]$/)
      .description('경보 항목과 경보 종류가 클론으로 구분된 경보 설정 리소스 명')
  }).required(),
  body: SWFSchemas['Alarm/Setting']
};

const SWFAlarmDeleteRequestDTO = {
  summary: 'SWF 타입 장치 경보 설정 삭제',
  description: 'SWF 타입의 장치에 경보 설정을 삭제합니다.',
  tags: ['경보설정'],
  ...CsrfAccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
    rn: Joi.string().required().pattern(/^[a-zA-Z1-5\_]+:[0-8]$/)
      .description('경보 항목과 경보 종류가 클론으로 구분된 경보 설정 리소스 명')
  }).required(),
};

const SWFAlarmAlertRequestDTO = {
  summary: 'SWF 타입 장치 경보 발생',
  description: `SWF 타입의 장치로 경보를 방생 시킵니다. 이 API는 개발 환경에서만 나타납니다.
개발 환경이 아니지만 API를 테스트할 수 있을 경우 실행환경을 확인해 주세요.`,
  tags: ['경보설정'],
  ...CsrfAccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
  }).required(),
  body: SWFSchemas['Alarm/Setting']
};

const SWFAlarmRecogRequestDTO = {
  summary: 'SWF 타입 장치 경보 인식',
  description: `SWF 타입의 장치에서 발생한 경보를 인식 상태로 변경합니다.`,
  tags: ['경보설정'],
  ...CsrfAccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
    rn: Joi.string().required()
      .description('장치 내에 발생한 경보의 이름과 중복되지 않는 이름, ISO format')
  }).required(),
};


// control
const SWFDeviceRefreshRequestDTO = {
  summary: 'SWF 타입 장치 새 데이터 요청',
  description: `SWF 타입의 장치 데이터를 최신 데이터로 나오도록 요청 합니다.`,
  tags: ['장치제어'],
  ...CsrfAccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
  }).required(),
};

const SWFDevicReboodRequestDTO = {
  summary: 'SWF 타입 장치 재부팅 요청',
  description: `SWF 타입의 장치를 재부팅 시키는 요청을 전송합니다.`,
  tags: ['장치제어'],
  ...CsrfAccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
  }).required(),
};

const SWFDevicDORequestDTO = {
  summary: 'SWF 타입 장치 작업 요청',
  description: `SWF 타입의 장치로 디지털 정보와 함께 작업 요청을 전송합니다.`,
  tags: ['장치제어'],
  ...CsrfAccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
  }).required(),
  body: SWFSchemas.DO.humanSchema
};

const SWFDevicAORequestDTO = {
  summary: 'SWF 타입 장치 작업 요청',
  description: `SWF 타입의 장치로 아날로그 정보와 함께 작업 요청을 전송합니다.`,
  tags: ['장치제어'],
  ...CsrfAccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
  }).required(),
  body: SWFSchemas.AO.humanSchema
};

const SWFDevicINFORequestDTO = {
  summary: 'SWF 타입 장치 작업 요청',
  description: 'SWF 타입의 장치로 운영 시간 정보 및 취수원 정보와 함께 작업 요청을 전송합니다.',
  tags: ['장치제어'],
  ...CsrfAccessTokenDTO,
  params: Joi.object({
    deviceSrn: DeviceSrnDTO,
  }).required(),
  body: Joi.object({
    operation_start_time: Joi.string().pattern(/^([01]\d|2[0-3])[0-5]\d$/),
    operation_end_time: Joi.string().pattern(/^([01]\d|2[0-3])[0-5]\d$/),
    operation_wait_time: Joi.alternatives().try(Joi.string(), Joi.number()).allow(''),
    data_transfer_time: Joi.alternatives().try(Joi.string(), Joi.number()).allow(''),
  }).required().unknown(true)
};

module.exports = {
  manage: {
    SWFDeviceCreateRequestDTO,
    SWFDeviceUpdateRequestDTO,
    SWFDeviceDeleteRequestDTO,
    SWFDeviceAIListRequestDTO,
    SWFDeviceAILastRequestDTO,
    SWFDeviceDIListRequestDTO,
    SWFDeviceDILastRequestDTO,
    SWFDeviceAIDIListRequestDTO,
  },
  alarm: {
    SWFAlarmCreateRequestDTO,
    SWFAlarmUpdateRequestDTO,
    SWFAlarmDeleteRequestDTO,
    SWFAlarmAlertRequestDTO,
    SWFAlarmRecogRequestDTO,
  },
  control: {
    SWFDeviceRefreshRequestDTO,
    SWFDevicReboodRequestDTO,
    SWFDevicDORequestDTO,
    SWFDevicAORequestDTO,
    SWFDevicINFORequestDTO,
  },
};