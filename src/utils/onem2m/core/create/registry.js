const { BASE_URL } = require('../define');

class ResourceTypeRegistry {
  constructor() {
    this.types = new Map();
  }

  /**
   * 
   * @param {number} type 
   * @param {ResourceType} ResourceClass 
   */
  register(type, ResourceClass) {
    this.types.set(type, ResourceClass);
  }

  /**
   * 
   * @param {number} type 
   * @returns {ResourceType}
   */
  get(type) {
    const ResourceClass = this.types.get(type);
    if (!ResourceClass) {
      throw new Error(`Unsupported resource type: ${type}`);
    }
    return ResourceClass;
  }
}
const registry = new ResourceTypeRegistry();

class ResourceType {
  constructor(param) {
    this.param = param;
  }

  static registerType(type) {
    registry.register(type, this);
  }

  getBody() {
    throw new Error('getBody must be implemented');
  }

  getUrl(ae, container) {
    return BASE_URL;
  }
}

module.exports = {
  registry,
  ResourceType,
};