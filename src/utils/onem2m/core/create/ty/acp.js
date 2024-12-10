const { BASE_URL } = require('../../define');
const registry = require('../registry');

class ACP extends registry.ResourceType {
  getBody() {
    const { rn = '', acor = [] } = this.param || {};
    
    return {
      'm2m:acp': {
        rn,
        pv: { acr: [{ acor, acop: 63 }] },
        pvs: { acr: [{ acor, acop: 63 }] },
      }
    };
  }
}
ACP.registerType(1);

module.exports = ACP;