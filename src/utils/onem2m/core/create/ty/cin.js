const { BASE_URL } = require('../../define');
const registry = require('../registry');

class CIN extends registry.ResourceType {
	getBody() {
	  const { con = '' } = this.param || {};
	  return {
		'm2m:cin': {
		  con,
		}
	  };
	}
  
	getUrl(ae, container) {
	  return `${BASE_URL}/${ae}/${container}`;
	}
  }
CIN.registerType(4);

module.exports = CIN;