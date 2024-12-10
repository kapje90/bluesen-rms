const mysql = require('mysql2/promise');

const host = process.env.DB_HOST || 'localhost';
const user = process.env.DB_USER || 'root';
const password = process.env.DB_PASSWORD;
const database = 'bluesen_rms';
const connectionLimit = process.env.DB_CONNECTION_LIMIT || 100;

if (!password) {
  throw new Error('Database password is not set. Please set DB_PASSWORD in your environment variables.');
}

const promisePool = mysql.createPool({
  host: host,
  user: user,
  password: password,
  database: database,
  connectionLimit: connectionLimit,
  typeCast: function (field, next) {
    if (field.type === 'BIT' && field.length === 1) {
      return field.buffer()[0] === 1;
    }
    return next();
  }
});

/**
 * 
 * @param {((conn:mysql.PoolConnection) => Promise<any>) | ((conn:mysql.PoolConnection) => any)} callback 
 * @returns 
 */
const withTransaction = async (callback) => {
  const connection = await promisePool.getConnection();

  await connection.beginTransaction();
  try {
    const result = await callback(connection);
    await connection.commit();
    return result;
  } catch (error) {
    await connection.rollback();
    throw error;
  } finally {
    connection.release();
  }
}



module.exports = {
  promisePool,
  withTransaction,
};