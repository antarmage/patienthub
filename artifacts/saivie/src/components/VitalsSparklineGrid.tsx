import React from "react";

export interface VitalsData {
  bp?: string | null;
  pulse?: number | string | null;
  temp?: number | string | null;
  temperature?: number | string | null;
  spo2?: number | string | null;
  weight?: number | string | null;
  height?: number | string | null;
  recordedAt?: string;
}

export interface BpLogItem {
  id?: number;
  systolic: number;
  diastolic: number;
  pulse?: number | null;
  date?: string;
}

interface VitalsSparklineGridProps {
  vitals?: VitalsData | null;
  className?: string;
}

const valueOrDash = (...values: (number | string | null | undefined)[]) => {
  const value = values.find((candidate) => candidate !== null && candidate !== undefined && String(candidate).trim());
  return value === undefined ? "—" : String(value).trim();
};

export const VitalsSparklineGrid: React.FC<VitalsSparklineGridProps> = ({
  vitals,
  className = "",
}) => {
  const cards = [
    { label: "Blood pressure", value: valueOrDash(vitals?.bp), unit: "mmHg", stackedUnit: true },
    { label: "Heart rate", value: valueOrDash(vitals?.pulse), unit: "BPM" },
    { label: "Weight", value: valueOrDash(vitals?.weight), unit: "kg" },
    { label: "Temperature", value: valueOrDash(vitals?.temp, vitals?.temperature), unit: "°C" },
  ];

  return (
    <section
      className={`rounded-[20px] bg-[#FEFAF6] p-[18px] ${className}`}
      aria-labelledby="check-in-vitals-heading"
      data-testid="summary-check-in-vitals"
    >
      <h2
        id="check-in-vitals-heading"
        className="text-[12px] font-semibold tracking-[0.14em] text-[#7A4A6B]"
      >
        CHECK-IN VITALS
      </h2>
      <dl className="mt-[14px] grid grid-cols-2 gap-[10px]">
        {cards.map(({ label, value, unit, stackedUnit }) => (
          <div
            key={label}
            className="flex min-w-0 flex-col gap-[2px] rounded-[14px] border border-[#EDE6D8] bg-[#F9F5E7] px-[14px] py-3"
          >
            <dt className="text-[13px] text-[#6E655F]">{label}</dt>
            <dd className="text-[18px] font-semibold leading-6 text-[#2A2622]">
              {value}
              {stackedUnit ? (
                <span className="block text-[12px] font-medium leading-5 text-[#6E655F]">{unit}</span>
              ) : (
                <span className="ml-1 text-[12px] font-medium text-[#6E655F]">{unit}</span>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
};
