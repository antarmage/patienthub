import React from "react";
import { exactLabNumber } from "@/lib/labReading";
import { Button } from "@/components/ui/button";
import { PreVisitSummaryCard } from "./PreVisitSummaryCard";

export type PreVisitInvestigation = {
  id: string;
  testName: string;
  date: string;
  value: string;
  numericValue?: number | null;
  status?: string;
  referenceRange?: string;
};

export function isFlaggedInvestigation(status?: string) {
  return /^(low|high|abnormal|critical|l|h)$/i.test(status?.trim() || "");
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

function ResultCard({ result, featured }: { result: PreVisitInvestigation; featured: boolean }) {
  const flagged = isFlaggedInvestigation(result.status);
  const high = /^(high|h)$/i.test(result.status?.trim() || "");
  const scale = referenceScale(result);
  const color = flagged
    ? high ? "border-[#EBCF94] bg-[#FFF8EA] text-[#7A4700]" : "border-[#EFC7BF] bg-[#F8E6E1] text-[#974946]"
    : "border-[#EDE6D8] bg-[#FEFAF6] text-[#2A2622]";

  return (
    <li className={`min-w-0 rounded-2xl border p-4 ${color} ${featured ? "sm:col-span-2" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-1">
        <div className="min-w-0">
          <p className="break-words text-base font-semibold leading-6 text-[#2A2622]">{result.testName}</p>
          <p className="mt-0.5 text-xs text-[#6E655F]">{result.date || "Date not recorded"}</p>
        </div>
        {result.status && <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${flagged ? high ? "bg-[#8A5600] text-white" : "bg-[#974946] text-white" : "bg-[#F1E9E1] text-[#514843]"}`}>{result.status}</span>}
      </div>
      <p className={`${featured ? "text-2xl" : "text-xl"} mt-2 break-words font-semibold tabular-nums`}>{result.value}</p>
      {scale && (
        <div className="mt-3" role="img" aria-label={`Result ${result.value}; reference range ${result.referenceRange}${scale.outsideScale ? "; marker at the edge of the displayed scale" : ""}`}>
          <div className="relative h-2 rounded-full bg-[#EDE5D8]" aria-hidden="true">
            <div className="absolute inset-y-0 left-1/4 w-1/2 bg-[#E1CCD9]" />
            <span className="absolute top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-[#7A4A6B] shadow-sm" style={{ left: `${scale.position}%` }} />
          </div>
          <div className="relative mt-2 h-4 text-xs tabular-nums text-[#6E655F]" aria-hidden="true">
            <span className="absolute left-1/4 -translate-x-1/2">{scale.lower}</span>
            <span className="absolute left-3/4 -translate-x-1/2">{scale.upper}</span>
          </div>
        </div>
      )}
      {result.referenceRange && <p className="mt-2 text-xs leading-5 text-[#6E655F]">Reference range: {result.referenceRange}</p>}
      {scale?.outsideScale && <p className="text-xs leading-5 text-[#6E655F]">Marker is at the edge of the displayed scale.</p>}
    </li>
  );
}

export function PreVisitInvestigations({ investigations, ready, emptyMessage, unavailableMessage = "Investigation records are loading or unavailable.", onViewHistory }: {
  investigations: PreVisitInvestigation[];
  ready: boolean;
  emptyMessage: string;
  unavailableMessage?: string;
  onViewHistory?: () => void;
}) {
  const flagged = investigations.filter((result) => isFlaggedInvestigation(result.status));
  const other = investigations.filter((result) => !isFlaggedInvestigation(result.status));
  const ordered = [...flagged, ...other];

  return (
    <PreVisitSummaryCard title="Last investigations" action={onViewHistory && (
      <Button variant="link" size="sm" className="h-auto p-0 text-[15px] font-semibold text-[#7A4A6B]" onClick={onViewHistory}>All results →</Button>
    )}>
      {investigations.length ? (
        <>
          <p className="text-sm leading-5 text-[#6E655F]">
            {investigations.length} recent result{investigations.length === 1 ? "" : "s"}
            {flagged.length > 0 && <> · <span className="font-semibold text-[#974946]">{flagged.length} with recorded flag{flagged.length === 1 ? "" : "s"}</span></>}
          </p>
          {!ready && <p className="text-sm text-[#6E655F]">Records are loading or unavailable; results may be incomplete.</p>}
          <ul className="grid gap-3 sm:grid-cols-2" data-testid="pre-visit-investigations">
            {ordered.map((result, index) => <ResultCard key={result.id} result={result} featured={flagged.length > 0 && index === 0} />)}
          </ul>
          {investigations.some(referenceScale) && <p className="text-xs leading-5 text-[#6E655F]">Shaded band: recorded reference range · dot: result position</p>}
        </>
      ) : <p className="text-sm leading-5 text-saivie-plum/70">{ready ? emptyMessage : unavailableMessage}</p>}
    </PreVisitSummaryCard>
  );
}
