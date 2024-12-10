const AuthService = require('../../../core/service/auth');

/**
 * @param {import("socket.io").Socket} socket
 * @param {(err?: import("socket.io").ExtendedError | undefined) => void} next
 */
module.exports = async (socket, next) => {
  const authService = new AuthService()
  try {
    const decodedToken = await authService.verifyAccessToken(socket.cookies.access_token)
    socket.user = {
      id: decodedToken.sub,
      role: decodedToken.role,
      founder: decodedToken.founder
    };
    next();
  }
  catch (error) {
    next(new Error("VALID_TOKEN_REQUIRED"));
  }
};