import React, { useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { NoRecordsIllustration } from "@/components/NoRecordsIllustration";

type ActionItem = {
  label: string;
  button?: string;
  action?: () => void;
};

export function NoRecordMatching({
  title,
  description,
  actionItems,
  pending = false,
}: {
  title: string;
  description: string;
  actionItems: ActionItem[];
  pending?: boolean;
}) {
  const [showActionItems, setShowActionItems] = useState(false);
  const actionItemsId = useId();

  return (
    <section
      className="rounded-2xl border border-dashed border-saivie-border bg-saivie-ivory/50 px-5 py-7 text-center"
      aria-label={title}
    >
      <NoRecordsIllustration decorative className="max-w-52" />
      <h3 className="mt-3 font-serif text-lg font-semibold">{title}</h3>
      <p className="mx-auto mt-2 max-w-xl text-sm text-muted-foreground">
        {description}
      </p>
      <Button
        className="mt-4"
        variant="outline"
        aria-expanded={showActionItems}
        aria-controls={actionItemsId}
        onClick={() => setShowActionItems((shown) => !shown)}
      >
        {showActionItems ? "Hide action items" : "Action items"}
        {actionItems.length > 0 ? ` (${actionItems.length})` : ""}
      </Button>
      {showActionItems && (
        <ul
          id={actionItemsId}
          className="mx-auto mt-4 max-w-xl space-y-2 text-left"
        >
          {actionItems.length ? (
            actionItems.map((item) => (
              <li
                key={item.label}
                className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-saivie-border bg-white px-3 py-2.5"
              >
                <span className="min-w-0 flex-1 text-sm">{item.label}</span>
                {item.action && (
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={pending}
                    onClick={item.action}
                  >
                    {pending ? "Assigning…" : item.button || "Review"}
                  </Button>
                )}
              </li>
            ))
          ) : (
            <li className="rounded-xl border border-saivie-border bg-white px-3 py-2.5 text-sm text-muted-foreground">
              No action items are available.
            </li>
          )}
        </ul>
      )}
    </section>
  );
}
