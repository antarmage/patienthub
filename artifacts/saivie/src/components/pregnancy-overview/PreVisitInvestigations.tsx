import React, { useState } from "react";
import { ArrowDown, ArrowUp } from "lucide-react";
import { exactLabNumber } from "@/lib/labReading";
import { Button } from "@/components/ui/button";

export type PreVisitInvestigation = {
  id: string;
  testName: string;
  date: string;
  value: string;
  numericValue?: number | null;
  status?: string;
  referenceRange?: string;
  category?: string;
  unverified?: boolean;
  dateIsUpload?: boolean;
};

export function isFlaggedInvestigation(status?: string) {
  return /^(low|high|abnormal|critical|l|h)$/i.test(status?.trim() || "");
}

function isNormal(status?: string) {
  return /^(normal|in range)$/i.test(status?.trim() || "");
}

function referenceScale(result: PreVisitInvestigation) {
  const match = result.referenceRange?.trim().match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))\s*(?:-|–|—|to)\s*([+-]?(?:\d+(?:\.\d*)?|\.\d+))$/i);
  if (!match || result.numericValue == null || !Number.isFinite(result.numericValue)) return null;
  const lower = exactLabNumber(match[1]);
  const upper = exactLabNumber(match[2]);
  if (lower === null || upper === null || upper <= lower) return null;
  const fraction = (result.numericValue - lower) / (upper - lower);
  if (!Number.isFinite(fraction)) return null;
  return {
    lower: match[1],
    upper: match[2],
    position: Math.max(2, Math.min(98, 25 + fraction * 50)),
    outsideScale: fraction < -0.5 || fraction > 1.5,
  };
}

function dateLabel(date: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return date || "Date not recorded";
  const parsed = new Date(`${date}T00:00:00Z`);
  return Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date
    ? new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" }).format(parsed)
    : date;
}

function ResultValue({ result, featured }: { result: PreVisitInvestigation; featured?: boolean }) {
  const parts = result.numericValue == null ? null : result.value.match(/^([+-]?(?:\d+(?:\.\d*)?|\.\d+))(\s+\S.*)$/);
  return (
    <p className={`break-words font-semibold leading-none tabular-nums ${featured ? "text-[32px] sm:text-[40px]" : "text-[25px]"}`}>
      {parts ? <>{parts[1]}<span className="text-sm font-semibold">{parts[2]}</span></> : result.value}
    </p>
  );
}

function RangeScale({ result, tone = "neutral" }: { result: PreVisitInvestigation; tone?: "low" | "high" | "neutral" }) {
  const scale = referenceScale(result);
  if (!scale) return null;
  const dot = tone === "high" ? "bg-[#B47719]" : tone === "low" ? "bg-[#974946]" : "bg-[#7A4A6B]";
  return (
    <div className="mt-3" role="img" aria-label={`Result ${result.value}; reference range ${result.referenceRange}${scale.outsideScale ? "; marker at the edge of the displayed scale" : ""}`}>
      <div className="relative h-2.5 rounded-full bg-[#EDE5D8]" aria-hidden="true">
        <div className="absolute inset-y-0 left-1/4 w-1/2 bg-[#E1CCD9]" />
        <span className={`absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white shadow-[0_1px_5px_rgba(0,0,0,0.22)] ${dot}`} style={{ left: `${scale.position}%` }} />
      </div>
      <div className="relative mt-2 h-4 text-xs tabular-nums text-[#6E655F]" aria-hidden="true">
        <span className="absolute left-1/4 -translate-x-1/2">{scale.lower}</span>
        <span className="absolute left-3/4 -translate-x-1/2">{scale.upper}</span>
      </div>
      {scale.outsideScale && <p className="mt-1 text-xs leading-5 text-[#6E655F]">Marker is at the edge of the displayed scale.</p>}
    </div>
  );
}

function FlaggedResult({ result, featured, showDate }: { result: PreVisitInvestigation; featured: boolean; showDate: boolean }) {
  const high = /^(high|h)$/i.test(result.status?.trim() || "");
  const tone = high ? "high" : "low";
  const colors = high ? "border-[#EBCF94] bg-[#FFF8EA] text-[#7A4700]" : "border-[#EFC7BF] bg-[#F8E6E1] text-[#974946]";
  return (
    <li className={`min-w-0 rounded-[22px] border px-5 py-4 ${colors} ${featured ? "sm:col-span-2 sm:px-6 sm:py-5" : ""}`}>
      <div className={`flex flex-wrap justify-between gap-3 ${featured ? "items-center" : "items-start"}`}>
        <div className="min-w-0">
          {featured && <p className="mb-1 text-xs font-bold uppercase tracking-[0.12em]">Recorded flag</p>}
          <p className="break-words text-lg font-semibold leading-6 text-[#2A2622]">{result.testName}</p>
          {result.unverified && <p className="mt-1 text-xs text-amber-800">Auto-extracted · not clinically verified</p>}
          {result.dateIsUpload && <p className="mt-1 text-xs text-amber-800">Report date unreadable; dated by upload.</p>}
        </div>
        {featured && <div className="flex flex-wrap items-center gap-3"><ResultValue result={result} featured /><Status result={result} /></div>}
        {!featured && <Status result={result} />}
      </div>
      {!featured && <div className="mt-2"><ResultValue result={result} /></div>}
      <RangeScale result={result} tone={tone} />
      {(result.referenceRange || showDate) && <p className="mt-2 text-sm leading-5 text-[#6E655F]">
        {result.referenceRange && <>Ref {result.referenceRange}</>}
        {result.referenceRange && showDate && " · "}{showDate && dateLabel(result.date)}
      </p>}
    </li>
  );
}

function Status({ result }: { result: PreVisitInvestigation }) {
  if (!result.status) return null;
  const high = /^(high|h)$/i.test(result.status.trim());
  const low = /^(low|l)$/i.test(result.status.trim());
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-3 py-1 text-xs font-bold uppercase text-white ${high ? "bg-[#96600E]" : "bg-[#974946]"}`}>
      {high ? <ArrowUp className="h-3 w-3" aria-hidden="true" /> : low ? <ArrowDown className="h-3 w-3" aria-hidden="true" /> : null}
      {result.status}
    </span>
  );
}

function OtherResult({ result, showDate, showStatus }: { result: PreVisitInvestigation; showDate: boolean; showStatus: boolean }) {
  const extra = [
    !referenceScale(result) && result.referenceRange ? `Ref ${result.referenceRange}` : "",
    showDate ? dateLabel(result.date) : "",
    showStatus ? result.status : "",
  ].filter(Boolean).join(" · ");
  return (
    <li className="min-w-0 text-[#2A2622]">
      <p className="break-words text-sm leading-5 text-[#6E655F]">{result.testName}</p>
      {result.unverified && <p className="mt-1 text-xs text-amber-800">Auto-extracted · not clinically verified</p>}
      {result.dateIsUpload && <p className="mt-1 text-xs text-amber-800">Report date unreadable; dated by upload.</p>}
      <div className="mt-1"><ResultValue result={result} /></div>
      <RangeScale result={result} />
      {extra && <p className="mt-2 text-xs leading-5 text-[#6E655F]">{extra}</p>}
    </li>
  );
}

export function PreVisitInvestigations({ investigations, ready, emptyMessage, unavailableMessage = "Investigation records are loading or unavailable.", onViewHistory, reports }: {
  investigations: PreVisitInvestigation[];
  ready: boolean;
  emptyMessage: string;
  unavailableMessage?: string;
  onViewHistory?: () => void;
  reports?: React.ReactNode;
}) {
  const [category, setCategory] = useState<string | null>(null);
  const categories = [...new Set(investigations.map((result) => result.category?.trim()).filter((value): value is string => !!value))];
  const selected = category && categories.includes(category) ? category : null;
  const visible = selected ? investigations.filter((result) => result.category?.trim() === selected) : investigations;
  const flagged = visible.filter((result) => isFlaggedInvestigation(result.status));
  const normal = visible.filter((result) => isNormal(result.status));
  const other = visible.filter((result) => !isFlaggedInvestigation(result.status) && !isNormal(result.status));
  const commonDate = visible[0]?.date && visible.every((result) => result.date === visible[0].date) ? visible[0].date : "";

  return (
    <section className="min-w-0 rounded-[28px] border border-[#EDE6D8] bg-[#FEFAF6] px-5 py-5 text-[#2A2622] sm:px-8 sm:py-7" style={{ fontFamily: "'Figtree', system-ui, sans-serif" }}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-[26px] font-semibold leading-8 [font-family:inherit]">Last investigations</h3>
        {onViewHistory && <Button variant="link" size="sm" className="h-auto p-0 text-[15px] font-semibold text-[#7A4A6B]" onClick={onViewHistory}>All results →</Button>}
      </div>
      {investigations.length ? (
        <div className="mt-6 space-y-4">
          <p className="text-base leading-6 text-[#6E655F]">
            {commonDate && <>{dateLabel(commonDate)} · </>}{visible.length} recent result{visible.length === 1 ? "" : "s"}
            {flagged.length > 0 && <> · <span className="font-semibold text-[#974946]">{flagged.length} with recorded flag{flagged.length === 1 ? "" : "s"}</span></>}
          </p>
          {!ready && <p className="text-sm text-[#6E655F]">Records are loading or unavailable; results may be incomplete.</p>}
          {categories.length > 0 && <div role="group" aria-label="Filter recent results by recorded category" className="flex flex-wrap gap-2">
            <button type="button" aria-pressed={!selected} onClick={() => setCategory(null)} className={`min-h-11 rounded-full border px-5 text-sm font-semibold ${!selected ? "border-[#7A4A6B] bg-[#F4E8EE] text-[#6A3B5C]" : "border-[#E6DCCF] text-[#514843] hover:bg-[#F4E8EE]"}`}>All · {investigations.length}</button>
            {categories.map((name) => <button key={name} type="button" aria-pressed={selected === name} onClick={() => setCategory(name)} className={`min-h-11 rounded-full border px-5 text-sm font-semibold ${selected === name ? "border-[#7A4A6B] bg-[#F4E8EE] text-[#6A3B5C]" : "border-[#E6DCCF] text-[#514843] hover:bg-[#F4E8EE]"}`}>{name} · {investigations.filter((result) => result.category?.trim() === name).length}</button>)}
          </div>}
          {flagged.length > 0 && <ul className="grid gap-3 sm:grid-cols-2" data-testid="pre-visit-investigations">
            {flagged.map((result, index) => <FlaggedResult key={result.id} result={result} featured={index === 0} showDate={!commonDate} />)}
          </ul>}
          {normal.length > 0 && <div className="border-t border-dashed border-[#E0D4C6] pt-3">
            <h4 className="text-xs font-bold uppercase tracking-[0.12em] text-[#6E655F] [font-family:inherit]">Recorded as normal</h4>
            <ul className="mt-3 grid gap-5 sm:grid-cols-3">{normal.map((result) => <OtherResult key={result.id} result={result} showDate={!commonDate} showStatus={false} />)}</ul>
          </div>}
          {other.length > 0 && <div className="border-t border-dashed border-[#E0D4C6] pt-3">
            <h4 className="text-xs font-bold uppercase tracking-[0.12em] text-[#6E655F] [font-family:inherit]">Other results</h4>
            <ul className="mt-3 grid gap-5 sm:grid-cols-3">{other.map((result) => <OtherResult key={result.id} result={result} showDate={!commonDate} showStatus />)}</ul>
          </div>}
          {visible.some(referenceScale) && <p className="flex items-center gap-2 text-xs leading-5 text-[#6E655F]"><span aria-hidden="true" className="h-2 w-8 rounded-full bg-[#E1CCD9]" />Recorded reference range · dot shows result position</p>}
        </div>
      ) : <p className="mt-4 text-sm leading-5 text-saivie-plum/70">{ready ? emptyMessage : unavailableMessage}</p>}
      {reports && <div className="mt-5 border-t border-[#E0D4C6] pt-4">{reports}</div>}
    </section>
  );
}
