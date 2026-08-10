"use client";

import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";

export type SaveConfirmationStep = "new-vehicle" | "new-driver" | "missing-license";

const STEP_COPY: Record<SaveConfirmationStep, { title: string; body: string; confirmLabel: string; cancelLabel: string }> = {
  "new-vehicle": {
    title: "New vehicle?",
    body: "Confirm this is a new or newly purchased vehicle?",
    confirmLabel: "Confirm",
    cancelLabel: "Recheck",
  },
  "new-driver": {
    title: "New driver?",
    body: "Confirm this is a new driver?",
    confirmLabel: "Confirm",
    cancelLabel: "Recheck",
  },
  "missing-license": {
    title: "License No. is blank",
    body: "You can continue and update the license number later, or go back and fill it in now.",
    confirmLabel: "Continue — update later",
    cancelLabel: "I'll fill it in now",
  },
};

type SaveConfirmationDialogProps = {
  open: boolean;
  step: SaveConfirmationStep;
  onConfirm: () => void;
  onCancel: () => void;
};

export function SaveConfirmationDialog({ open, step, onConfirm, onCancel }: SaveConfirmationDialogProps) {
  const copy = STEP_COPY[step];

  return (
    <Dialog open={open} onOpenChange={(next) => !next && onCancel()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{copy.title}</DialogTitle>
        </DialogHeader>
        <p className="text-sm text-muted-foreground">{copy.body}</p>
        <DialogFooter>
          <Button variant="outline" onClick={onCancel}>
            {copy.cancelLabel}
          </Button>
          <Button onClick={onConfirm}>{copy.confirmLabel}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
