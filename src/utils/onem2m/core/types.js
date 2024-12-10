/**
 * @typedef {Object} ResourceAttributes
 * @property {string} pi - Parent ID
 * @property {string} ri - Resource ID
 * @property {number} ty - Resource Type
 * @property {string} ct - Creation Time
 * @property {number} st - State Tag
 * @property {string} rn - Resource Name
 * @property {string} lt - Last Modified Time
 * @property {string} et - Expiration Time
 */

/**
 * @typedef {Object} OptionalAttributes
 * @property {Array<string>} [acpi] - Access Control Policy IDs
 * @property {Array<string>} [lbl] - Labels
 * @property {Array<string>} [at] - Announcement To
 * @property {Array<string>} [aa] - Announced Attribute
 */

/**
 * @typedef {Object} AESpecificAttributes
 * @property {string} [apn] - Application Name
 * @property {string} api - Application ID
 * @property {string} aei - AE ID
 * @property {Array<string>} [poa] - Point of Access
 * @property {boolean} rr - Request Reachability
 */

/**
 * @typedef {Object} ContainerSpecificAttributes
 * @property {number} [mni] - Max Number of Instances (Optional)
 * @property {number} [mbs] - Max Byte Size (Optional)
 * @property {number} [mia] - Max Instance Age (Optional)
 * @property {number} cni - Current Number of Instances
 * @property {number} cbs - Current Byte Size
 * @property {string} [li] - Latest Instance (Optional)
 * @property {string} [or] - Oldest Resource (Optional)
 * @property {boolean} [disr] - Disable Retrieval (Optional)
 */

/**
 * @typedef {Object} ContentInstanceSpecificAttributes
 * @property {number} cs - Content Size
 * @property {string} [cnf] - Content Info (Optional)
 * @property {string} [or] - Oldest Resource (Optional)
 * @property {any} con - Content
 */

/**
 * @typedef {Object} GroupSpecificAttributes
 * @property {number} mt - Member Type
 * @property {number} cnm - Current Number of Members
 * @property {number} mnm - Max Number of Members
 * @property {Array<string>} mid - Member IDs
 * @property {Array<string>} [macp] - Member Access Control Policy (Optional)
 * @property {number} mtv - Member Type Validation
 * @property {number} csy - Consistency Strategy
 * @property {string} [gn] - Group Name (Optional)
 */

/**
 * @typedef {Object} SubscriptionSpecificAttributes
 * @property {Object} enc - Event Notification Criteria
 * @property {Array<string>} [exc] - Event Notification Criteria Expression (Optional)
 * @property {Array<string>} nu - Notification URI
 * @property {string} [gpi] - Group Request Identifier (Optional)
 * @property {number} [nfu] - Notification Format and URL (Optional)
 * @property {number} [bn] - Batch Notify (Optional)
 * @property {boolean} [rl] - Rate Limit (Optional)
 * @property {number} [psn] - Pre-Subscription Notify (Optional)
 * @property {string} [pn] - Post-Notification URI (Optional)
 * @property {number} [nsp] - Notification Service Path (Optional)
 * @property {boolean} [ln] - Latest Notify (Optional)
 * @property {number} [nct] - Notification Content Type (Optional)
 * @property {number} [nec] - Number of Event Content (Optional)
 * @property {boolean} [su] - Subscribe URI (Optional)
 */

/**
 * @typedef {ResourceAttributes & OptionalAttributes} Onem2mResourceType
 */

/**
 * @typedef {Omit<ResourceAttributes, 'ct'> & OptionalAttributes & AESpecificAttributes} Onem2mAEBodyType
 */

/**
 * @typedef {ResourceAttributes & OptionalAttributes & ContainerSpecificAttributes} Onem2mContainerBodyType
 */

/**
 * @typedef {ResourceAttributes & OptionalAttributes & ContentInstanceSpecificAttributes} Onem2mContentInstanceBodyType
 */

/**
 * @typedef {ResourceAttributes & OptionalAttributes & GroupSpecificAttributes} Onem2mGroupBodyType
 */

/**
 * @typedef {ResourceAttributes & OptionalAttributes & SubscriptionSpecificAttributes} Onem2mSubscriptionBodyType
 */


/**
 * @typedef {{ 'm2m:bug': string}} Onem2mDebugType
 * @typedef {{ 'm2m:ae': Onem2mAEBodyType }} Onem2mAEType
 * @typedef {{ 'm2m:ae': Array<Onem2mAEBodyType> }} Onem2mAEListType
 * @typedef {{ 'm2m:cnt': Onem2mContainerBodyType }} Onem2mContainerType
 * @typedef {{ 'm2m:cnt': Array<Onem2mContainerBodyType> }} Onem2mContainerListType
 * @typedef {{ 'm2m:cin': Onem2mContentInstanceBodyType }} Onem2mContentInstanceType
 * @typedef {{ 'm2m:cin': Array<Onem2mContentInstanceBodyType> }} Onem2mContentInstanceListType
 * @typedef {{ 'm2m:grp': Onem2mGroupBodyType }} Onem2mGroupType
 * @typedef {{ 'm2m:grp': Array<Onem2mGroupBodyType> }} Onem2mGroupListType
 * @typedef {{ 'm2m:sub': Onem2mSubscriptionBodyType }} Onem2mSubscriptionType
 * @typedef {{ 'm2m:sub': Array<Onem2mSubscriptionBodyType> }} Onem2mSubscriptionListType
 * @typedef { Onem2mAEType & Onem2mContainerType & Onem2mContentInstanceType & Onem2mGroupType & Onem2mSubscriptionType } Onem2mResourceResponseType
 * @typedef { Onem2mAEListType & Onem2mContainerListType & Onem2mContentInstanceListType & Onem2mGroupListType & Onem2mSubscriptionListType } Onem2mResourceListResponseType
 * @typedef {{ 'm2m:rsp': Onem2mAEListType}} Onem2mRspResponseType
 * @typedef {{ 'm2m:uril': Array<string> }} Onem2mUrilResponseType
 * @typedef {{ 'm2m:agr': { fr: string, rsc: string, rqi: string, rvi: string, pc: Onem2mAEType | Onem2mDebugType }}} Onem2mGrpFoptResponseType
 */

module.exports = {
  /**
   * @type {Onem2mDebugType}
   */
  Onem2mDebugType: null,
  /**
   * @type {Onem2mAEType}
   */
  Onem2mAEType: null,
  /**
   * @type {Onem2mAEListType}
   */
  Onem2mAEListType: null,
  /**
   * @type {Onem2mContainerType}
   */
  Onem2mContainerType: null,
  /**
   * @type {Onem2mContainerListType}
   */
  Onem2mContainerListType: null,
  /**
   * @type {Onem2mContentInstanceType}
   */
  Onem2mContentInstanceType: null,
  /**
   * @type {Onem2mContentInstanceListType}
   */
  Onem2mContentInstanceListType: null,
  /**
   * @type {Onem2mGroupType}
   */
  Onem2mGroupType: null,
  /**
   * @type {Onem2mGroupListType}
   */
  Onem2mGroupListType: null,
  /**
   * @type {Onem2mSubscriptionType}
   */
  Onem2mSubscriptionType: null,
  /**
   * @type {Onem2mSubscriptionListType}
   */
  Onem2mSubscriptionListType: null,
  /**
   * @type {Onem2mResourceResponseType}
   */
  Onem2mResourceResponseType: null,
  /**
   * @type {Onem2mResourceListResponseType}
   */
  Onem2mResourceListResponseType: null,
  /**
   * @type {Onem2mRspResponseType}
   */
  Onem2mRspResponseType: null,
  /**
   * @type {Onem2mUrilResponseType}
   */
  Onem2mUrilResponseType: null,
  /**
   * @type {Onem2mGrpFoptResponseType}
   */
  Onem2mGrpFoptResponseType: null,
}