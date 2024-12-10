
const define = require('../define');
const registry = require('./registry');
const request = require('../request');
const _ = require('./ty'); // 지우면 작동안됨

const resourceTypeFactory = (ty, param) => {
  const ResourceClass = registry.registry.get(ty);
  return new ResourceClass(param);
};

/**
 * @typedef {Object} CreateParameter
 * @property {string|undefined} [acor]
 * @property {string|undefined} [api]
 * @property {string|undefined} [cb]
 * @property {string|undefined} [con]
 * @property {string|undefined} [csi]
 * @property {Array<string>|undefined} [mid]
 * @property {string|undefined} [nu]
 * @property {string|undefined} [poa]
 * @property {string|undefined} [rn]
 */

/**
 * 
 * @param {define.ResourceType} ty 
 * @param {string} ae 
 * @param {string} container 
 * @param {CreateParameter} [param] 
 * @param {string|null} requestId
 * @param {string|null} origin
 */
const create = (ty, ae, container, param={}, requestId=null, origin=null) => {
  if (!define.ALLOW_RESOURCE_TYPE.has(ty)) {
    throw new Error(`Unsupported resource type: ${ty}`);
  }

  const resource = resourceTypeFactory(ty, { ...param, ae, container });
  const url = resource.getUrl(ae, container);
  const json = resource.getBody();

  return request(url, 'POST', requestId, origin, ty, json);
};

module.exports = create;