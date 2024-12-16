import "/js/common/firebase.mjs";
import { authenticatedFetch, getCsrfToken } from '/js/common/authenticatedFetch.mjs';
import { RapidClickDetector } from '/js/common/rapidClickDetector.mjs';
import {
  socket,
  TargetDataType,
  isValid,
  getDesktopDeviceSrnByUrl,
} from "/js/common/socketClient.mjs";

const srn = getDesktopDeviceSrnByUrl();

const tdType = [
  TargetDataType.ADS.DI,
  TargetDataType.ADS.AI,
  TargetDataType.ADS.AO,
];

// 장치 구독
socket.on("connect", () => {
  socket.emit("subToDevice", { srn, tdType });
});

// 요청에 대한 응답: 성공
socket.on("success", (data) => {
  if (data.event === 'subToDevice') {
    socket.emit("requestData", { srn, tdType });

  }
  console.log('socket response succes', data);
});

// 요청에 대한 응답: 실패
socket.on("error", (data) => {
  console.error("socket response error", data.code);
});



// 구독된 장치에서 새로운 데이터 수신
socket.on("deviceData", (data) => {
  if (data.event === TargetDataType.ADS.AI) {
    
  }
  else if (data.event === TargetDataType.ADS.AO) {
    
  }
  else if (data.event === TargetDataType.ADS.DI) {
    
  }
  else {
    if (!data.localEvent)
      console.error('Receipt of device data in an unexpected format :', data);
  }
});