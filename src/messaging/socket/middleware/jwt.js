const AuthService = require('../../../core/service/auth');
const jwt = require('../../../utils/jwt');

const PERMISSION_RESTRICTED_FIELDS = {
  1: [
    'i5_tu_cleaning_open_ctrl', 'i5_tu_cleaning_close_ctrl',
    'i5_cl_cleaning_open_ctrl', 'i5_cl_cleaning_close_ctrl'
  ],
  2: [
    'evalve_auto_ctrl', 'evalve_manual_ctrl', 'evalve_step_manual_ctrl',
    'evalve_open_ctrl', 'evalve_stop_ctrl', 'evalve_close_ctrl',
    'evalve_step_apply_ctrl'
  ],
  3: [
    'ctrlbox_heater_temp_set',
    'ctrlbox_fan_temp_set',
  ],
  4: [
    'cl_select_enable_ctrl',
    'tu_select_enable_ctrl',
    'ph_select_enable_ctrl',
    'ec_select_enable_ctrl',
    // 'manual_openrate_set', // 이건 보여줘야할듯
    'cl_th_set',
    'cl_avr_set',
    'cl_delaytime_set',
    'tu_th_set',
    'tu_surcharge_set',
    'tu_delaytime_set',
    'ph_loth_set',
    'ph_hith_set',
    'ph_discount_set',
    'ph_surcharge_set',
    'ph_delaytime_set',
    'ec_loth_set',
    'ec_hith_set',
    'ec_discount_set',
    'ec_surcharge_set',
    'ec_delaytime_set',
    // 'time_driving_hh_set', // 시간운전 정보는 보여줘야함
    // 'time_driving_mm_set',
    // 'time_driving_duration_set',
    'local_driving_ctrl',
    'remote_driving_ctrl',
    'time_drving_enable_ctrl',
  ],
  5: [
    'pipe_depth_set',
    'step1_pipe_len_set',
    'step2_pipe_len_set',
    'step3_pipe_len_set',
    'step4_pipe_len_set',
    'step5_pipe_len_set',
    'step1_openrate_set',
    'step2_openrate_set',
    'step3_openrate_set',
    'step4_openrate_set',
    'step5_openrate_set',
  ],
  6: [
    'em_closing_enable_ctrl',
    'em_closing_time_set',
    'ctrlbox_lotemp_set',
    'ctrlbox_lotemp_duration_set',
    'ctrlbox_lotemp_openrate_set',
  ]
};

const deepClone = (obj) => JSON.parse(JSON.stringify(obj));

const filterDataByPermissions = (data, userPermissions) => {
  if (!data) return data;

  const filteredData = deepClone(data);

  for (let permission = 1; permission <= 8; permission++) {
    if (!userPermissions.includes(permission)) {
      if (permission === 8 && data.type === 'newAlarm') {
        return null;
      }

      const restrictedFields = PERMISSION_RESTRICTED_FIELDS[permission] || [];
      restrictedFields.forEach(field => {
        delete filteredData[field];
      });
    }
  }

  return filteredData;
};

/**
 * @param {import("socket.io").Socket} socket
 * @param {(err?: import("socket.io").ExtendedError | undefined) => void} next
 */
module.exports = async (socket, next) => {
  const authService = new AuthService();

  try {
    const decodedToken = await authService.verifyAccessToken(socket.cookies.access_token);
    const permissionToken = await jwt.verifyToken("permission", socket.cookies.permission_token);
    const userPermissions = jwt.utils.decompressArray(permissionToken.permissions);

    socket.user = {
      id: decodedToken.sub,
      role: permissionToken.role,
      founder: decodedToken.founder,
      permissions: userPermissions
    };

    const originalEmit = socket.emit.bind(socket);
    socket.emit = function (event, data) {
      if (data && typeof data === 'object') {
        const filteredData = filterDataByPermissions(data.data, userPermissions);

        if (filteredData === null) return;

        return originalEmit(event, { ...data, data: filteredData });
      }
      return originalEmit(event, data);
    };

    next();
  } catch (error) {
    next(new Error("VALID_TOKEN_REQUIRED"));
  }
};

module.exports.filterDataByPermissions = filterDataByPermissions;