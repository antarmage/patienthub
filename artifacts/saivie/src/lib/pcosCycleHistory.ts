export type RecordedCycle = { start: string; days: number };

function dayNumber(date: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return null;
  const timestamp = Date.parse(`${date}T00:00:00Z`);
  return Number.isFinite(timestamp) && new Date(timestamp).toISOString().slice(0, 10) === date
    ? timestamp / 86_400_000 : null;
}

export function recordedCycleHistory(starts: string[], asOf: string, lmp?: string): {
  cycles: RecordedCycle[];
  currentDays: number | null;
} {
  const today = dayNumber(asOf);
  if (today === null) throw new Error("Invalid cycle history date");
  const dates = [...new Set(starts)]
    .map((date) => ({ date, day: dayNumber(date) }))
    .filter((entry): entry is { date: string; day: number } => entry.day !== null && entry.day <= today)
    .sort((a, b) => a.day - b.day);
  const cycles = dates.slice(1).map((end, index) => ({
    start: dates[index].date,
    days: end.day - dates[index].day,
  })).slice(-5);
  const lmpDay = lmp ? dayNumber(lmp.slice(0, 10)) : null;
  const currentStart = Math.max(dates.at(-1)?.day ?? -Infinity, lmpDay !== null && lmpDay <= today ? lmpDay : -Infinity);
  return { cycles, currentDays: Number.isFinite(currentStart) ? today - currentStart : null };
}
