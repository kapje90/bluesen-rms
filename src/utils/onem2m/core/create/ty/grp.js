const config = require('../../../../../../config/onem2m')

const { BASE_URL } = require('../../define');
const registry = require('../registry');

class GRP extends registry.ResourceType {
  getBody() {
    const { rn = '', ae = '', mid = [], mt = 4, mnm } = this.param || {};
    // const formattedMid = mid.map(cnt => `/${config.csebase}/${ae}/${cnt}`);
    return {
      'm2m:grp': {
        rn,
        mid,
        mnm: mnm || mid.length,
        mt,
      }
    };
  }

  getUrl(ae) {
    return `${BASE_URL}/${ae}`;
  }
}
GRP.registerType(9);

module.exports = GRP;