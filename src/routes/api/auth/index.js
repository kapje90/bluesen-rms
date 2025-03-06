const express = require('express');
const router = express.Router();

const { requireAccessToken, requireSimpleToken } = require('../../../middleware/jwt');
const { validateSchema } = require('../../../middleware/validate');
const AuthDTO = require('./dto');
const AuthControllers = require('../../../controllers/auth');

const getAuthMiddleware = requireAccessToken();
const getFreshAuthMiddleware = requireAccessToken({
  fresh: true,
});
const csrfAuthMiddleware = requireAccessToken({
  csrf: true,
});
const freshCsrfAuthMiddleware = requireAccessToken({
  csrf: true,
  fresh: true,
});

// core
router.get(
  '',
  validateSchema(AuthDTO.core.SessionInfoRequestDTO),
  AuthControllers.sessionInfo
);
router.post(
  '/login',
  validateSchema(AuthDTO.core.LoginRequestDTO),
  AuthControllers.login
);
router.post(
  '/logout',
  validateSchema(AuthDTO.core.LogoutRequestDTO),
  AuthControllers.logout
);
router.post(
  '/token/refresh',
  validateSchema(AuthDTO.core.RefreshRequestDTO),
  AuthControllers.tokenRefresh
);
router.post(
  '/token/freshRefresh',
  validateSchema(AuthDTO.core.FreshRefreshRequestDTO),
  AuthControllers.freshTokenRefresh
);
router.post(
  '/token/ok',
  validateSchema(AuthDTO.core.RefreshOKRequestDTO),
  AuthControllers.tokenOk
);

// user
router.route('/user')
  .get(
    getFreshAuthMiddleware,
    validateSchema(AuthDTO.user.UserInfoRequestDTO),
    AuthControllers.getUserInfo
  ) // 사용자 정보
  .put(
    freshCsrfAuthMiddleware,
    validateSchema(AuthDTO.user.UserInfoUpdateRequestDTO),
    AuthControllers.updateUserInfo
  ) // 사용자 정보 수정
  .delete(
    freshCsrfAuthMiddleware,
    validateSchema(AuthDTO.user.UserWithDrawalRequestDTO),
    AuthControllers.withdrawalUserInfo
  ); // 사용자 삭제(회원탈퇴)

router.put(
  '/user/password',
  freshCsrfAuthMiddleware,
  validateSchema(AuthDTO.user.UserPasswordUpdateRequestDTO),
  AuthControllers.updatePassword
); // 비밀번호 수정

// password
router.post(
  '/password/:idx',
  requireSimpleToken({
    name: 'registration',
    code: AuthControllers.createPassword.registrationTokenValidator,
    csrf: true
  }),
  validateSchema(AuthDTO.user.PasswordCreateRequestDTO),
  AuthControllers.createPassword
);
router.post(
  '/password-reset/:idx',
  requireSimpleToken({
    name: 'passwordReset',
    code: AuthControllers.updatePasswordByForgot.passwordResetTokenValidator,
    csrf: true
  }),
  validateSchema(AuthDTO.user.PasswordResetRequestDTO),
  AuthControllers.updatePasswordByForgot
);

// FCM
router.route('/fcm')
  .get(
    getAuthMiddleware,
    validateSchema(AuthDTO.fcm.FCMTokenRequestDTO),
    AuthControllers.getFCM,
  )
  .post(
    csrfAuthMiddleware,
    validateSchema(AuthDTO.fcm.FCMTokenCreateRequestDTO),
    AuthControllers.postFCM,
  )
  .put(
    csrfAuthMiddleware,
    validateSchema(AuthDTO.fcm.FCMTokenUpdateRequestDTO),
    AuthControllers.putFCM,
  )
  .patch(
    csrfAuthMiddleware,
    validateSchema(AuthDTO.fcm.FCMRequestDTO),
    AuthControllers.patchFCM,
  );

// settings
router.route('/settings/alarm')
  .get(
    getAuthMiddleware,
    validateSchema(AuthDTO.setting.UserAlarmSettingRequestDTO),
    AuthControllers.getAlarmSetting,
  )
  .post(
    csrfAuthMiddleware,
    validateSchema(AuthDTO.setting.UserAlarmSettingCreateRequestDTO),
    AuthControllers.createAlarmSetting,
  );

router.post(
  '/account/send-verification',
  validateSchema(AuthDTO.account.SendVerificationRequestDTO),
  AuthControllers.sendVerification
);
router.post(
  '/account/find-id',
  validateSchema(AuthDTO.account.FindIdRequestDTO),
  AuthControllers.findId
);
router.post(
  '/account/reset-password',
  validateSchema(AuthDTO.account.ResetPasswordRequestDTO),
  AuthControllers.resetPassword
);


module.exports = router;