import React from "react";

export function PreVisitSummaryCard({
  title,
  action,
  children,
}: {
  title: string;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <section className="flex min-w-0 flex-col gap-3 rounded-[28px] border border-[#EDE6D8] bg-[#FEFAF6] px-5 py-5 text-[#2A2622] shadow-[0_8px_24px_rgba(65,38,55,0.05)] sm:px-7 sm:py-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-[22px] font-medium leading-8 text-[#2A2622]">
          {title}
        </h3>
        {action}
      </div>
      {children}
    </section>
  );
}
