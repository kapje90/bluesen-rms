const config = require('../../../../config');
const express = require('express');
const router = express.Router();

const UsersDTO = require('./dto');

const { validateSchema } = require('../../../middleware/validate');
const { requireAccessToken } = require('../../../middleware/jwt');
const UsersControllers = require('../../../controllers/users');
const Joi = require('joi');

const userMngtMiddleware = requireAccessToken({
  permissions: ['USER_MANAGEMENT'],
  checkRole: 'ADMIN'
});
const csrfUserMngtMiddleware = requireAccessToken({
  csrf: true,
  permissions: ['USER_MANAGEMENT'],
  checkRole: 'ADMIN'
});

router.route('')
  .get(
    userMngtMiddleware,
    validateSchema(UsersDTO.UsersRequestDTO),
    UsersControllers.getUsers,
  )
  .post(
    csrfUserMngtMiddleware,
    validateSchema(UsersDTO.UserCreateRequestDTO),
    UsersControllers.createUser
  ) // 사용자 추가
  .delete(
    csrfUserMngtMiddleware,
    validateSchema(UsersDTO.UsersDeleteRequestDTO),
    UsersControllers.deleteUsers
  ); // 여러 사용자 회원탈퇴

router.post(
  '/bulk',
  csrfUserMngtMiddleware,
  validateSchema(UsersDTO.UserCreateByFileRequestDTO),
  UsersControllers.createUsersByFile
); // 사용자 일괄 등록

router.route('/:userIdx')
  .get(
    userMngtMiddleware,
    validateSchema(UsersDTO.UserRequestDTO),
    UsersControllers.getUser
  ) // 사용자 정보 조회
  .put(
    csrfUserMngtMiddleware,
    validateSchema(UsersDTO.UserUpdateRequestDTO),
    UsersControllers.updateUser
  ) // 사용자 정보 수정
  .delete(
    csrfUserMngtMiddleware,
    validateSchema(UsersDTO.UserDeleteRequestDTO),
    UsersControllers.deleteUser
  ); // 사용자 삭제

module.exports = router;