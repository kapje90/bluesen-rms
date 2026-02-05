import { io } from "/plugins/socket.io@4.7.5/index.esm.min.js";
import { refreshToken } from "/js/common/authenticatedFetch.mjs";

export const socket = io({ transports: ["websocket"] });

export const getDesktopDeviceSrnByUrl = () => {
  const pathname = window.location.pathname;
  const pathSegments = pathname.split('/');
  if (pathSegments.length > 3) {
    const deviceSrn = pathSegments[3];
    return deviceSrn;
  }

  return null;
};

export const getMobileDeviceSrnByUrl = () => {
  const pathname = window.location.pathname;
  const pathSegments = pathname.split('/');
  if (pathSegments.length > 4) {
    const deviceSrn = pathSegments[4];
    return deviceSrn;
  }

  return null;
};

export const getMobileDeviceTypeByUrl = () => {
  const pathname = window.location.pathname;
  const pathSegments = pathname.split('/');
  if (pathSegments.length > 3) {
    const deviceSrn = pathSegments[3];
    return deviceSrn;
  }

  return null;
};

export const getDeviceSrnByUrl = () => {
  if (window.location.pathname.startsWith('/m/list'))
    return getMobileDeviceSrnByUrl();
  else if (window.location.pathname.startsWith('/list/'))
    return getDesktopDeviceSrnByUrl();

  return null;
};

export const isListurl = () => {
  return window.location.pathname.startsWith('/m/list') ||
    window.location.pathname.startsWith('/main');
};

export const isMapUrl = () => {
  return window.location.pathname.startsWith('/m/map')
};

export const isAlarmUrl = () => {
  return window.location.pathname.startsWith('/m/alarm') ||
    window.location.pathname.startsWith('/alarm');
};

export const isHistoryUrl = () => {
  return window.location.pathname.startsWith('/m/history') ||
    window.location.pathname.startsWith('/history');
};

socket.on("connect_error", async (error) => {
  if (error.message === 'VALID_TOKEN_REQUIRED') {
    Object
      .entries(sessionStorage)
      .filter(([key]) => key.startsWith('socket.io/'))
      .forEach(([key]) => {
        window.sessionStorage.removeItem(key);
      });

    for (let retry = 0; retry < 3; retry++) {
      try {
        await refreshToken();
        console.log('Socket communication authentication regeneration successful');
        socket.connect();
        break;
      }
      catch (error) {
        console.error('Socket communication authentication regeneration failure', error);
      }
    }
  } else {
    console.error(`Socket Connection error:`, error.message);
  }
});

socket.on("disconnect", (reason) => {
  if (socket.active) {
    console.log("Socket disconnection :", reason);
    console.log("Socket temporary disconnection, the socket will automatically try to reconnect");
  } else {
    console.error("Socket disconnection :", reason);
  }
});

export const TargetDataType = {
  ADS: {
    DI: "DI",
    AI: "AI",
    DO: "DO",
    AO: "AO",
    // ALARM_SETTING: "Alarm/Setting",
    ALARM_MONITOR: "Alarm/Monitor",
    INFO: "Info",
    INFO_REQUEST: "Info/Request",
  },
  SWF: {
    DI: "DI",
    AI: "AI",
    DO: "DO",
    AO: "AO",
    // ALARM_SETTING: "Alarm/Setting",
    ALARM_MONITOR: "Alarm/Monitor",
    INFO: "Info",
    INFO_REQUEST: "Info/Request",
  },
  UCX: {
    DI: "DI",
    AI: "AI",
    DO: "DO",
    AO: "AO",
    // ALARM_SETTING: "Alarm/Setting",
    ALARM_MONITOR: "Alarm/Monitor",
    INFO: "Info",
    INFO_REQUEST: "Info/Request",
  },
  AQUA20005X: {
    DI: "DI",
    AI: "AI",
    DO: "DO",
    AO: "AO",
    // ALARM_SETTING: "Alarm/Setting",
    ALARM_MONITOR: "Alarm/Monitor",
    INFO: "Info",
    INFO_REQUEST: "Info/Request",
  },
  AQUA20006P: {
    DI: "DI",
    AI: "AI",
    DO: "DO",
    AO: "AO",
    // ALARM_SETTING: "Alarm/Setting",
    ALARM_MONITOR: "Alarm/Monitor",
    INFO: "Info",
    INFO_REQUEST: "Info/Request",
  },
  P2: {
    DI: "DI",
    AI: "AI",
    DO: "DO",
    AO: "AO",
    // ALARM_SETTING: "Alarm/Setting",
    ALARM_MONITOR: "Alarm/Monitor",
    INFO: "Info",
    INFO_REQUEST: "Info/Request",
  },
  P3: {
    DI: "DI",
    AI: "AI",
    DO: "DO",
    AO: "AO",
    // ALARM_SETTING: "Alarm/Setting",
    ALARM_MONITOR: "Alarm/Monitor",
    INFO: "Info",
    INFO_REQUEST: "Info/Request",
  },
  ALARM_COUNT: "alarmCount",
  ALARM_MONITORING: "alarmMonitoring",
};



/**
 * OneM2M/모비우스 시각 문자열을 Date로 파싱.
 * - 15자: YYYYMMDDTHHmmss (예: 20260204T180231)
 * - 14자: YYYYMMDDHHmmss (예: 20260204180231)
 * - 기타: new Date(s) (ISO 등)
 */
export const parseDt = (s) => {
  if (s == null || typeof s !== 'string') return null;
  const t = s.trim();
  if (t.length === 15 && t[8] === 'T') {
    return new Date(Date.UTC(
      Number(t.slice(0, 4)),
      Number(t.slice(4, 6)) - 1,
      Number(t.slice(6, 8)),
      Number(t.slice(9, 11)),
      Number(t.slice(11, 13)),
      Number(t.slice(13, 15))
    ));
  }
  if (t.length === 14 && /^\d{14}$/.test(t)) {
    return new Date(Date.UTC(
      Number(t.slice(0, 4)),
      Number(t.slice(4, 6)) - 1,
      Number(t.slice(6, 8)),
      Number(t.slice(8, 10)),
      Number(t.slice(10, 12)),
      Number(t.slice(12, 14))
    ));
  }
  const d = new Date(t);
  return Number.isNaN(d.getTime()) ? null : d;
};
export const getAiDt = (ele) => Number(ele.getAttribute("ai-dt") || '0');
export const setAiDt = (ele, value) => { ele.setAttribute('ai-dt', value); };
export const getAoDt = (ele) => Number(ele.getAttribute("ao-dt") || '0');
export const setAoDt = (ele, value) => { ele.setAttribute('ao-dt', value); };
export const getDiDt = (ele) => Number(ele.getAttribute("di-dt") || '0');
export const setDiDt = (ele, value) => { ele.setAttribute('di-dt', value); };
export const getDoDt = (ele) => Number(ele.getAttribute("do-dt") || '0');
export const setDoDt = (ele, value) => { ele.setAttribute('do-dt', value); };
export const getInfoDt = (ele) => Number(ele.getAttribute("info-dt") || '0');
export const setInfoDt = (ele, value) => { ele.setAttribute('info-dt', value); };

export const isValid = (v) => v !== null && !isNaN(v);

socket.on("deviceData", (data) => {
  if (data.localEvent) return;

  if (data.srn && data.event && data.data && data.dt && data.st) {
    const key = `socket.io/${data.srn}/${data.event}`;
    const storedData = window.sessionStorage.getItem(key);

    if (storedData) {
      try {
        const parsedData = JSON.parse(storedData);
        if (parsedData.dt > data.dt || (parsedData.dt === data.dt && parsedData.st >= data.st)) return;
      } catch { }
    }

    window.sessionStorage.setItem(
      key,
      JSON.stringify(data)
    );
  }
});

document.addEventListener('DOMContentLoaded', (e) => {
  if (socket._callbacks.$deviceData) {
    const srn = getDeviceSrnByUrl();
    if (srn) {
      const keyFilter = `socket.io/${srn}/`;
      Object
        .entries(sessionStorage)
        .filter(([key]) => key.startsWith(keyFilter))
        .forEach(([key, value]) => {
          try {
            const data = JSON.parse(value);
            data.localEvent = true;
            socket._callbacks.$deviceData.forEach((fn => {
              fn(data);
            }));
          } catch { }
        });
    }
    else if (isListurl() || isMapUrl() || isAlarmUrl() || isHistoryUrl()) {
      Object.entries(sessionStorage)
        .filter(([key]) => key.startsWith('socket.io/'))
        .forEach(([key, value]) => {
          try {
            const data = JSON.parse(value);
            data.localEvent = true;
            socket._callbacks.$deviceData.forEach((fn => {
              fn(data);
            }));
          } catch { }
        });
    }
  }
});