let refreshTokenPromise = null;

const clearRefreshTokenPromise = () => {
  refreshTokenPromise = null;
};

export const getCsrfToken = (tokenName) => {
  const cookies = document.cookie.split(';');
  for (let cookie of cookies) {
    const [name, value] = cookie.trim().split('=');
    if (name === tokenName) {
      return decodeURIComponent(value);
    }
  }
  return null;
};

const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

const fetchWithRetry = async (url, options, maxRetries = 3) => {
  let lastError;
  let lastResponse;

  for (let attempt = 1; attempt <= maxRetries; attempt++) {
    try {
      const response = await fetch(url, options);
      lastResponse = response;

      return response;
    } catch (error) {
      lastError = error;
      if (attempt === maxRetries) {
        throw new Error(`Failed after ${maxRetries} attempts: ${error.message}`);
      }
      await delay(Math.pow(2, attempt - 1) * 1000);
    }
  }
};

export const refreshToken = () => {
  if (refreshTokenPromise) {
    return refreshTokenPromise;
  }

  const csrfToken = getCsrfToken('csrf_refresh_token');
  if (!csrfToken) {
    throw new Error('CSRF token not found');
  }

  refreshTokenPromise = new Promise(async (resolve, reject) => {
    try {
      const response = await fetchWithRetry('/api/auth/token/refresh', {
        method: 'POST',
        headers: {
          'X-Csrf-Token': csrfToken,
        },
      });

      const data = await response.json();

      if (!response.ok && data.code === 'ERR_SRV_AUTH_011' || data.state === 'success') {
        const tmp = await fetchWithRetry('/api/auth/token/ok', {
          method: 'POST',
          headers: {
            'X-Csrf-Token': getCsrfToken('csrf_refresh_token'),
          },
        });

        await tmp.json();
        resolve()
      }
      else {
        throw new Error('Token refresh was not successful');
      }
    } catch (error) {
      console.error('Token refresh failed:', error);
      reject(error);
    }
    finally {
      clearRefreshTokenPromise();
    }
  })

  return refreshTokenPromise;
};

export const authenticatedFetch = async (url, options = {}) => {
  const maxRetries = 1;
  let retries = 0;

  while (retries <= maxRetries) {
    try {
      const optionsCopy = { ...options };
      if (options.headers) {
        optionsCopy.headers = { ...options.headers };
      }

      const response = await fetch(url, JSON.parse(JSON.stringify(optionsCopy)));

      if (response.status === 401) {
        const data = await response.json();
        if (['ERR_MDD_JWT_001', 'ERR_SRV_AUTH_012', 'ERR_SRV_AUTH_014', 'ERR_SRV_AUTH_016'].includes(data.code)) {
          if (retries === maxRetries) {
            throw new Error('Max retries reached. Authentication failed.');
          }
          await refreshToken();

          retries++;
          if (optionsCopy.headers && optionsCopy.headers.hasOwnProperty('X-Csrf-Token'))
          optionsCopy.headers['X-Csrf-Token'] = getCsrfToken('csrf_access_token');
          continue;
        }
        else console.error('Unexpected error code :', data.code);
      }

      return response;
    } catch (error) {
      if (retries === maxRetries) {
        throw error;
      }
      retries++;
    }
  }
};