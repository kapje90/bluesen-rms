const { BASE_URL } = require('../../define');
const registry = require('../registry');

class SUB extends registry.ResourceType {
  getBody() {
    const {
      rn = '',
      nu = '',
      net = ["1", "2", "3", "4"],
      exc = 0,
      et = "21000101T000000"
    } = this.param || {};

    // nu 처리 로직은 동일하게 유지
    let nuArray;
    if (Array.isArray(nu)) {
      nuArray = nu.filter(item => typeof item === 'string' && item.trim() !== '');
    } else if (typeof nu === 'string' && nu.trim() !== '') {
      nuArray = [nu];
    } else {
      nuArray = [];
    }

    let netArray;
    if (Array.isArray(net)) {
      netArray = net
        .filter(item => {
          if (typeof item === 'string') {
            return item.trim() !== '';
          }
          if (typeof item === 'number') {
            return Number.isInteger(item);
          }
          return false;
        })
        .map(item => String(item));
    } else if (typeof net === 'string' && net.trim() !== '') {
      netArray = [net];
    } else if (typeof net === 'number' && Number.isInteger(net)) {
      netArray = [String(net)];
    } else {
      netArray = ["1", "2", "3", "4"];
    }

    return {
      'm2m:sub': {
        rn, exc, et,
        enc: { net: netArray },
        nu: nuArray,
        nct: 1,
        pn: 1,
      }
    };
  }

  getUrl(ae, container) {
    return `${BASE_URL}/${ae}${container ? "/" + container : ''}`;
  }
}
SUB.registerType(23);

module.exports = SUB;