function requireZeroScale(app, errorCode) {
  const rawScale = app?.Scale ?? app?.scale;
  const numeric = typeof rawScale === 'number' && Number.isFinite(rawScale);
  const numericString = typeof rawScale === 'string' &&
    /^[+-]?(?:\\d+(?:\\.\\d*)?|\\.\\d+)$/.test(rawScale.trim());
  if (!numeric && !numericString) throw new Error(errorCode);
  const scale = numeric ? rawScale : Number(rawScale.trim());
  if (!Number.isFinite(scale) || scale !== 0) throw new Error(errorCode);
  return scale;
}

export function verifyIranDockerApp(apps, iranPlans, expectedName) {
  if (!Array.isArray(apps) || !Array.isArray(iranPlans) ||
      typeof expectedName !== 'string' || !expectedName) {
    throw new Error('LIARA_PREFLIGHT_INPUT_INVALID');
  }
  const matches = apps.filter(app => String(app?.Name ?? app?.name ?? '') === expectedName);
  if (matches.length !== 1) throw new Error('LIARA_APP_NOT_FOUND_OR_AMBIGUOUS');
  const app = matches[0];
  const platform = String(app.Platform ?? app.platform ?? '').toLowerCase();
  if (platform !== 'docker') throw new Error('LIARA_APP_PLATFORM_NOT_DOCKER');
  const plan = String(app.Plan ?? app.planID ?? app.plan ?? '');
  if (!plan || !iranPlans.some(item => String(item?.Plan ?? item?.plan ?? '') === plan)) {
    throw new Error('LIARA_APP_PLAN_NOT_VERIFIED_AS_IRAN');
  }
  const scale = requireZeroScale(app, 'LIARA_APP_MUST_BE_STOPPED_BEFORE_PILOT');
  return { name: expectedName, plan, scale };
}
export function verifyLiaraAppStopped(apps, expectedName) {
  if (!Array.isArray(apps) || typeof expectedName !== 'string' || !expectedName) {
    throw new Error('LIARA_STOP_VERIFY_INPUT_INVALID');
  }
  const matches = apps.filter(app => String(app?.Name ?? app?.name ?? '') === expectedName);
  if (matches.length !== 1) throw new Error('LIARA_APP_NOT_FOUND_OR_AMBIGUOUS');
  const scale = requireZeroScale(matches[0], 'LIARA_APP_STOP_NOT_CONFIRMED');
  return { name: expectedName, scale };
}
