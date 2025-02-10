const { BASE_URL } = require('../../define');
const registry = require('../registry');

class CNT extends registry.ResourceType {
  getBody() {
    const { rn = '', lbl = undefined, et = undefined } = this.param || {};
    return {
      'm2m:cnt': {
        rn,
        lbl,
        et,
      }
    };
  }

  getUrl(ae) {
    return `${BASE_URL}/${ae}`;
  }
}
CNT.registerType(3);

module.exports = CNT;