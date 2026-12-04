const DEV_TOKEN_PREFIX = 'dev-token-';
const DEV_BYPASS_TOKEN = 'dev-bypass-token';

/**
 * Returns true if the given token is a local dev-bypass token.
 * @param {unknown} token
 * @returns {boolean}
 */
export function isDevToken(token) {
  if (typeof token !== 'string' || !token) return false;
  return token === DEV_BYPASS_TOKEN || token.startsWith(DEV_TOKEN_PREFIX);
}
