const EMAIL_TEXT = `안녕하세요.
블루센 계정 생성 안내 메일입니다.

아래 링크를 통해 계정 정보를 설정해 주세요.
{{URL}}

※ 보안을 위해 설정 링크는 24시간 동안만 유효합니다.
※ 본 메일은 발신전용이므로 회신되지 않습니다.

블루센 드림.`;

const EMAIL_HTML = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
</head>
<body style="font-family: 'Apple SD Gothic Neo', 'Malgun Gothic', '맑은 고딕', sans-serif; line-height: 1.6; color: #333333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background-color: #ffffff; border: 1px solid #dddddd; border-radius: 4px; padding: 20px; margin-bottom: 20px;">
    <div style="text-align: center; margin-bottom: 30px;">
      <h1 style="color: #2c3e50; font-size: 24px; margin-bottom: 10px;">블루센 계정 생성 안내</h1>
    </div>

    <div style="margin-bottom: 30px;">
      <p style="margin-bottom: 15px;">안녕하세요.</p>
      <p style="margin-bottom: 15px;">블루센 계정 생성이 요청되어 안내드립니다.</p>
      <p style="margin-bottom: 15px;">아래 버튼을 클릭하여 계정 정보를 설정해 주세요.</p>
    </div>

    <div style="margin-bottom: 30px;">
      <div style="text-align: center;">
        <a href="{{URL}}" style="display: inline-block; background-color: #1a73e8; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 4px; font-weight: bold;">계정 설정하기</a>
      </div>
    </div>

    <div style="background-color: #fff3cd; padding: 15px; border-radius: 4px; margin-bottom: 20px;">
      <p style="margin: 0; color: #856404; font-size: 14px;">
        ※ 보안을 위해 설정 링크는 24시간 동안만 유효합니다.<br>
        ※ 본 메일은 발신전용이므로 회신되지 않습니다.
      </p>
    </div>

    <div style="text-align: center; color: #666666; font-size: 14px; margin-top: 30px; padding-top: 20px; border-top: 1px solid #eeeeee;">
      <p style="margin: 0;">블루센 드림</p>
    </div>
  </div>
</body>
</html>`;

/**
 * 
 * @param {{email:string, parent_idx:number, name:string}} to 
 * @param {*} req 
 * @param {*} token 
 * @returns 
 */
const createMailFormat = (to, req, token) => {
  const url = `${getBaseUrl(req)}/auth/certified/${token}`;
  let htmlContent = EMAIL_HTML.replace(/{{URL}}/, url);
  let textContent = EMAIL_TEXT.replace(/{{URL}}/, url);

  if (to.parent_idx) {
    const subject = `[블루센] 하위계정 "${to.name}" 설정 안내`;
    htmlContent = htmlContent.replace(
      '<p style="margin-bottom: 15px;">블루센 계정 생성이 요청되어 안내드립니다.</p>',
      `<p style="margin-bottom: 15px;">하위계정 "${to.name}" 생성이 요청되어 안내드립니다.</p>`
    );
    textContent = textContent.replace(
      '블루센 계정 생성 안내 메일입니다.',
      `블루센 하위계정 "${to.name}" 생성 안내 메일입니다.`
    );

    return {
      subject,
      text: textContent,
      html: htmlContent,
      to: to.email
    };
  } else {
    return {
      subject: '[블루센] 계정 설정 안내',
      text: textContent,
      html: htmlContent,
      to: to.email
    };
  }
};

const RESET_EMAIL_TEXT = `안녕하세요.
블루센 비밀번호 초기화 안내 메일입니다.

아래 링크를 통해 새 비밀번호를 설정해 주세요.
{{URL}}

※ 보안을 위해 설정 링크는 1시간 동안만 유효합니다.
※ 본 메일은 발신전용이므로 회신되지 않습니다.

블루센 드림.`;

const RESET_EMAIL_HTML = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
</head>
<body style="font-family: 'Apple SD Gothic Neo', 'Malgun Gothic', '맑은 고딕', sans-serif; line-height: 1.6; color: #333333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background-color: #ffffff; border: 1px solid #dddddd; border-radius: 4px; padding: 20px; margin-bottom: 20px;">
    <div style="text-align: center; margin-bottom: 30px;">
      <h1 style="color: #2c3e50; font-size: 24px; margin-bottom: 10px;">블루센 비밀번호 초기화 안내</h1>
    </div>

    <div style="margin-bottom: 30px;">
      <p style="margin-bottom: 15px;">안녕하세요.</p>
      <p style="margin-bottom: 15px;">블루센 계정의 비밀번호 초기화가 요청되어 안내드립니다.</p>
      <p style="margin-bottom: 15px;">아래 버튼을 클릭하여 새 비밀번호를 설정해 주세요.</p>
    </div>

    <div style="margin-bottom: 30px;">
      <div style="text-align: center;">
        <a href="{{URL}}" style="display: inline-block; background-color: #1a73e8; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 4px; font-weight: bold;">새 비밀번호 설정하기</a>
      </div>
    </div>

    <div style="background-color: #fff3cd; padding: 15px; border-radius: 4px; margin-bottom: 20px;">
      <p style="margin: 0; color: #856404; font-size: 14px;">
        ※ 보안을 위해 설정 링크는 24시간 동안만 유효합니다.<br>
        ※ 본 메일은 발신전용이므로 회신되지 않습니다.
      </p>
    </div>

    <div style="text-align: center; color: #666666; font-size: 14px; margin-top: 30px; padding-top: 20px; border-top: 1px solid #eeeeee;">
      <p style="margin: 0;">블루센 드림</p>
    </div>
  </div>
</body>
</html>`;

/**
 * 
 * @param {{email:string, parent_idx:number, name:string}} to 
 * @param {*} req 
 * @param {*} token 
 * @returns 
 */
const createResetMailFormat = (to, req, token) => {
  const url = `${getBaseUrl(req)}/auth/reset-password/${token}`;
  let htmlContent = RESET_EMAIL_HTML.replace(/{{URL}}/, url);
  let textContent = RESET_EMAIL_TEXT.replace(/{{URL}}/, url);

  if (to.parent_idx) {
    const subject = `[블루센] 하위계정 "${to.name}" 비밀번호 초기화 안내`;
    htmlContent = htmlContent.replace(
      '<p style="margin-bottom: 15px;">블루센 계정의 비밀번호 초기화가 요청되어 안내드립니다.</p>',
      `<p style="margin-bottom: 15px;">하위계정 "${to.name}"의 비밀번호 초기화가 요청되어 안내드립니다.</p>`
    );
    textContent = textContent.replace(
      '블루센 비밀번호 초기화 안내 메일입니다.',
      `블루센 하위계정 "${to.name}" 비밀번호 초기화 안내 메일입니다.`
    );

    return {
      subject,
      text: textContent,
      html: htmlContent,
      to: to.email,
    };
  } else {
    return {
      subject: '[블루센] 비밀번호 초기화 안내',
      text: textContent,
      html: htmlContent,
      to: to.email,
    };
  }
};

const cleanUserAgent = (data) => { // TODO: 세션을 생성할 때에도 사용...?
  const features = Object.entries(data)
    .filter(([key, value]) => key.startsWith('is') && value === true)
    .map(([key]) => key.replace('is', '').toLowerCase());

  return {
    platform: data.platform,
    os: data.os,
    browser: data.browser,
    version: data.version,
    features,
    source: data.source
  };
};

/**
 * 
 * @param {import('express').Request} req 
 */
const getBaseUrl = (req) => `${req.protocol}://${req.get('host')}`;

module.exports = {
  createMailFormat,
  createResetMailFormat,
  cleanUserAgent,
  getBaseUrl,
};