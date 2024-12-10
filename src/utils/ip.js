/**
 * IPv6 주소인지 확인합니다.
 * @param {string} ip - 검사할 IP 주소
 * @returns {boolean} IPv6 주소 여부
 */
const isIPv6 = (ip) => {
  const ipv6Regex = /^(([0-9a-fA-F]{1,4}:){7,7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]{1,}|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9]))$/;
  return ipv6Regex.test(ip);
};

/**
 * IPv4 주소인지 확인합니다.
 * @param {string} ip - 검사할 IP 주소
 * @returns {boolean} IPv4 주소 여부
 */
const isIPv4 = (ip) => {
  const ipv4Regex = /^(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)\.(25[0-5]|2[0-4][0-9]|[01]?[0-9][0-9]?)$/;
  return ipv4Regex.test(ip);
};

/**
 * 헤더에서 클라이언트 IP를 추출합니다.
 * @param {Object} headers - 요청 헤더
 * @returns {string} 추출된 IP 주소
 */
const extractIpFromHeaders = (headers) => {
  const ipSources = [
    { key: 'cf-connecting-ip' },
    { key: 'fastly-client-ip' },
    { key: 'x-forwarded-for', processor: value => value.split(',')[0].trim() },
    {
      key: 'forwarded',
      processor: value => {
        const forwardedComponents = value.split(',')[0].split(';');
        const forDirective = forwardedComponents.find(d => d.trim().startsWith('for='));
        return forDirective ? forDirective.substring(forDirective.indexOf('=') + 1).trim() : null;
      }
    }
  ];

  for (const source of ipSources) {
    const value = headers[source.key];
    if (value) {
      return source.processor ? source.processor(value) : value;
    }
  }

  return headers['x-real-ip'] || headers['remote-addr'] || '';
};

/**
 * IP 주소를 정규화합니다.
 * @param {string} ip - 정규화할 IP 주소
 * @returns {string} 정규화된 IP 주소
 */
const normalizeIp = (ip) => {
  if (isIPv4(ip)) {
    return ip;
  }

  if (isIPv6(ip)) {
    // IPv4-mapped IPv6 주소 처리
    if (ip.toLowerCase().startsWith('::ffff:')) {
      const ipv4Part = ip.split(':').pop();
      if (isIPv4(ipv4Part)) {
        return ipv4Part;
      }
    }

    // IPv6 주소 정규화
    return normalizeIPv6(ip);
  }

  throw new Error('Invalid IP address');
};

/**
 * IPv6 주소를 정규화합니다.
 * @param {string} ip - 정규화할 IPv6 주소
 * @returns {string} 정규화된 IPv6 주소
 */
const normalizeIPv6 = (ip) => {
  // 맨 앞의 :: 처리
  ip = ip.replace(/^::/, '0::');

  // 맨 뒤의 :: 처리
  ip = ip.replace(/::$/, '::0');

  // :: 처리
  if (ip.includes('::')) {
    const parts = ip.split('::');
    const missing = 8 - (parts[0].split(':').length + parts[1].split(':').length);
    const expansion = Array(missing).fill('0').join(':');
    ip = parts[0] + ':' + expansion + ':' + parts[1];
  }

  // 각 부분을 4자리 16진수로 정규화
  const normalized = ip.split(':').map(part => part.padStart(4, '0')).join(':');

  return normalized.toLowerCase();
};

/**
 * 주어진 헤더나 소켓 핸드셰이크에서 클라이언트 IP를 파싱합니다.
 * @param {Object} requestData - HTTP 요청 객체 또는 Socket.IO 핸드셰이크 객체
 * @returns {string} 파싱된 클라이언트 IP
 */
const parseClientIp = (requestData) => {
  let headers;
  let fallbackIp;

  if (requestData.handshake) {  // Socket.IO
    headers = requestData.handshake.headers;
    fallbackIp = requestData.handshake.address;
  } else {  // HTTP request
    headers = requestData.headers;
    fallbackIp = requestData.socket.remoteAddress;
  }

  const ip = extractIpFromHeaders(headers) || fallbackIp;
  return ip;
};

/**
 * 주어진 헤더나 소켓 핸드셰이크에서 클라이언트 IP를 파싱합니다.
 * @param {Object} requestData - HTTP 요청 객체 또는 Socket.IO 핸드셰이크 객체
 * @returns {string} 파싱된 클라이언트 IP
 */
const parseClientIpAndNormalized = (requestData) => {
  const ip = parseClientIp(requestData);
  return normalizeIp(ip);
};

/**
 * 문자열로부터 IP 주소와 포트를 파싱합니다.
 * @param {string} input - IP 또는 IP:포트 형식의 문자열
 * @returns {{ip: string, port: number|string}} IP와 포트 객체
 * @throws {Error} 잘못된 입력 형식일 경우
 */
function parseIpAndPort(input) {
  const [ip, port] = input.replace(/http:\/\/|https:\/\//, '').split(':');
  if (!ip || !(isIPv4(ip) || isIPv6(ip) || ip === '*')) {
    throw new Error(`Invalid IP address: ${ip}`);
  }

  if (port !== undefined) {
    const portNum = parseInt(port, 10);
    if (isNaN(portNum) || portNum < 1 || portNum > 65535) {
      throw new Error(`Invalid port number: ${port}`);
    }
    return { ip, port: portNum };
  }

  return { ip, port: '*' };
}

const getIPAddress = () => {
  const interfaces = require('os').networkInterfaces();

  for (const devName in interfaces) {
    const iface = interfaces[devName];

    for (let i = 0; i < iface.length; i++) {
      const alias = iface[i];
      if (alias.family === 'IPv4' && alias.address !== '127.0.0.1' && !alias.internal)
        return alias.address;
    }
  }

  return '0.0.0.0';
};

module.exports = {
  isIPv4,
  isIPv6,
  normalizeIp,
  normalizeIPv6,
  extractIpFromHeaders,
  parseClientIp,
  parseClientIpAndNormalized,
  parseIpAndPort,
  getIPAddress,
};