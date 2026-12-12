export { exactLabNumber } from "@workspace/api-zod/lab-reading";

export function recordedLabReferenceRange(lab: {
  results?: unknown;
  referenceRange?: unknown;
  referenceMin?: unknown;
  referenceMax?: unknown;
}): string | undefined {
  const details = lab.results && typeof lab.results === "object" && "referenceRange" in lab.results
    ? lab.results.referenceRange : undefined;
  const text = [details, lab.referenceRange].find((value): value is string => typeof value === "string" && !!value.trim());
  if (text) return text.trim();
  if (typeof lab.referenceMin === "number" && Number.isFinite(lab.referenceMin) &&
      typeof lab.referenceMax === "number" && Number.isFinite(lab.referenceMax) && lab.referenceMin < lab.referenceMax) {
    return `${lab.referenceMin}–${lab.referenceMax}`;
  }
  return undefined;
}

export function recordedLabValue(lab: {
  value?: number | null;
  unit?: string | null;
  results?: unknown;
}): string | null {
  const raw =
    lab.results && typeof lab.results === "object" && "rawValue" in lab.results
      ? lab.results.rawValue
      : undefined;
  const value = typeof raw === "string" && raw.trim() ? raw : lab.value;
  return value == null ? null : `${value}${lab.unit ? ` ${lab.unit}` : ""}`;
}
