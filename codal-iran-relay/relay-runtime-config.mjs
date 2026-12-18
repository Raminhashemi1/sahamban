const LEGACY_LIARA_APP = /^sahamban-codal-relay(-[a-z0-9]{3,8})?$/;

export function resolveRelayRoot(env = process.env) {
  const configured = typeof env.CODAL_RELAY_URL === 'string'
    ? env.CODAL_RELAY_URL.trim()
    : '';

  if (configured) {
    let url;
    try {
      url = new URL(configured);
    } catch {
      throw new Error('CODAL_RELAY_URL_INVALID');
    }
    if (url.protocol !== 'https:' || url.username || url.password ||
        url.pathname !== '/' || url.search || url.hash) {
      throw new Error('CODAL_RELAY_URL_MUST_BE_HTTPS_ORIGIN');
    }
    return url.origin;
  }

  const app = typeof env.LIARA_APP_NAME === 'string' ? env.LIARA_APP_NAME.trim() : '';
  if (!LEGACY_LIARA_APP.test(app)) {
    throw new Error('CODAL_RELAY_URL_OR_LIARA_APP_NAME_REQUIRED');
  }
  return 'https://' + app + '.liara.run';
}
