const nodemailer = require('nodemailer');

const host = process.env.EMAIL_HOST;
const port = process.env.EMAIL_PORT ? Number(process.env.EMAIL_PORT) : undefined;
const name = process.env.EMAIL_NAME || '블루센';
const user = process.env.EMAIL_USER;
const pass = process.env.EMAIL_PASSWORD;
const secure = process.env.EMAIL_SECURE ? process.env.EMAIL_SECURE === 'true' : undefined;

if (!host) throw new Error('Please set EMAIL_HOST in your environment variables.');
if (!user) throw new Error('Please set EMAIL_USER in your environment variables.');
if (!pass) throw new Error('Please set EMAIL_PASSWORD in your environment variables.');

const transporter = nodemailer.createTransport({
  host,
  port,
  secure,
  auth: { user, pass },
  tls: {
    minVersion: 'TLSv1.2'
  }
});

/**
 * 
 * @param {Object} config 
 * @param {string|Array<string>} config.to
 * @param {string} config.subject
 * @param {string} config.text
 * @param {string} [config.html]
 * @returns 
 */
async function sendEmail(config) {
  try {
    const newTo = Array.isArray(config.to) ? config.to.join(',') : config.to;
    const mailOptions = {
      from: `${name} <${user}>`,
      to: newTo,
      subject: config.subject,
      text: config.text,
      html: config.html
    };

    const info = await transporter.sendMail(mailOptions);
    return info;

  } catch (error) {
    require('../logger').error(error);
    return error;
  }
}

module.exports = {
  host,
  port,
  name,
  user,
  pass,
  secure,
  transporter,
  sendEmail,
};