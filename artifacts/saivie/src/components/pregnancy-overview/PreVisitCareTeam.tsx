import React from "react";
import { Button } from "@/components/ui/button";
import { PreVisitSummaryCard } from "./PreVisitSummaryCard";
import type { PregnancyPriorityItem } from "./PregnancyPreVisit";

export function PreVisitCareTeam({
  missingCount,
  pending,
  canAssign,
  checkInItems,
  priorityItems,
  onAssign,
  onSendCheckIn,
  onOpenIntake,
}: {
  missingCount: number;
  pending: boolean;
  canAssign: boolean;
  checkInItems: string[];
  priorityItems: PregnancyPriorityItem[];
  onAssign: (item: PregnancyPriorityItem) => void;
  onSendCheckIn: () => void;
  onOpenIntake?: () => void;
}) {
  return (
    <PreVisitSummaryCard
      title="Care team"
      action={
        <span className="text-sm font-semibold text-[#9A5A00]">
          {missingCount ? `${missingCount} open` : "Up to date"}
        </span>
      }
    >
      <p className="text-sm leading-5 text-saivie-plum/70">
        Pre-visit tasks handled before you walk in.
      </p>
      {onOpenIntake && (
        <Button
          variant="outline"
          className="h-9 rounded-lg border-saivie-border px-3 text-xs font-semibold text-[#6E415F] hover:bg-[#F4E9EF]"
          onClick={onOpenIntake}
        >
          Update intake details
        </Button>
      )}
      {checkInItems.length > 0 && (
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-saivie-plum/70">
            To collect
          </p>
          <ul className="mt-2 flex flex-wrap gap-2">
            {checkInItems.map((item) => (
              <li
                key={item}
                className="rounded-full border border-saivie-border bg-[#F8F3E4] px-2.5 py-1 text-[11px] text-saivie-plum"
              >
                {item}
              </li>
            ))}
          </ul>
          <Button
            className="mt-2 h-9 rounded-xl bg-[#21241F] px-4 text-xs font-semibold text-white hover:bg-[#3C3F3A]"
            disabled={!canAssign || pending}
            onClick={onSendCheckIn}
          >
            {pending ? "Sending request…" : "Send check-in request"}
          </Button>
        </div>
      )}
      {priorityItems.length ? (
        <ul className="divide-y divide-[#EDE6D8]">
          {priorityItems.map((item) => (
            <li
              key={item.label}
              className="flex flex-wrap items-center justify-between gap-3 py-3"
            >
              <span className="min-w-0 flex-1 text-sm leading-5 text-saivie-plum">
                {item.label}
              </span>
              {canAssign && item.action && (
                <Button
                  variant="link"
                  size="sm"
                  className="h-auto p-0 text-sm font-semibold text-[#6E415F]"
                  disabled={pending}
                  onClick={() => onAssign(item)}
                >
                  {pending ? "Assigning…" : item.button || "Assign to reception"}
                </Button>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="flex items-center gap-2 border-t border-saivie-border py-3 text-sm font-semibold text-[#176B4B]">
          <span aria-hidden="true">✓</span>
          No outstanding care-team tasks are recorded.
        </p>
      )}
      {!canAssign && !onOpenIntake && (
        <p className="text-xs leading-[18px] text-saivie-plum/70">
          This view is read-only. Patient details are not entered by the
          clinician here.
        </p>
      )}
    </PreVisitSummaryCard>
  );
}
