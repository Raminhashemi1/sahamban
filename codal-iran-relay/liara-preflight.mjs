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
  return {
    name: expectedName,
    plan,
    scale: Number.isFinite(Number(app.Scale ?? app.scale)) ? Number(app.Scale ?? app.scale) : null
  };
}
export function verifyLiaraAppStopped(apps, expectedName) {
  if (!Array.isArray(apps) || typeof expectedName !== 'string' || !expectedName) {
    throw new Error('LIARA_STOP_VERIFY_INPUT_INVALID');
  }
  const matches = apps.filter(app => String(app?.Name ?? app?.name ?? '') === expectedName);
  if (matches.length !== 1) throw new Error('LIARA_APP_NOT_FOUND_OR_AMBIGUOUS');
  const scale = Number(matches[0]?.Scale ?? matches[0]?.scale);
  if (!Number.isFinite(scale) || scale !== 0) throw new Error('LIARA_APP_STOP_NOT_CONFIRMED');
  return { name: expectedName, scale };
}
