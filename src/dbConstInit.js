const logger = require('../logger');

const DbVersionRepository = require('./core/repository/dbVersion');
const PermissionsRepository = require('./core/repository/permissions');
const AlarmItemsRepository = require('./core/repository/alarmItems');
const AlarmItemTypeRepository = require('./core/repository/alarmItemType');
const AlarmLevelRepository = require('./core/repository/alarmLevel');
const AlarmSoundRepository = require('./core/repository/alarmSound');
const AlarmColorRepository = require('./core/repository/alarmColor');
const AlarmTypeRepository = require('./core/repository/alarmType');
const AlarmDataTypeRepository = require('./core/repository/alarmDataType');
const DeviceTypeRepository = require('./core/repository/deviceType');
const RolesRepository = require('./core/repository/roles');
const GroupRepository = require('./core/repository/group');
const UserDefaultSetting = require('./core/repository/userDefaultSetting');
const RoleHierarchyRepository = require('./core/repository/roleHierarchy');
const RolePermissionsRepository = require('./core/repository/rolePermissions');
const RmsPermissionsGroupRepository = require('./core/repository/permissionsGroup');

module.exports = async () => {
  await Promise.all([
    DbVersionRepository.init(),
    PermissionsRepository.init(),
    AlarmItemsRepository.init(),
    AlarmItemTypeRepository.init(),
    AlarmLevelRepository.init(),
    AlarmSoundRepository.init(),
    AlarmColorRepository.init(),
    AlarmTypeRepository.init(),
    AlarmDataTypeRepository.init(),
    DeviceTypeRepository.init(),
    RolesRepository.init(),
    GroupRepository.init(),
    UserDefaultSetting.init(),
    RoleHierarchyRepository.init(),
    RolePermissionsRepository.init(),
    RmsPermissionsGroupRepository.init(),
  ]);
  logger.info('server db constant value loaded successfully');
};