// Only use the server clock. The query contains settings, never a trusted timestamp.
export function sequenceDay({ sequenceStart, timeZone }, now = new Date()) {
  let parts;
  try {
    // A calendar day can be 23 or 25 hours. Compare civil dates, not instants.
    parts = new Intl.DateTimeFormat("en", {
      timeZone: String(timeZone || "").trim() || "Europe/Berlin",
      year: "numeric", month: "2-digit", day: "2-digit",
    }).formatToParts(now);
  } catch {
    throw new Error("Invalid sequence time zone.");
  }
  const { year, month, day } = Object.fromEntries(parts.map(part => [part.type, part.value]));
  const start = String(sequenceStart || "").trim() || year + "-01-01";
  const date = new Date(start + "T00:00:00Z");
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start) || !Number.isFinite(date.getTime()) ||
      date.toISOString().slice(0, 10) !== start) {
    throw new Error("Invalid sequence start. Use YYYY-MM-DD.");
  }
  return (Date.UTC(year, month - 1, day) - date.getTime()) / 86_400_000;
}

export function dailyIndex({ sequenceStart, timeZone, count, now }) {
  if (!count) return 0;
  const days = sequenceDay({ sequenceStart, timeZone }, now);
  return ((days % count) + count) % count;
}
