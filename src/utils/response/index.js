const format = require('./format');
const errors = require('./errors');

module.exports = {
  formatSuccess: format.formatSuccess,
  formatError: format.formatError,
  errors: errors,
};