import React from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";

export function ConsultationNotePreviewDialog({ open, onOpenChange, patientName, saved, sections }: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  patientName: string;
  saved: boolean;
  sections: { label: string; value: string }[];
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader><DialogTitle>Consultation note · {patientName}</DialogTitle><DialogDescription>{saved ? 'Saved to visit record' : 'Unsaved preview'}</DialogDescription></DialogHeader>
        <div className="space-y-4">
          {sections.map((section) => <section key={section.label}><h4 className="text-xs font-semibold text-saivie-teal">{section.label}</h4><p className="mt-1 whitespace-pre-wrap break-words text-sm text-saivie-plum">{section.value || 'Not entered'}</p></section>)}
        </div>
      </DialogContent>
    </Dialog>
  );
}
