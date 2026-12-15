import { useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { authenticatedFetch, readApiResponse } from "@/lib/authenticatedFetch";

export function ReportReadingButton({ patientId }: { patientId: number; patientName: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const queryClient = useQueryClient();
  async function refresh() {
    setBusy(true);
    setError("");
    try {
      await readApiResponse(await authenticatedFetch(`/api/patients/${patientId}/extract-lab-results`, {
        method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ retry: true }),
      }));
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: [`/api/patients/${patientId}/documents`] }),
        queryClient.invalidateQueries({ queryKey: [`/api/patients/${patientId}/lab-results`] }),
        queryClient.invalidateQueries({ queryKey: [`/api/patients/${patientId}/pregnancy-episodes`] }),
        queryClient.invalidateQueries({ queryKey: ["/api/patients", patientId, "pregnancy-episodes"] }),
      ]);
    } catch (issue) {
      setError(issue instanceof Error ? issue.message : "Could not refresh report imports.");
    } finally { setBusy(false); }
  }
  return <div className="space-y-1">
    <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void refresh()} data-testid="button-read-reports-investigation">
      <RefreshCw className={`mr-1 h-3 w-3 ${busy ? "animate-spin" : ""}`} />{busy ? "Refreshing..." : "Refresh / retry imports"}
    </Button>
    {error && <p role="alert" className="max-w-sm text-xs text-rose-700">{error}</p>}
  </div>;
}
