import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { RecordScenarioIllustration } from "@/components/RecordScenarioIllustration";
import { diagnosisCertaintyValues, type DiagnosisEncounter, type IcdCatalogEntry, type IcdDiagnosis } from "../../../../lib/db/src/icd";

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

export function IcdDiagnosisEditor({ items, onChange, loading, error, retry }: {
  items: IcdDiagnosis[];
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
  return <section className="space-y-3 rounded-2xl border border-saivie-border bg-saivie-ivory p-3 sm:p-4">
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <h3 className="font-semibold text-saivie-plum">Diagnoses · WHO ICD-10</h3>
        <p className="mt-1 text-xs text-saivie-plum">Search the local ICD-10 catalog (2+ characters). Choose one primary diagnosis and set certainty when appropriate.</p>
      </div>
      <Input aria-label="Search ICD-10 code or diagnosis" placeholder="+ Search ICD-10 code or diagnosis" value={search} maxLength={120} disabled={disabled} onChange={(event) => setSearch(event.target.value)} className="sm:max-w-[390px]" />
    </div>
    {loading && <p role="status" className="text-sm">Loading saved diagnoses...</p>}
    {error && <p role="alert" className="text-sm text-rose-700">{error} <Button size="sm" variant="outline" onClick={retry}>Retry</Button></p>}
    {results.isFetching && <p role="status" className="text-xs">Searching local catalog...</p>}
    {results.isError && <p role="alert" className="text-sm text-rose-700">{results.error.message} <Button size="sm" variant="outline" onClick={() => void results.refetch()}>Retry</Button></p>}
    {query === search.trim() && query.length >= 2 && !results.isFetching && !results.isError && results.data?.length === 0 && <p className="text-sm">No matching codes. Try another term.</p>}
    {query === search.trim() && results.data && <ul className="max-h-56 overflow-y-auto rounded-lg border border-saivie-border bg-white">
      {results.data.map((item) => <li key={item.code}>
        <button type="button" className="w-full px-3 py-2 text-left text-sm hover:bg-[#F4E9EF] disabled:opacity-50" disabled={disabled || items.some((selected) => selected.code === item.code) || items.length >= 20} onClick={() => {
          onChange([...items, { code: item.code, title: item.title, release: item.release, system: "WHO ICD-10", primary: items.length === 0 }]);
          setSearch("");
          setQuery("");
        }}><strong>{item.code}</strong> - {item.title}{!item.leaf && <span className="ml-2 text-xs text-saivie-plum">(category; consider a more specific code)</span>}</button>
      </li>)}
    </ul>}
    <ul className="grid gap-2 md:grid-cols-3">{items.map((item) => <li key={item.code} className="flex min-w-0 flex-wrap items-center gap-2 rounded-xl border border-saivie-border bg-[#FFFBF7] p-3 text-sm">
      <label className={`flex min-h-8 shrink-0 cursor-pointer items-center rounded-full border px-3 text-[10px] font-semibold ${item.primary ? "border-[#252822] bg-[#252822] text-white" : "border-saivie-border bg-saivie-ivory text-saivie-plum"}`}>
        <input type="radio" name="primary-icd-diagnosis" aria-label={`Primary diagnosis ${item.code}`} checked={item.primary} disabled={disabled} onChange={() => onChange(items.map((entry) => ({ ...entry, primary: entry.code === item.code })))} className="sr-only" />
        {item.primary ? "★ Primary" : "☆ Make primary"}
      </label>
      <span className="min-w-0 flex-1"><strong>{item.code}</strong> - {item.title}</span>
      <select aria-label={`Certainty for ${item.code}`} value={item.certainty || ""} disabled={disabled}
        onChange={(event) => {
          const certainty = diagnosisCertaintyValues.find((value) => value === event.target.value);
          onChange(items.map((entry) => entry.code === item.code ? { ...entry, certainty } : entry));
        }}
        className="h-8 rounded-full border border-saivie-border bg-saivie-ivory px-2 text-[10px] font-semibold text-saivie-plum">
        <option value="">Set certainty</option>
        {diagnosisCertaintyValues.map((certainty) => <option key={certainty} value={certainty}>{certainty[0].toUpperCase()}{certainty.slice(1)}</option>)}
      </select>
      <Button size="sm" variant="ghost" aria-label={`Remove diagnosis ${item.code}`} disabled={disabled} onClick={() => {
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
