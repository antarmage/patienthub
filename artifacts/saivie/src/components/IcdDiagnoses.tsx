import { useEffect, useState } from "react";
import { useQueries, useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RecordScenarioIllustration } from "@/components/RecordScenarioIllustration";
import type { DiagnosisSuggestion } from "@/lib/diagnosisSuggestions";
import { nextDiagnosisCertainty, type DiagnosisEncounter, type IcdCatalogEntry, type IcdDiagnosis } from "../../../../lib/db/src/icd";

export async function clinicalRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const token = sessionStorage.getItem("billing_staff_token");
  if (!token) throw new Error("Please log in again to access doctor-confirmed diagnoses.");
  const response = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...init?.headers, Authorization: `Bearer ${token}` } });
  const body = await response.json();
  if (!response.ok) throw new Error(body.error || `Request failed (${response.status})`);
  return body;
}

export function usePatientDiagnoses(patientId: number | null) {
  return useQuery<DiagnosisEncounter[]>({
    queryKey: ["confirmed-diagnoses", patientId],
    enabled: patientId != null,
    queryFn: () => clinicalRequest(`/api/patients/${patientId}/diagnoses`),
  });
}

export function IcdDiagnosisEditor({ items, onChange, loading, error, retry, suggestions = [] }: {
  items: IcdDiagnosis[];
  suggestions?: DiagnosisSuggestion[];
  onChange: (items: IcdDiagnosis[]) => void;
  loading: boolean;
  error: string | null;
  retry: () => void;
}) {
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setQuery(search.trim()), 300);
    return () => clearTimeout(timer);
  }, [search]);
  const results = useQuery<IcdCatalogEntry[]>({
    queryKey: ["icd10-search", query],
    enabled: query.length >= 2 && !error && !loading,
    queryFn: () => clinicalRequest(`/api/icd10/search?q=${encodeURIComponent(query)}`),
    staleTime: 60_000,
  });
  const disabled = loading || !!error;
  const pending = suggestions.filter((suggestion) => !items.some((item) => item.code === suggestion.code));
  const resolved = useQueries({
    queries: pending.map((suggestion) => ({
      queryKey: ["icd10-search", suggestion.code],
      enabled: !disabled,
      queryFn: () => clinicalRequest<IcdCatalogEntry[]>(`/api/icd10/search?q=${encodeURIComponent(suggestion.code)}`),
      staleTime: 5 * 60_000,
      retry: false,
    })),
  });
  const suggested = pending.flatMap((suggestion, index) => {
    const entry = resolved[index]?.data?.find((row) => row.code === suggestion.code);
    return entry ? [{ suggestion, entry }] : [];
  });
  return <section className="space-y-3 rounded-2xl border border-saivie-border bg-saivie-ivory p-3 sm:p-4">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h3 className="font-semibold text-saivie-plum">Diagnoses · WHO ICD-10</h3>
        <p className="mt-1 text-xs text-saivie-plum">Choose up to four diagnoses, one primary, and tap to set certainty.</p>
      </div>
      <Input aria-label="Search ICD-10 code or diagnosis" placeholder="+ Search ICD-10 code or diagnosis" value={search} maxLength={120} disabled={disabled || items.length >= 4} onChange={(event) => setSearch(event.target.value)} className="min-h-11 sm:max-w-[390px]" />
    </div>
    {suggested.length > 0 && items.length < 4 && <div className="space-y-2" data-testid="icd-copilot-suggestions">
      <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-[#7A4A6B]">✦ Copilot suggests · from today's findings · you decide</p>
      <ul className="grid gap-2 lg:grid-cols-2">{suggested.slice(0, 4 - items.length).map(({ suggestion, entry }) => <li key={entry.code}>
        <button type="button" disabled={disabled} aria-label={`Add suggested diagnosis ${entry.code}`}
          onClick={() => onChange([...items, { code: entry.code, title: entry.title, release: entry.release, system: "WHO ICD-10", primary: items.length === 0, certainty: suggestion.certainty }])}
          className="flex min-h-14 w-full items-center gap-3 rounded-xl border border-dashed border-[#B99AAF] bg-[#FFFBF7] px-3 py-2 text-left text-sm text-[#6A3B5C]">
          <span className="rounded-md bg-[#F4E8EE] px-2 py-1 text-xs font-semibold">{entry.code}</span>
          <span className="min-w-0 flex-1"><span className="block font-semibold">{entry.title}</span><span className="block text-xs text-[#6E655F]">{suggestion.reason}</span></span>
          <span className="shrink-0 text-xs font-semibold">+ Add</span>
        </button>
      </li>)}</ul>
    </div>}
    {items.length >= 4 && <p className="text-xs text-saivie-plum">Remove a diagnosis before adding another.</p>}
    {loading && <p role="status" className="text-sm">Loading saved diagnoses...</p>}
    {error && <p role="alert" className="text-sm text-rose-700">{error} <Button size="sm" variant="outline" onClick={retry}>Retry</Button></p>}
    {results.isFetching && <p role="status" className="text-xs">Searching local catalog...</p>}
    {results.isError && <p role="alert" className="text-sm text-rose-700">{results.error.message} <Button size="sm" variant="outline" onClick={() => void results.refetch()}>Retry</Button></p>}
    {query === search.trim() && query.length >= 2 && !results.isFetching && !results.isError && results.data?.length === 0 && <p className="text-sm">No matching codes. Try another term.</p>}
    {items.length < 4 && query === search.trim() && results.data && <ul className="max-h-56 overflow-y-auto rounded-lg border border-saivie-border bg-white">
      {results.data.map((item) => <li key={item.code}>
        <button type="button" className="min-h-11 w-full px-3 py-2 text-left text-sm hover:bg-[#F4E9EF] disabled:opacity-50" disabled={disabled || items.some((selected) => selected.code === item.code) || items.length >= 4} onClick={() => {
          onChange([...items, { code: item.code, title: item.title, release: item.release, system: "WHO ICD-10", primary: items.length === 0 }]);
          setSearch("");
          setQuery("");
        }}><strong>{item.code}</strong> - {item.title}{!item.leaf && <span className="ml-2 text-xs text-saivie-plum">(category; consider a more specific code)</span>}</button>
      </li>)}
    </ul>}
    <ul className="grid gap-2 lg:grid-cols-2">{items.map((item) => <li key={item.code} className="flex min-w-0 flex-wrap items-center gap-2 rounded-xl border border-saivie-border bg-[#FFFBF7] p-3 text-sm">
      <label className={`flex min-h-11 shrink-0 cursor-pointer items-center rounded-full border px-3 text-[10px] font-semibold ${item.primary ? "border-[#252822] bg-[#252822] text-white" : "border-saivie-border bg-saivie-ivory text-saivie-plum"}`}>
        <input type="radio" name="primary-icd-diagnosis" aria-label={`Primary diagnosis ${item.code}`} checked={item.primary} disabled={disabled} onChange={() => onChange(items.map((entry) => ({ ...entry, primary: entry.code === item.code })))} className="sr-only" />
        {item.primary ? "★ Primary" : "☆ Make primary"}
      </label>
      <span className="min-w-0 flex-1"><strong>{item.code}</strong> - {item.title}</span>
      <button type="button" aria-label={`Certainty for ${item.code}`} disabled={disabled}
        onClick={() => onChange(items.map((entry) => entry.code === item.code ? { ...entry, certainty: nextDiagnosisCertainty(entry.certainty) } : entry))}
        className="min-h-11 rounded-full border border-saivie-border bg-saivie-ivory px-3 text-[10px] font-semibold text-saivie-plum">
        {item.certainty ? `${item.certainty[0].toUpperCase()}${item.certainty.slice(1)}` : "Set certainty"}
      </button>
      <Button size="sm" variant="ghost" className="min-h-11 min-w-11" aria-label={`Remove diagnosis ${item.code}`} disabled={disabled} onClick={() => {
        const remaining = items.filter((entry) => entry.code !== item.code);
        onChange(remaining.map((entry, index) => ({ ...entry, primary: item.primary ? index === 0 : entry.primary })));
      }}>×</Button>
    </li>)}</ul>
    {!items.length && <p className="text-xs text-saivie-plum">No coded diagnoses selected.</p>}
  </section>;
}

export function DiagnosisHistory({ patientId, pregnancy = false, onAdd }: { patientId: number; pregnancy?: boolean; onAdd?: () => void }) {
  const query = usePatientDiagnoses(patientId);
  return <section className="m-3 space-y-2 rounded-xl border border-saivie-border bg-white p-4">
    <h3 className="font-semibold text-saivie-teal">Doctor-confirmed diagnosis history</h3>
    {query.isLoading && <p role="status">Loading diagnoses...</p>}
    {query.isError && <p role="alert" className="text-sm text-rose-700">{query.error.message} <Button variant="outline" size="sm" onClick={() => void query.refetch()}>Retry</Button></p>}
    {query.data?.filter((encounter) => encounter.diagnoses.length).map((encounter) => <div key={encounter.id} className="border-t border-saivie-border pt-2 text-sm">
      <p className="text-xs text-saivie-plum">{new Date(encounter.confirmedAt).toLocaleString()} · {encounter.appointmentId ? `Appointment ${encounter.appointmentId}` : `Visit ${encounter.visitId}`}</p>
      {encounter.diagnoses.map((item) => <p key={item.code}><strong>{item.code}</strong> - {item.title} <span className="text-xs text-saivie-plum">({item.primary ? "Primary" : "Secondary"}{item.certainty ? ` · ${item.certainty}` : ""} · {item.system} {item.release})</span></p>)}
    </div>)}
    {query.isSuccess && !query.data.some((encounter) => encounter.diagnoses.length) && <>
      <RecordScenarioIllustration scenario="diagnoses" pregnancy={pregnancy} decorative onAdd={onAdd} actionLabel="Record diagnosis in consultation" />
      <p className="text-sm text-saivie-plum">No coded diagnoses recorded. Existing free-text visit history is unchanged.</p>
    </>}
  </section>;
}
