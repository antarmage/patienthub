import { useState } from "react";
import { Plus, RotateCcw, Save, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  defaultPregnancyInvestigationSop,
  readPregnancyInvestigationSop,
  savePregnancyInvestigationSop,
  type PregnancyInvestigationRule,
} from "@/lib/pregnancyInvestigationSop";

export function PregnancyInvestigationSopSettings() {
  const [rules, setRules] = useState<PregnancyInvestigationRule[]>(readPregnancyInvestigationSop);
  const [saved, setSaved] = useState("");
  const [error, setError] = useState("");

  const updateRule = (index: number, patch: Partial<PregnancyInvestigationRule>) =>
    setRules((current) => current.map((rule, i) => i === index ? { ...rule, ...patch } : rule));

  const save = () => {
    if (rules.some((rule) => !rule.label.trim() || rule.startWeek < 1 || rule.endWeek < rule.startWeek || rule.tests.some((test) => !test.trim()))) {
      setError("Complete every rule and ensure the end week is after the start week.");
      return;
    }
    savePregnancyInvestigationSop(rules);
    setError("");
    setSaved("Pregnancy investigation SOP saved.");
  };

  return (
    <div className="space-y-4" data-testid="pregnancy-investigation-sop-settings">
      <Card className="border-saivie-border shadow-sm">
        <CardHeader className="flex flex-row items-center justify-between gap-3">
          <div>
            <CardTitle className="text-base font-bold text-saivie-plum">Pregnancy investigation SOP</CardTitle>
            <p className="mt-1 text-sm text-saivie-plum">Set the default investigations shown at each gestational-week range.</p>
          </div>
          <Button type="button" variant="outline" size="sm" onClick={() => {
            setRules(defaultPregnancyInvestigationSop.map((rule) => ({ ...rule, tests: [...rule.tests] })));
            setSaved("");
            setError("");
          }}><RotateCcw className="mr-1 h-4 w-4" />Reset defaults</Button>
        </CardHeader>
      </Card>

      {rules.map((rule, index) => (
        <Card key={rule.key || index} className="border-saivie-border shadow-sm">
          <CardContent className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_90px_90px]">
            <div className="space-y-1">
              <Label>Visit / scan</Label>
              <Input value={rule.label} onChange={(event) => updateRule(index, { label: event.target.value })} />
            </div>
            <div className="space-y-1">
              <Label>Start week</Label>
              <Input type="number" min={1} max={42} value={rule.startWeek}
                onChange={(event) => updateRule(index, { startWeek: Number(event.target.value) || 1 })} />
            </div>
            <div className="space-y-1">
              <Label>End week</Label>
              <Input type="number" min={1} max={42} value={rule.endWeek}
                onChange={(event) => updateRule(index, { endWeek: Number(event.target.value) || 1 })} />
            </div>
            <div className="space-y-1 sm:col-span-2">
              <Label>Investigations, one per line</Label>
              <Textarea value={rule.tests.join("\n")} onChange={(event) =>
                updateRule(index, { tests: event.target.value.split("\n").filter((test) => test.trim()) })}
                className="min-h-24" />
            </div>
            <div className="flex items-end justify-end">
              <Button type="button" variant="ghost" size="icon" aria-label={`Remove ${rule.label}`}
                onClick={() => setRules((current) => current.filter((_, i) => i !== index))}>
                <Trash2 className="h-4 w-4 text-rose-600" />
              </Button>
            </div>
          </CardContent>
        </Card>
      ))}

      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="outline" onClick={() => setRules((current) => [
          ...current,
          { key: `custom-${Date.now()}`, label: "Custom pregnancy check", startWeek: 1, endWeek: 42, tests: [] },
        ])}><Plus className="mr-1 h-4 w-4" />Add SOP rule</Button>
        <Button type="button" onClick={save}><Save className="mr-1 h-4 w-4" />Save SOP</Button>
        {saved && <p role="status" className="text-sm text-emerald-700">{saved}</p>}
        {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
      </div>
    </div>
  );
}
