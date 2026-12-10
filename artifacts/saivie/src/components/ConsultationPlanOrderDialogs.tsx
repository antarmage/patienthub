import { useEffect, useMemo, useState } from "react";
import { Check, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { MedicineAutocomplete, type MedicineSuggestion } from "@/components/MedicineAutocomplete";
import { MedicineDoseInput } from "@/components/MedicineDoseInput";
import { MedicineFrequencyInput } from "@/components/MedicineFrequencyInput";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import type { TimelineMedicine } from "@/components/PatientVisitTimeline";

type TestCategory = "Blood" | "Urine" | "Scans";
type Priority = "Routine" | "Urgent";

function testCategory(name: string): TestCategory {
  if (/urine|urinalysis|culture/i.test(name)) return "Urine";
  if (/usg|ultrasound|scan|doppler/i.test(name)) return "Scans";
  return "Blood";
}

const pregnancyMedicineOptions = [
  "Folic acid",
  "Ferrous sulphate",
  "Calcium",
  "Levothyroxine",
  "Paracetamol",
  "Amoxicillin",
];

export function ConsultationTestDialog({ open, tests, availableTests, allergies, priority: initialPriority, onClose, onAdd }: {
  open: boolean;
  tests: string[];
  availableTests: string[];
  allergies: string;
  priority: Priority;
  onClose: () => void;
  onAdd: (tests: string[], priority: Priority) => void;
}) {
  const [category, setCategory] = useState<TestCategory>("Blood");
  const [priority, setPriority] = useState<Priority>(initialPriority);
  const [selected, setSelected] = useState<string[]>(tests);
  const [search, setSearch] = useState("");

  useEffect(() => {
    if (!open) return;
    setCategory("Blood");
    setPriority(initialPriority);
    setSelected(tests);
    setSearch("");
  }, [open]);

  const options = useMemo(() => [...new Set([...availableTests, ...tests])], [availableTests, tests]);
  const visibleOptions = options.filter((name) =>
    testCategory(name) === category && name.toLowerCase().includes(search.trim().toLowerCase()),
  );
  const customOption = search.trim() && !options.some((name) => name.toLowerCase() === search.trim().toLowerCase())
    ? search.trim()
    : "";
  const toggle = (name: string) => setSelected((current) =>
    current.includes(name) ? current.filter((test) => test !== name) : [...current, name],
  );

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose(); }}>
      <DialogContent overlayClassName="bg-black/35" className="bottom-0 top-auto max-h-[92dvh] max-w-4xl translate-y-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden rounded-b-none rounded-t-2xl border-[#EDE6D8] bg-[#F9F5E7] p-0">
        <DialogHeader className="border-b border-[#EDE6D8] px-5 py-4 pr-12 text-left sm:px-7">
          <DialogTitle className="font-serif text-xl text-[#252822]">Add investigations</DialogTitle>
          <DialogDescription className="text-xs text-[#6E655F]">
            Select investigations to include in this visit plan. Confirm timing and local protocol.
          </DialogDescription>
          <p className="text-xs font-medium text-[#6A3B5C]">Allergy: {allergies.trim() || "No allergy recorded"}</p>
        </DialogHeader>
        <div className="grid min-h-0 gap-4 overflow-y-auto p-4 sm:grid-cols-[minmax(0,1.3fr)_minmax(250px,0.8fr)] sm:p-6">
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2" role="tablist" aria-label="Investigation category">
              {(["Blood", "Urine", "Scans"] as const).map((item) => (
                <button key={item} type="button" role="tab" aria-selected={category === item}
                  onClick={() => setCategory(item)}
                  className={`min-h-11 rounded-lg border px-3 py-2 text-xs font-semibold ${category === item ? "border-[#252822] bg-[#252822] text-white" : "border-[#EDE6D8] bg-[#FFFBF7] text-[#49443E]"}`}>
                  {item}
                </button>
              ))}
              <div className="ml-auto flex gap-1" role="group" aria-label="Investigation priority">
                {(["Routine", "Urgent"] as const).map((item) => (
                  <button key={item} type="button" aria-pressed={priority === item} onClick={() => setPriority(item)}
                    className={`min-h-11 rounded-lg border px-3 py-2 text-xs ${priority === item ? "border-[#B99AAF] bg-[#F4E8EE] text-[#6A3B5C]" : "border-[#EDE6D8] bg-[#FFFBF7] text-[#6E655F]"}`}>
                    {item}
                  </button>
                ))}
              </div>
            </div>
            <label className="relative block">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-[#8A8178]" />
              <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search investigations"
                aria-label="Search investigations" className="h-10 border-[#EDE6D8] bg-[#FFFBF7] pl-9" />
            </label>
            <div className="grid gap-2 sm:grid-cols-2" role="group" aria-label={`${category} investigations`}>
              {visibleOptions.map((name) => {
                const isSelected = selected.includes(name);
                return <button key={name} type="button" aria-pressed={isSelected} onClick={() => toggle(name)}
                  className={`flex min-h-[58px] items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left ${isSelected ? "border-[#B99AAF] bg-[#F4E8EE] text-[#6A3B5C]" : "border-[#EDE6D8] bg-[#FFFBF7] text-[#49443E]"}`}>
                  <span className="min-w-0">
                    <span className="block text-xs font-semibold">{name}</span>
                    <span className="mt-1 block text-[10px] text-[#8A8178]">{isSelected ? "Selected for this visit" : "Available to add"}</span>
                  </span>
                  {isSelected ? <Check className="h-4 w-4 shrink-0" /> : <Plus className="h-4 w-4 shrink-0" />}
                </button>;
              })}
              {customOption && <button type="button" aria-pressed={selected.includes(customOption)} onClick={() => toggle(customOption)}
                className="flex min-h-[58px] items-center justify-between gap-3 rounded-xl border border-dashed border-[#B99AAF] bg-[#FFFBF7] px-3 py-2 text-left text-[#6A3B5C]">
                <span className="min-w-0"><span className="block text-xs font-semibold">{selected.includes(customOption) ? "Added" : "Add"} “{customOption}”</span><span className="mt-1 block text-[10px]">Custom investigation</span></span>
                {selected.includes(customOption) ? <Check className="h-4 w-4 shrink-0" /> : <Plus className="h-4 w-4 shrink-0" />}
              </button>}
              {!visibleOptions.length && !customOption && <p className="col-span-full rounded-xl border border-dashed border-[#E0D7C8] p-4 text-xs text-[#6E655F]">No {category.toLowerCase()} investigations match this search.</p>}
            </div>
          </div>
          <aside className="flex min-h-[180px] flex-col rounded-xl border border-[#EDE6D8] bg-[#FFFBF7] p-4">
            <h3 className="text-sm font-semibold text-[#252822]">Selected investigations <span className="text-[#8A8178]">· {selected.length}</span></h3>
            {selected.length ? <ul className="mt-3 space-y-2">
              {selected.map((name) => <li key={name} className="flex items-start justify-between gap-2 text-xs text-[#49443E]">
                <span>{name}</span><button type="button" aria-label={`Remove ${name}`} onClick={() => toggle(name)} className="min-h-11 shrink-0 text-[#6A3B5C] underline">Remove</button>
              </li>)}
            </ul> : <p className="mt-3 text-xs text-[#8A8178]">Choose tests for this visit.</p>}
            <p className="mt-auto pt-5 text-[10px] text-[#6E655F]">Orders are saved with the consultation note.</p>
          </aside>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EDE6D8] px-4 py-3 sm:px-6">
          <Button type="button" variant="outline" className="min-h-11 border-[#E0D7C8] bg-[#FFFBF7]" onClick={onClose}>Cancel</Button>
          <Button type="button" className="min-h-11 bg-[#252822] text-white hover:bg-[#363A33]" onClick={() => { onAdd(selected, priority); onClose(); }}>
            Add {selected.length} {selected.length === 1 ? "test" : "tests"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function ConsultationMedicineDialog({ open, pregnancy, allergies, medicineOptions, catalogLoading, catalogError, onRetryCatalog, onClose, onAdd }: {
  open: boolean;
  pregnancy: boolean;
  allergies: string;
  medicineOptions: string[];
  catalogLoading: boolean;
  catalogError: boolean;
  onRetryCatalog: () => void;
  onClose: () => void;
  onAdd: (medicine: TimelineMedicine) => void;
}) {
  const [search, setSearch] = useState("");
  const [medicine, setMedicine] = useState<TimelineMedicine>({ name: "", dose: "", frequency: "", duration: "", instructions: "" });
  const availableMedicines = useMemo(() => [...new Set([...(pregnancy ? pregnancyMedicineOptions : []), ...medicineOptions])], [pregnancy, medicineOptions]);
  const visibleMedicines = availableMedicines.filter((name) => name.toLowerCase().includes(search.trim().toLowerCase()));
  const allergyNotice = allergies.trim() || "No allergy recorded";
  const potentialAllergy = /penicillin/i.test(allergies) && /amoxicillin|penicillin/i.test(medicine.name);

  useEffect(() => {
    if (!open) return;
    setSearch("");
    setMedicine({ name: "", dose: "", frequency: "", duration: "", instructions: "" });
  }, [open]);

  const chooseSuggestion = (suggestion: MedicineSuggestion) => {
    setMedicine({
      name: suggestion.name,
      dose: suggestion.dose,
      frequency: suggestion.frequency,
      duration: suggestion.duration,
      instructions: suggestion.instructions,
    });
  };
  const chooseName = (name: string) => setMedicine((current) => ({ ...current, name }));
  const toggleValue = (value: string, key: "frequency" | "duration" | "instructions") =>
    setMedicine((current) => ({ ...current, [key]: current[key] === value ? "" : value }));

  return (
    <Dialog open={open} onOpenChange={(isOpen) => { if (!isOpen) onClose(); }}>
      <DialogContent overlayClassName="bg-black/35" className="bottom-0 top-auto max-h-[92dvh] max-w-4xl translate-y-0 grid-rows-[auto_minmax(0,1fr)_auto] gap-0 overflow-hidden rounded-b-none rounded-t-2xl border-[#EDE6D8] bg-[#F9F5E7] p-0">
        <DialogHeader className="border-b border-[#EDE6D8] px-5 py-4 pr-12 text-left sm:px-7">
          <DialogTitle className="font-serif text-xl text-[#252822]">Add medicine</DialogTitle>
          <DialogDescription className="text-xs text-[#6E655F]">Add a clinician-reviewed medicine to this visit’s prescription.</DialogDescription>
          <p className="text-xs font-medium text-[#974946]">Allergy: {allergyNotice}</p>
        </DialogHeader>
        <div className="grid min-h-0 gap-4 overflow-y-auto p-4 sm:grid-cols-[minmax(210px,0.85fr)_minmax(0,1.4fr)] sm:p-6">
          <section className="space-y-3">
            {catalogLoading && <p role="status" className="text-xs text-[#6E655F]">Loading medicine catalog…</p>}
            {catalogError && <p role="alert" className="text-xs text-rose-700">Could not load the medicine catalog. <button type="button" className="underline" onClick={onRetryCatalog}>Retry</button></p>}
            <label className="block text-xs font-medium text-[#6E655F]">
              Search medicine, brand or generic
              <Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search medicine" className="mt-1.5 h-10 border-[#EDE6D8] bg-[#FFFBF7]" />
            </label>
            <div className="max-h-72 space-y-1.5 overflow-y-auto" aria-label="Medicine choices">
              {visibleMedicines.map((name) => (
                <button key={name} type="button" aria-pressed={medicine.name === name} onClick={() => chooseName(name)}
                  className={`block min-h-11 w-full rounded-xl border px-3 py-2 text-left ${medicine.name === name ? "border-[#B99AAF] bg-[#F4E8EE] text-[#6A3B5C]" : "border-[#EDE6D8] bg-[#FFFBF7] text-[#49443E]"}`}>
                  <span className="block text-xs font-semibold">{name}</span>
                  <span className="mt-0.5 block text-[10px] text-[#8A8178]">{medicine.name === name ? "Selected" : "Choose medicine"}</span>
                </button>
              ))}
              {!visibleMedicines.length && <p className="rounded-xl border border-dashed border-[#E0D7C8] p-3 text-xs text-[#6E655F]">No saved match. Enter a medicine name on the right.</p>}
            </div>
          </section>
          <section className="space-y-3 rounded-xl border border-[#EDE6D8] bg-[#FFFBF7] p-4" aria-label="Medicine instructions">
            <label className="block text-xs font-medium text-[#6E655F]">Medicine
              <MedicineAutocomplete value={medicine.name} onChange={chooseName} onSelect={chooseSuggestion} testId="consultation-plan-medicine-name" className="mt-1.5 h-10 border-[#EDE6D8] bg-white" />
            </label>
            <fieldset className="space-y-1">
              <legend className="text-xs font-medium text-[#6E655F]">Strength / dose</legend>
              <div className="flex flex-wrap gap-2">
                {pregnancy && ["400 mcg", "5 mg"].map((dose) => <button key={dose} type="button" aria-pressed={medicine.dose === dose} onClick={() => setMedicine((current) => ({ ...current, dose }))}
                  className={`min-h-11 rounded-lg border px-3 py-2 text-xs ${medicine.dose === dose ? "border-[#B99AAF] bg-[#F4E8EE] text-[#6A3B5C]" : "border-[#EDE6D8] bg-white text-[#49443E]"}`}>{dose}</button>)}
                <MedicineDoseInput value={medicine.dose || ""} onChange={(dose) => setMedicine((current) => ({ ...current, dose }))} label="Custom dose" testId="consultation-plan-medicine-dose" className="min-w-[150px] flex-1" />
              </div>
            </fieldset>
            <fieldset className="space-y-1">
              <legend className="text-xs font-medium text-[#6E655F]">How often</legend>
              <div className="flex flex-wrap gap-2">
                {["Once daily", "Twice daily", "Three times daily", "At bedtime"].map((frequency) => <button key={frequency} type="button" aria-pressed={medicine.frequency === frequency} onClick={() => toggleValue(frequency, "frequency")}
                  className={`min-h-11 rounded-lg border px-3 py-2 text-xs ${medicine.frequency === frequency ? "border-[#B99AAF] bg-[#F4E8EE] text-[#6A3B5C]" : "border-[#EDE6D8] bg-white text-[#49443E]"}`}>{frequency}</button>)}
              </div>
              <MedicineFrequencyInput label="Other frequency" value={medicine.frequency || ""} onChange={(frequency) => setMedicine((current) => ({ ...current, frequency }))} testId="consultation-plan-medicine-frequency" />
            </fieldset>
            <fieldset className="space-y-1">
              <legend className="text-xs font-medium text-[#6E655F]">For how long</legend>
              <div className="flex flex-wrap gap-2">
                {["3 days", "1 week", "2 weeks", "4 weeks", "Until next visit"].map((duration) => <button key={duration} type="button" aria-pressed={medicine.duration === duration} onClick={() => toggleValue(duration, "duration")}
                  className={`min-h-11 rounded-lg border px-3 py-2 text-xs ${medicine.duration === duration ? "border-[#B99AAF] bg-[#F4E8EE] text-[#6A3B5C]" : "border-[#EDE6D8] bg-white text-[#49443E]"}`}>{duration}</button>)}
              </div>
              <Input aria-label="Custom duration" value={medicine.duration} onChange={(event) => setMedicine((current) => ({ ...current, duration: event.target.value }))} placeholder="Custom duration" className="h-9 border-[#EDE6D8] bg-white text-xs" />
            </fieldset>
            <fieldset className="space-y-1">
              <legend className="text-xs font-medium text-[#6E655F]">When</legend>
              <div className="flex flex-wrap gap-2">
                {["After food", "Before food", "Empty stomach"].map((instruction) => <button key={instruction} type="button" aria-pressed={medicine.instructions === instruction} onClick={() => toggleValue(instruction, "instructions")}
                  className={`min-h-11 rounded-lg border px-3 py-2 text-xs ${medicine.instructions === instruction ? "border-[#B99AAF] bg-[#F4E8EE] text-[#6A3B5C]" : "border-[#EDE6D8] bg-white text-[#49443E]"}`}>{instruction}</button>)}
              </div>
            </fieldset>
            <p className="text-xs text-[#6E655F]">Will print as: {[medicine.name, medicine.dose, medicine.frequency, medicine.instructions, medicine.duration].filter(Boolean).join(" · ") || "Enter a medicine and instructions."}</p>
            {potentialAllergy && <p role="alert" className="rounded-lg border border-[#E8B4A7] bg-[#FCE9E4] p-2 text-xs text-[#974946]">This medicine may relate to the recorded allergy. Confirm before prescribing.</p>}
          </section>
        </div>
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#EDE6D8] px-4 py-3 sm:px-6">
          <Button type="button" variant="outline" className="min-h-11 border-[#E0D7C8] bg-[#FFFBF7]" onClick={onClose}>Cancel</Button>
          <Button type="button" disabled={!medicine.name.trim()} className="min-h-11 bg-[#252822] text-white hover:bg-[#363A33]"
            onClick={() => { onAdd({ ...medicine, name: medicine.name.trim() }); onClose(); }}>
            Add to prescription
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

