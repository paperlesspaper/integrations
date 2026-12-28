// Cron jobs prepare a frame up to 25 minutes early. Never let a stale request
// or an arbitrary query string pin the integration to another day.
export function displayDate(displayAt, now = new Date()) {
  const scheduled = typeof displayAt === "string" ? Date.parse(displayAt) : NaN;
  const lead = scheduled - now.getTime();
  return lead > 0 && lead <= 30 * 60_000 ? new Date(scheduled) : now;
}

export function utcDayOfYear(date) {
  const start = Date.UTC(date.getUTCFullYear(), 0, 1);
  return 1 + Math.floor((date.getTime() - start) / 86_400_000);
}
