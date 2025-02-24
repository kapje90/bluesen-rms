const logger = require('../../logger');
const { firebase } = require('../../config/firebase');
const { chunk, delay, cleanObj } = require('../utils/data');

const messaging = firebase.messaging();

const DEFAULT_OPTIONS = {
  TOKENS_BATCH_SIZE: 500,
  MAX_RETRY_COUNT: 3,
  RETRY_DELAY: 300
};

const getFileName = (url) => {
  if (!url) return undefined;
  if (typeof url !== 'string') return undefined;
  const fileName = url.split('/').pop();
  return fileName || undefined;
};

const getFileNameWithoutExt = (url) => {
  const fullFileName = getFileName(url);
  if (!fullFileName) return undefined;
  const nameWithoutExt = fullFileName.split('.').slice(0, -1).join('.');
  return nameWithoutExt || fullFileName;
};

/**
 * 통합된 FCM 알림 전송 함수
 * @param {Object} notification - 알림 내용
 * @param {string} notification.title - 알림 제목
 * @param {string} notification.body - 알림 본문
 * @param {string} [notification.imageUrl] - 노티 이미지
 * @param {string} [notification.color] - 노티 색상
 * @param {Object} [notification.sound] - 노티 사운드
 * @param {string} [notification.sound.android] - 노티 사운드 안드로이드 파일 명
 * @param {string} [notification.sound.apns] - 노티 사운드 ios 파일 명
 * @param {string} [notification.sound.url] - 노티 사운드 url 경로
 * @param {Array<string>} tokens - FCM 토큰 배열
 * @param {Object} [options] - 옵션 설정
 * @param {number} [options.TOKENS_BATCH_SIZE]
 * @param {number} [options.MAX_RETRY_COUNT]
 * @param {number} [options.RETRY_DELAY]
 */
const sendFCMNotification = async (notification, tokens, options = {}) => {
  const {
    title,
    body,
    imageUrl = undefined,
    color = undefined,
    sound = undefined,
  } = notification;
  const { TOKENS_BATCH_SIZE, MAX_RETRY_COUNT, RETRY_DELAY } = { ...DEFAULT_OPTIONS, ...options };

  const retriableTokens = tokens.map(token => ({ token, retryCount: 0 }));

  const sendNotification = async (tokens) => {
    const batches = chunk(tokens, TOKENS_BATCH_SIZE);
    const results = [];

    for (const batch of batches) {
      try {
        const result = await messaging.sendEachForMulticast({
          notification: cleanObj({ title, body }),
          android: {
            notification: cleanObj({
              color,
              // sound: sound?.android ?? getFileNameWithoutExt(sound?.url), 
              sound: 'alert',
              channel_id: "com.bluesen.bpcs"
            })
          },
          apns: {
            payload: {
              aps: cleanObj({
                // sound: sound?.apns ?? getFileName(sound?.url),
                sound: 'alert.wav',
                'mutable-content': 1,
                'content-available': 1
              })
            },
          },
          webpush: {
            notification: cleanObj({
              icon: imageUrl,
              image: imageUrl,
              data: {
                color, sound: sound?.url
              }
            }),
          },
          data: cleanObj({
            // sound: sound?.url, 
            sound: 'alert',
            color
          }),
          tokens: batch.map(t => t.token)
        });
        results.push({ ...result, tokens: batch });
      } catch (error) {
        logger.error('Error in sendNotification:', error);
      }
    }

    return results;
  };

  /**
   * 
   * @param {{
   *  tokens: any[],
   *  responses: SendResponse[],
   *  successCount: number,
   *  failureCount: number,
   *}[]} results 
   * @returns 
   */
  const handleFailedTokens = (results) => {
    const failedTokens = [];
    const tokensToDelete = [];
    const tokensToRetry = [];

    results.forEach(result => {
      result.responses.forEach((response, index) => {
        if (!response.success) {
          const tokenInfo = result.tokens[index];
          failedTokens.push({ ...tokenInfo, error: response.error });

          switch (response.error.code) {
            case 'messaging/invalid-registration-token':
            case 'messaging/registration-token-not-registered':
              tokensToDelete.push(tokenInfo.token);
              break;
            case 'messaging/server-unavailable':
            case 'messaging/internal-error':
              if (tokenInfo.retryCount < MAX_RETRY_COUNT) {
                tokensToRetry.push({ ...tokenInfo, retryCount: tokenInfo.retryCount + 1 });
              }
              break;
            default:
              logger.error(`Unhandled error for token ${tokenInfo.token}:`, response.error);
          }
        }
      });
    });

    return { failedTokens, tokensToDelete, tokensToRetry };
  };

  const retryFailedTokens = async (tokensToRetry) => {
    let currentTokens = tokensToRetry;

    for (let i = 0; i < MAX_RETRY_COUNT; i++) {
      if (currentTokens.length === 0) break;

      await delay(RETRY_DELAY * Math.pow(2, i));
      const retryResult = await sendNotification(currentTokens);
      const { tokensToRetry: newTokensToRetry } = handleFailedTokens(retryResult);
      currentTokens = newTokensToRetry;
    }

    return currentTokens;
  };

  const initialResults = await sendNotification(retriableTokens);
  const { failedTokens, tokensToDelete, tokensToRetry } = handleFailedTokens(initialResults);

  const finalFailedTokens = await retryFailedTokens(tokensToRetry);

  return {
    initialResults,
    failedTokens,
    tokensToDelete,
    finalFailedTokens
  };
};

module.exports = { sendFCMNotification };