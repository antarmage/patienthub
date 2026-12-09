import { useQuery } from "@tanstack/react-query";
import { z } from "zod";
import { authenticatedFetch } from "@/lib/authenticatedFetch";
import { indiaToday } from "@/lib/pregnancyOverview";
import { recordedCycleHistory } from "@/lib/pcosCycleHistory";

const responseSchema = z.object({ periodStarts: z.array(z.string()) });

export function PcosCycleHistory({ patientId, lmp, typicalCycle, regularity }: {
  patientId: number;
  lmp: string;
  typicalCycle: string;
  regularity: string;
}) {
  const asOf = indiaToday();
  const query = useQuery({
    queryKey: ["pcos-period-starts", patientId, asOf],
    queryFn: async () => {
      const response = await authenticatedFetch(`/api/recommendations/patients/${patientId}/period-starts?asOf=${asOf}`);
      if (!response.ok) throw new Error(`Cycle history request failed (${response.status})`);
      return responseSchema.parse(await response.json()).periodStarts;
    },
    retry: false,
  });
  const { cycles, currentDays } = recordedCycleHistory(query.data ?? [], asOf, lmp);
  const maxDays = Math.max(60, ...cycles.map((cycle) => cycle.days), currentDays ?? 0);
  const scale = 120 / maxDays;

  return (
    <section className="order-first flex min-w-0 flex-col rounded-[22px] border border-[#EDE6D8] bg-[#FEFAF6] px-4 py-3" data-testid="consultation-pcos-cycle-history">
      <h3 className="text-[15px] font-semibold text-[#6E655F]">Cycle length · days between periods</h3>
      {query.isLoading && <p role="status" className="my-4 text-sm text-[#6E655F]">Loading recorded cycle history…</p>}
      {query.isError && <p role="alert" className="my-4 text-sm text-[#974946]">
        Cycle history could not be loaded or is not enabled. <button type="button" className="underline" onClick={() => void query.refetch()}>Retry</button>
      </p>}
      {!query.isLoading && (cycles.length > 0 || currentDays !== null) && (
        <div className="relative mt-2 flex min-h-[170px] items-end justify-around gap-1 pb-6 pt-5" aria-label="Recorded cycle lengths">
          <div className="absolute left-0 right-0 border-t border-dashed border-[#A89F92]" style={{ bottom: 24 + 35 * scale }} />
          <span className="absolute right-0 bg-[#FEFAF6] text-xs text-[#6E655F]" style={{ bottom: 27 + 35 * scale }}>35 days</span>
          {cycles.map((cycle) => (
            <div key={cycle.start} className="relative z-10 flex min-w-0 flex-1 flex-col items-center gap-1">
              <span className="text-[13px] font-semibold">{cycle.days}</span>
              <div className="w-full max-w-[44px] rounded-t-[10px] rounded-b-[4px] bg-[#7A4A6B]" style={{ height: Math.max(2, cycle.days * scale) }} />
              <span className="absolute top-full mt-1 text-[13px] text-[#6E655F]">{new Date(`${cycle.start}T00:00:00Z`).toLocaleDateString("en-IN", { month: "short", timeZone: "UTC" })}</span>
            </div>
          ))}
          {currentDays !== null && <div className="relative z-10 flex min-w-0 flex-1 flex-col items-center gap-1">
            <span className="text-[13px] font-semibold">{currentDays}+</span>
            <div className="w-full max-w-[44px] rounded-t-[10px] rounded-b-[4px] border-[1.5px] border-dashed border-[#7A4A6B]" style={{ height: Math.max(2, currentDays * scale) }} />
            <span className="absolute top-full mt-1 text-[13px] text-[#6E655F]">Now</span>
          </div>}
        </div>
      )}
      {!query.isLoading && !query.isError && cycles.length === 0 && <p className="mt-2 text-sm text-[#6E655F]">No completed cycles recorded.</p>}
      {currentDays !== null && <p className="mt-2 text-sm text-[#6E655F]">Current cycle: {currentDays} days since the latest recorded period start; still in progress.</p>}
      <p className="mt-2 text-xs text-[#6E655F]">Typical cycle: {typicalCycle === "Not recorded" ? typicalCycle : `${typicalCycle} days`} · Regularity: {regularity}. Confirm with the patient.</p>
    </section>
  );
}
