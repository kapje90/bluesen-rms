const { BASE_URL } = require('../../define');
const registry = require('../registry');

class AE extends registry.ResourceType {
  getBody() {
    const { 
      rn = '', 
      api = '', 
      lbl = undefined,
      rr = false,
      poa = undefined
    } = this.param || {};
    return {
      'm2m:ae': {
        rn,
        api,
        lbl,
        rr,
        poa,
      }
    };
  }
}
AE.registerType(2);

module.exports = AE;