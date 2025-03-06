const VERIFICATION_EMAIL_TEXT = `{{NAME}}님 안녕하세요.
블루센 본인인증 안내 메일입니다.

아래 인증 코드를 입력하여 본인인증을 완료해 주세요.
인증 코드: {{CODE}}

※ 보안을 위해 인증 코드는 5분 동안만 유효합니다.
※ 본 메일은 발신전용이므로 회신되지 않습니다.

블루센 드림.`;

const VERIFICATION_EMAIL_HTML = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
</head>
<body style="font-family: 'Apple SD Gothic Neo', 'Malgun Gothic', '맑은 고딕', sans-serif; line-height: 1.6; color: #333333; max-width: 600px; margin: 0 auto; padding: 20px;">
  <div style="background-color: #ffffff; border: 1px solid #dddddd; border-radius: 4px; padding: 20px; margin-bottom: 20px;">
    <div style="text-align: center; margin-bottom: 30px;">
      <h1 style="color: #2c3e50; font-size: 24px; margin-bottom: 10px;">블루센 본인인증 안내</h1>
    </div>

    <div style="margin-bottom: 30px;">
      <p style="margin-bottom: 15px;">{{NAME}}님 안녕하세요.</p>
      <p style="margin-bottom: 15px;">블루센 계정의 본인인증이 요청되어 안내드립니다.</p>
      <p style="margin-bottom: 15px;">아래 인증 코드를 입력하여 본인인증을 완료해 주세요.</p>
    </div>

    <div style="margin-bottom: 30px; text-align: center;">
      <div style="background-color: #f8f9fa; padding: 20px; border-radius: 4px; display: inline-block; letter-spacing: 5px; font-size: 24px; font-weight: bold; color: #1a73e8; font-family: monospace;">
        {{CODE}}
      </div>
    </div>

    <div style="background-color: #fff3cd; padding: 15px; border-radius: 4px; margin-bottom: 20px;">
      <p style="margin: 0; color: #856404; font-size: 14px;">
        ※ 보안을 위해 인증 코드는 5분 동안만 유효합니다.<br>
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
 * 본인인증 이메일 포맷 생성
 * @param {{email:string, name:string}} to 수신자 정보
 * @param {string} code 생성된 인증 코드
 * @returns {Object} 이메일 포맷 객체
 */
const createVerificationMailFormat = (to, code) => {
  let htmlContent = VERIFICATION_EMAIL_HTML.replace(/{{CODE}}/g, code).replace(/{{NAME}}/g, to.name);
  let textContent = VERIFICATION_EMAIL_TEXT.replace(/{{CODE}}/g, code).replace(/{{NAME}}/g, to.name);

  return {
    subject: '[블루센] 본인인증 안내',
    text: textContent,
    html: htmlContent,
    to: to.email
  };
};

const RESET_EMAIL_TEXT = `{{NAME}}님 안녕하세요.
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
      <p style="margin-bottom: 15px;">{{NAME}}님 안녕하세요.</p>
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
        ※ 보안을 위해 설정 링크는 1시간 동안만 유효합니다.<br>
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
 * @param {{email:string, name:string}} to 
 * @param {*} req 
 * @param {*} token 
 * @returns 
 */
const createResetMailFormat = (to, req, token) => {
  const url = `${getBaseUrl(req)}/auth/reset-password/${token}`;
  let htmlContent = RESET_EMAIL_HTML.replace(/{{URL}}/, url).replace(/{{NAME}}/g, to.name);
  let textContent = RESET_EMAIL_TEXT.replace(/{{URL}}/, url).replace(/{{NAME}}/g, to.name);

  return {
    subject: '[블루센] 비밀번호 초기화 안내',
    text: textContent,
    html: htmlContent,
    to: to.email,
  };
};

/**
 * 
 * @param {import('express').Request} req 
 */
const getBaseUrl = (req) => `${req.protocol}://${req.get('host')}`;

module.exports = {
  createVerificationMailFormat,
  createResetMailFormat,
  getBaseUrl,
};