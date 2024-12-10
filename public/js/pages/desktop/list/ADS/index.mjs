import "/js/common/firebase.mjs";
import { authenticatedFetch, getCsrfToken } from '/js/common/authenticatedFetch.mjs';
import { RapidClickDetector } from '/js/common/rapidClickDetector.mjs';
import {
  socket,
  TargetDataType,
  isValid,
} from "/js/common/socketClient.mjs";