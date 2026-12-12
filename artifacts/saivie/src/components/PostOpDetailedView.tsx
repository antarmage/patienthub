import React from "react";
import { ExternalLink, Stethoscope } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";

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
