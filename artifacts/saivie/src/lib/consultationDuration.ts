export function formatConsultationDuration(startAt?: string | null, endAt?: string | null): string | null {
  if (!startAt || !endAt) return null;

  const start = Date.parse(startAt);
  const end = Date.parse(endAt);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end < start) return null;

  const minutes = Math.floor((end - start) / 60_000);
  if (minutes < 1) return "< 1 min";
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}
