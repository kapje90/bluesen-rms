const BaseRepository = require('../model/base/repository');
const { RmsUserCredential } = require('../model/schema/userCredential');
const Joi = require('joi');

/**
 * @extends {BaseRepository<import("../model/schema/userCredential").RmsUserCredential>}
 */
class RmsUserCredentialRepository extends BaseRepository {
  constructor(conn) {
    super(conn, RmsUserCredential);
    this.idSchema = Joi.string().pattern(/^[A-Za-z0-9@$!%*?&.]+$/).min(6).max(255);
    this.passwordSchema = Joi.string().min(8);
    this.credentialSchema = Joi.object({
      u_idx: this.positiveIntegerSchema.required(),
      id: this.idSchema.required(),
      pw: Joi.string().required(),
      created_dt: Joi.date().optional(),
      updated_dt: Joi.date().optional(),
    });
  }

  /**
   * 
   * @param {number} uIdx 
   * @returns 
   */
  async findByUIdx(uIdx) {
    this.validatePositiveInteger(uIdx, 'uIdx');
    const [rows] = await this._getConn().execute('SELECT * FROM rms_user_credential WHERE u_idx = ?', [uIdx]);
    return rows[0] ? new RmsUserCredential(rows[0]) : null;
  }

  /**
   * 
   * @param {string} id 
   * @returns 
   */
  async findById(id) {
    const { error, value } = this.idSchema.validate(id);
    if (error) {
      throw new TypeError('Invalid id format.');
    }
    const [rows] = await this._getConn().execute('SELECT * FROM rms_user_credential WHERE id = ?', [value]);
    const test = rows[0] ? new RmsUserCredential(rows[0]) : null;
    return test;
  }

  async findByEmail(email) {
    this.validateRequiredString(email, 'email');
    const query = `SELECT c.*
      FROM rms_user_credential c
      JOIN rms_user u ON u.idx = c.u_idx
      WHERE u.email = ?;`;

    const [rows] = await this._getConn().execute(query, [email]);
    return rows[0] ? new RmsUserCredential(rows[0]) : null;
  }

  /**
   * 
   * @param {RmsUserCredential} credential 
   * @returns 
   */
  async create(credential) {
    const { error, value } = this.credentialSchema.validate(credential);
    if (error) {
      throw new TypeError('Invalid RmsUserCredential instance: ' + error.message);
    }
    const { u_idx, id, pw } = value;
    const query = 'INSERT INTO rms_user_credential (u_idx, id, pw) VALUES (?, ?, ?)';
    const [result] = await this._getConn().execute(query, [u_idx, id, pw]);
    return result.affectedRows > 0;
  }

  /**
   * 
   * @param {RmsUserCredential} credential 
   * @returns 
   */
  async update(credential) {
    const { error, value } = this.credentialSchema.validate(credential);
    if (error) {
      throw new TypeError('Invalid RmsUserCredential instance: ' + error.message);
    }
    const { u_idx, id, pw } = value;
    const query = 'UPDATE rms_user_credential SET id = ?, pw = ? WHERE u_idx = ?';
    const [result] = await this._getConn().execute(query, [id, pw, u_idx]);
    return result.affectedRows > 0;
  }

  /**
   * 
   * @param {number} uIdx 
   * @param {string} newPassword 
   * @returns 
   */
  async updatePassword(uIdx, newPassword) {
    this.validatePositiveInteger(uIdx, 'uIdx');
    const { error: passwordError } = this.passwordSchema.validate(newPassword);
    if (passwordError) {
      throw new TypeError('Invalid password format.');
    }
    const credential = await this.findByUIdx(uIdx);
    if (!credential) {
      throw new Error('User credential not found.');
    }
    await credential.changePassword(newPassword);
    return this.update(credential);
  }

  /**
   * 
   * @param {number|Array<number>} uIdx 
   * @returns 
   */
  delete(uIdx) {
    if (Array.isArray(uIdx)) {
      this.validatePositiveIntegerArray(uIdx, 'uIdx');

      const query = `DELETE FROM rms_user_credential
      WHERE u_idx IN (${uIdx.map(_ => '?').join(', ')})`;

      return this.executeUpdate(query, uIdx);
    }
    else {
      this.validatePositiveInteger(uIdx, 'uIdx');
      const query = 'DELETE FROM rms_user_credential WHERE u_idx = ?';
      return this.executeUpdate(query, [uIdx]);
    }
  }
}

module.exports = RmsUserCredentialRepository;