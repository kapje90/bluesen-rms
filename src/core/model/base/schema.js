class AbstractBaseModel {
  constructor(data) {
    if (new.target === AbstractBaseModel) {
      throw new TypeError('Cannot construct AbstractBaseModel instances directly');
    }
    this.setData(data);
  }

  setData(data) {
    const validatedData = this.constructor.validate(data);
    Object.assign(this, validatedData);
  }

  static validate(data) {
    throw new Error('validate method must be implemented');
  }

  toJSON() {
    throw new Error('toJSON method must be implemented');
  }
}

module.exports = AbstractBaseModel;