import { useState } from "react";
import { Plus, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  readTerminationSop,
  saveTerminationSop,
  terminationRoutes,
  type TerminationMedicine,
} from "@/lib/terminationMedicineSop";

export function TerminationMedicineSopSettings() {
  const [initial] = useState(readTerminationSop);
  const [medicines, setMedicines] = useState<TerminationMedicine[]>(initial.medicines);
  const [advice, setAdvice] = useState(initial.advice.join("\n"));
  const [warningSigns, setWarningSigns] = useState(initial.warningSigns.join("\n"));
  const [consentNote, setConsentNote] = useState(initial.consentNote);
  const [saved, setSaved] = useState("");

  const update = (index: number, patch: Partial<TerminationMedicine>) => {
    setSaved("");
    setMedicines((current) => current.map((item, i) => i === index ? { ...item, ...patch } : item));
  };

  return (
    <div className="space-y-4" data-testid="termination-medicine-sop-settings">
      <Card className="border-saivie-border shadow-sm">
        <CardHeader>
          <CardTitle className="text-base font-bold text-saivie-plum">Termination medicine SOP</CardTitle>
          <p className="mt-1 text-sm text-saivie-plum">
            Your clinic's medical-termination protocol, starting with the Mifegest kit. Add the route, timing and description for each medicine. These medicines appear as options on the termination plan for the doctor to choose; nothing is pre-selected and the app does not set doses.
          </p>
        </CardHeader>
      </Card>

      {medicines.length === 0 && (
        <p className="rounded-lg border border-dashed border-saivie-border p-4 text-sm text-saivie-plum">
          No medicines yet. Add each dose separately, for example one entry per timed dose of a kit.
        </p>
      )}

      {medicines.map((item, index) => (
        <Card key={item.key} className="border-saivie-border shadow-sm">
          <CardContent className="grid gap-3 p-4 sm:grid-cols-2">
            <div className="space-y-1">
              <Label>Used as</Label>
              <select value={item.category} onChange={(event) => update(index, { category: event.target.value as TerminationMedicine["category"] })}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                <option value="kit">Kit schedule (medical method)</option>
                <option value="supportive">Supportive tablet</option>
              </select>
            </div>
            <div className="space-y-1">
              <Label>Medicine</Label>
              <Input value={item.name} onChange={(event) => update(index, { name: event.target.value })} />
            </div>
            <div className="space-y-1">
              <Label>Dose</Label>
              <Input value={item.dose} onChange={(event) => update(index, { dose: event.target.value })} />
            </div>
            <div className="space-y-1">
              <Label>Route</Label>
              <select value={item.route} onChange={(event) => update(index, { route: event.target.value })}
                className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm">
                <option value="">Select route</option>
                {terminationRoutes.map((route) => <option key={route} value={route}>{route}</option>)}
              </select>
            </div>
            <div className="space-y-1">
              <Label>When to take it</Label>
              <Input value={item.timing} placeholder="e.g. Day 1 evening, or 24 to 48 hours later"
                onChange={(event) => update(index, { timing: event.target.value })} />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Description for the patient and doctor</Label>
              <Textarea value={item.description} className="min-h-20"
                onChange={(event) => update(index, { description: event.target.value })} />
            </div>
            <div className="flex justify-end sm:col-span-2">
              <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${item.name || "medicine"}`}
                onClick={() => { setSaved(""); setMedicines((current) => current.filter((_, i) => i !== index)); }}>
                <Trash2 className="h-4 w-4 text-rose-600" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}

      <Card className="border-saivie-border shadow-sm">
        <CardContent className="space-y-1 p-4">
          <Label htmlFor="termination-sop-consent">Consent note added to the visit note when she chooses to end the pregnancy</Label>
          <Textarea id="termination-sop-consent" value={consentNote} className="min-h-24"
            onChange={(event) => { setSaved(""); setConsentNote(event.target.value); }} />
        </CardContent>
      </Card>

      <Card className="border-saivie-border shadow-sm">
        <CardContent className="space-y-1 p-4">
          <Label htmlFor="termination-sop-warnings">Warning signs printed on her card (go to hospital straight away if), one per line</Label>
          <Textarea id="termination-sop-warnings" value={warningSigns} className="min-h-24"
            onChange={(event) => { setSaved(""); setWarningSigns(event.target.value); }} />
        </CardContent>
      </Card>

      <Card className="border-saivie-border shadow-sm">
        <CardContent className="space-y-1 p-4">
          <Label htmlFor="termination-sop-advice">Standard advice and safety lines, one per line</Label>
          <Textarea id="termination-sop-advice" value={advice} className="min-h-24"
            onChange={(event) => { setSaved(""); setAdvice(event.target.value); }} />
        </CardContent>
      </Card>

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" onClick={() => {
          setSaved("");
          setMedicines((current) => [...current, { key: `medicine-${Date.now()}`, category: "kit", name: "", dose: "", route: "", timing: "", description: "" }]);
        }}><Plus className="mr-1 h-4 w-4" />Add medicine</Button>
        <Button type="button" onClick={() => {
          saveTerminationSop({ medicines, advice: advice.split("\n"), warningSigns: warningSigns.split("\n"), consentNote });
          setSaved("Termination medicine SOP saved on this device.");
        }}><Save className="mr-1 h-4 w-4" />Save SOP</Button>
        {saved && <p role="status" className="text-sm text-emerald-700">{saved}</p>}
      </div>
    </div>
  );
}
