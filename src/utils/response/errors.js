const format = require('./format');

class BaseCustomError extends Error {
  /**
   * 
   * @param {number} statusCode 
   * @param {string} code 
   * @param {string} message 
   */
  constructor(statusCode, code, message, refreshable = false) {
    super();
    this.statusCode = statusCode;
    this.code = code;
    this.name = "BaseCustomError";
    this.message = message;
    this.refreshable = refreshable;
  }

  convertErrorFormat() {
    return format.formatError(
      this.code,
      this.message
    );
  }
}

class BadRequestError extends BaseCustomError {
  constructor(code, message) {
    super(400, code, message);
    this.name = "BadRequestError";
  }
}

class UnauthorizedError extends BaseCustomError {
  constructor(code, message, refreshable = false) {
    super(401, code, message, refreshable);
    this.name = "UnauthorizedError";
  }
}

class PaymentRequiredError extends BaseCustomError {
  constructor(code, message) {
    super(402, code, message);
    this.name = "PaymentRequiredError";
  }
}
class ForbiddenError extends BaseCustomError {
  constructor(code, message) {
    super(403, code, message);
    this.name = "ForbiddenError";
  }
}
class NotFoundError extends BaseCustomError {
  constructor(code, message) {
    super(404, code, message);
    this.name = "NotFoundError";
  }
}
class MethodNotAllowedError extends BaseCustomError {
  constructor(code, message) {
    super(405, code, message);
    this.name = "MethodNotAllowedError";
  }
}
class NotAcceptableError extends BaseCustomError {
  constructor(code, message) {
    super(406, code, message);
    this.name = "NotAcceptableError";
  }
}
class ProxyAuthenticationRequiredError extends BaseCustomError {
  constructor(code, message) {
    super(407, code, message);
    this.name = "ProxyAuthenticationRequiredError";
  }
}
class RequestTimeoutError extends BaseCustomError {
  constructor(code, message) {
    super(408, code, message);
    this.name = "RequestTimeoutError";
  }
}
class ConflictError extends BaseCustomError {
  constructor(code, message) {
    super(409, code, message);
    this.name = "ConflictError";
  }
}
class GoneError extends BaseCustomError {
  constructor(code, message) {
    super(410, code, message);
    this.name = "GoneError";
  }
}
class LengthRequiredError extends BaseCustomError {
  constructor(code, message) {
    super(411, code, message);
    this.name = "LengthRequiredError";
  }
}
class PreconditionFailedError extends BaseCustomError {
  constructor(code, message) {
    super(412, code, message);
    this.name = "PreconditionFailedError";
  }
}
class PayloadTooLargeError extends BaseCustomError {
  constructor(code, message) {
    super(413, code, message);
    this.name = "PayloadTooLargeError";
  }
}
class URITooLongError extends BaseCustomError {
  constructor(code, message) {
    super(414, code, message);
    this.name = "URITooLongError";
  }
}
class UnsupportedMediaTypeError extends BaseCustomError {
  constructor(code, message) {
    super(415, code, message);
    this.name = "UnsupportedMediaTypeError";
  }
}
class RequestedRangeNotSatisfiableError extends BaseCustomError {
  constructor(code, message) {
    super(416, code, message);
    this.name = "RequestedRangeNotSatisfiableError";
  }
}
class ExpectationError extends BaseCustomError {
  constructor(code, message) {
    super(417, code, message);
    this.name = "ExpectationError";
  }
}
class ImATeapotError extends BaseCustomError {
  constructor(code, message) {
    super(418, code, message);
    this.name = "ImATeapotError";
  }
}
class MisdirectedRequestError extends BaseCustomError {
  constructor(code, message) {
    super(421, code, message);
    this.name = "MisdirectedRequestError";
  }
}
class UnprocessableEntityError extends BaseCustomError {
  constructor(code, message) {
    super(422, code, message);
    this.name = "UnprocessableEntityError";
  }
}
class LockedError extends BaseCustomError {
  constructor(code, message) {
    super(423, code, message);
    this.name = "LockedError";
  }
}
class FailedDependencyError extends BaseCustomError {
  constructor(code, message) {
    super(424, code, message);
    this.name = "FailedDependencyError";
  }
}
class UpgradeRequiredError extends BaseCustomError {
  constructor(code, message) {
    super(426, code, message);
    this.name = "UpgradeRequiredError";
  }
}
class PreconditionRequiredError extends BaseCustomError {
  constructor(code, message) {
    super(428, code, message);
    this.name = "PreconditionRequiredError";
  }
}
class TooManyRequestsError extends BaseCustomError {
  constructor(code, message) {
    super(429, code, message);
    this.name = "TooManyRequestsError";
  }
}
class RequestHeaderFieldsTooLargeError extends BaseCustomError {
  constructor(code, message) {
    super(431, code, message);
    this.name = "RequestHeaderFieldsTooLargeError";
  }
}
class UnavailableForLegalReasonsError extends BaseCustomError {
  constructor(code, message) {
    super(451, code, message);
    this.name = "UnavailableForLegalReasonsError";
  }
}
class InternalServerError extends BaseCustomError {
  constructor(code, message, refreshable=false) {
    super(500, code, message, refreshable);
    this.name = "InternalServerError";
  }
}
class NotImplementedError extends BaseCustomError {
  constructor(code, message) {
    super(501, code, message);
    this.name = "NotImplementedError";
  }
}



module.exports = {
  BaseCustomError,
  BadRequestError,
  UnauthorizedError,
  PaymentRequiredError,
  ForbiddenError,
  NotFoundError,
  MethodNotAllowedError,
  NotAcceptableError,
  ProxyAuthenticationRequiredError,
  RequestTimeoutError,
  ConflictError,
  GoneError,
  LengthRequiredError,
  PreconditionFailedError,
  PayloadTooLargeError,
  URITooLongError,
  UnsupportedMediaTypeError,
  RequestedRangeNotSatisfiableError,
  ExpectationError,
  ImATeapotError,
  MisdirectedRequestError,
  UnprocessableEntityError,
  LockedError,
  FailedDependencyError,
  UpgradeRequiredError,
  PreconditionRequiredError,
  TooManyRequestsError,
  RequestHeaderFieldsTooLargeError,
  UnavailableForLegalReasonsError,
  InternalServerError,
  NotImplementedError,
};