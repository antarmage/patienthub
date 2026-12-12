import React from "react";
import { useQuery } from "@tanstack/react-query";
import { Dna, ExternalLink, Stethoscope } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { authenticatedFetch } from "@/lib/authenticatedFetch";

interface HealthRisk {
  name?: string;
  description?: string;
  risk?: string;
}

interface PharmacogenomicFlag {
  drug?: string;
  response?: string;
  gene?: string;
  recommendation?: string;
}

interface Predisposition {
  name?: string;
  gene?: string;
  description?: string;
  likelihood?: string;
}

export interface GenomeResults {
  snpCount?: number;
  fileName?: string;
  healthRisks?: HealthRisk[];
  pharmacogenomics?: PharmacogenomicFlag[];
  predispositions?: Predisposition[];
}

function useGenomeResults(patientId: number) {
  return useQuery<GenomeResults | null>({
    queryKey: ["/api/genome/results/patient", patientId],
    queryFn: async () => {
      const res = await authenticatedFetch("/api/genome/results/patient", {
        headers: { "X-Patient-Id": String(patientId) },
      });
      if (!res.ok) return null;
      return res.json();
    },
    staleTime: 5 * 60 * 1000,
    retry: false,
  });
}

export function PostOpDetailedView({ patientName }: { patientName: string }) {
  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-lg font-bold text-saivie-plum">Post-Op Observations</h2>
          <p className="text-sm text-saivie-plum mt-0.5">{patientName} — nursing ward record</p>
        </div>
        <a
          href="/recover/"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 text-sm font-semibold text-sky-700 bg-sky-50 border border-sky-200 px-4 py-2 rounded-xl hover:bg-sky-100 transition-colors"
        >
          <ExternalLink className="w-4 h-4" /> Open SaivieRecover
        </a>
      </div>

      <Card className="shadow-sm border-saivie-border">
        <CardContent className="p-10 text-center">
          <div className="w-16 h-16 bg-sky-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
            <Stethoscope className="w-8 h-8 text-sky-400" />
          </div>
          <p className="text-saivie-plum font-semibold text-base mb-2">Post-op data lives in SaivieRecover</p>
          <p className="text-saivie-plum text-sm mb-6 max-w-sm mx-auto">
            Post-operative observations are recorded by nursing staff on the dedicated ward tablet. Open SaivieRecover to view vitals, pain scores, and wound assessments for {patientName}.
          </p>
          <a
            href="/recover/"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 text-sm font-semibold text-white bg-sky-600 hover:bg-sky-700 px-6 py-3 rounded-xl transition-colors shadow-sm"
          >
            <ExternalLink className="w-4 h-4" /> Open SaivieRecover Tablet App
          </a>
        </CardContent>
      </Card>
    </div>
  );
}

export function GenomeInsightsBadge({ patientId }: { patientId: number }) {
  const { data } = useGenomeResults(patientId);
  if (!data) return null;
  return (
    <Badge
      variant="outline"
      className="text-[10px] h-[18px] border-yellow-400 text-yellow-700 bg-yellow-50 font-semibold px-1.5 flex items-center gap-1"
    >
      <Dna className="w-2.5 h-2.5" /> Genome Insights
    </Badge>
  );
}

export function GenomeInsightsPanelView({ data, patientName }: { data: GenomeResults; patientName: string }) {
  const riskBadge = (risk?: string) => {
    if (risk === "high") return "bg-red-100 text-red-700";
    if (risk === "moderate") return "bg-amber-100 text-amber-700";
    return "bg-emerald-100 text-emerald-700";
  };
  const likeliBadge = (likelihood?: string) => {
    if (likelihood === "elevated") return "bg-rose-100 text-rose-700";
    if (likelihood === "reduced") return "bg-emerald-100 text-emerald-700";
    return "bg-saivie-sage text-saivie-plum";
  };
  const pgxBadge = (response?: string) => {
    if (response === "poor") return "bg-red-100 text-red-700";
    if (response === "sensitive") return "bg-orange-100 text-orange-700";
    if (response === "rapid") return "bg-blue-100 text-blue-700";
    return "bg-saivie-sage text-saivie-plum";
  };

  const healthRisks = data.healthRisks ?? [];
  const pharmacogenomics = data.pharmacogenomics ?? [];
  const predispositions = data.predispositions ?? [];
  const highRisks = healthRisks.filter((risk) => risk.risk === "high");

  return (
    <div className="max-w-4xl mx-auto space-y-5">
      <Card className="shadow-sm border-yellow-200 bg-gradient-to-r from-yellow-50 to-amber-50">
        <CardContent className="py-4 px-5">
          <div className="flex items-center justify-between flex-wrap gap-3">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-yellow-100 flex items-center justify-center">
                <Dna className="w-5 h-5 text-yellow-700" />
              </div>
              <div>
                <p className="text-sm font-bold text-saivie-plum">Genome Analysis on File</p>
                <p className="text-xs text-saivie-plum">{(data.snpCount ?? 0).toLocaleString()} SNPs analysed · {data.fileName}</p>
              </div>
            </div>
            <div className="flex items-center gap-4 text-center">
              <div><p className="text-lg font-bold text-red-600">{highRisks.length}</p><p className="text-[10px] text-saivie-plum uppercase tracking-wide">High Risks</p></div>
              <div><p className="text-lg font-bold text-saivie-teal">{pharmacogenomics.filter((flag) => flag.response !== "normal").length}</p><p className="text-[10px] text-saivie-plum uppercase tracking-wide">Drug Flags</p></div>
              <div><p className="text-lg font-bold text-saivie-plum">{predispositions.length}</p><p className="text-[10px] text-saivie-plum uppercase tracking-wide">Predispositions</p></div>
            </div>
          </div>
        </CardContent>
      </Card>

      {healthRisks.length > 0 && (
        <Card className="shadow-sm border-saivie-border">
          <CardHeader className="py-3 px-4 border-b border-saivie-border bg-saivie-surface-muted/50">
            <CardTitle className="text-xs font-bold text-saivie-plum uppercase tracking-wide">Health Risks</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {healthRisks.map((risk, index) => (
              <div key={`${risk.name ?? "risk"}-${index}`} className="flex items-start justify-between px-4 py-3 border-b border-saivie-border last:border-0 gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-saivie-plum">{risk.name}</p>
                  <p className="text-xs text-saivie-plum mt-0.5 line-clamp-2">{risk.description}</p>
                </div>
                <Badge className={`shrink-0 text-[10px] border-none font-semibold ${riskBadge(risk.risk)}`}>{risk.risk?.toUpperCase()}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {pharmacogenomics.length > 0 && (
        <Card className="shadow-sm border-saivie-border">
          <CardHeader className="py-3 px-4 border-b border-saivie-border bg-saivie-surface-muted/50">
            <CardTitle className="text-xs font-bold text-saivie-plum uppercase tracking-wide">Pharmacogenomic Flags</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {pharmacogenomics.map((flag, index) => (
              <div key={`${flag.drug ?? "drug"}-${index}`} className="px-4 py-3 border-b border-saivie-border last:border-0">
                <div className="flex items-center justify-between gap-2 mb-1">
                  <p className="text-sm font-semibold text-saivie-plum">{flag.drug}</p>
                  <Badge className={`shrink-0 text-[10px] border-none font-semibold ${pgxBadge(flag.response)}`}>{flag.response?.toUpperCase()}</Badge>
                </div>
                <p className="text-[11px] font-mono text-blue-600 mb-1">Gene: {flag.gene}</p>
                <p className="text-xs text-saivie-plum italic">{flag.recommendation}</p>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      {predispositions.length > 0 && (
        <Card className="shadow-sm border-saivie-border">
          <CardHeader className="py-3 px-4 border-b border-saivie-border bg-saivie-surface-muted/50">
            <CardTitle className="text-xs font-bold text-saivie-plum uppercase tracking-wide">Predispositions</CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {predispositions.map((predisposition, index) => (
              <div key={`${predisposition.name ?? "predisposition"}-${index}`} className="flex items-start justify-between px-4 py-3 border-b border-saivie-border last:border-0 gap-3">
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-saivie-plum">{predisposition.name}</p>
                  <p className="text-[11px] font-mono text-blue-600">{predisposition.gene}</p>
                  <p className="text-xs text-saivie-plum mt-0.5 line-clamp-2">{predisposition.description}</p>
                </div>
                <Badge className={`shrink-0 text-[10px] border-none font-semibold ${likeliBadge(predisposition.likelihood)}`}>{predisposition.likelihood?.toUpperCase()}</Badge>
              </div>
            ))}
          </CardContent>
        </Card>
      )}

      <p className="text-[10px] text-saivie-plum text-center pb-2">For informational purposes only. Not a substitute for clinical judgement.</p>
    </div>
  );
}

export function GenomeInsightsPanel({ patientId, patientName }: { patientId: number; patientName: string }) {
  const { data, isLoading } = useGenomeResults(patientId);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-16 text-saivie-plum" role="status">
        <div className="text-center space-y-2">
          <Dna className="w-8 h-8 mx-auto animate-pulse text-yellow-500" />
          <p className="text-sm">Loading genome data…</p>
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex items-center justify-center py-16 text-saivie-plum">
        <div className="text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-saivie-sage flex items-center justify-center mx-auto">
            <Dna className="w-7 h-7 text-saivie-plum" />
          </div>
          <p className="text-sm font-medium text-saivie-plum">No genome data on file</p>
          <p className="text-xs text-saivie-plum max-w-xs">{patientName} has not yet uploaded a genome file through the SaivieGene app.</p>
        </div>
      </div>
    );
  }

  return <GenomeInsightsPanelView data={data} patientName={patientName} />;
}
