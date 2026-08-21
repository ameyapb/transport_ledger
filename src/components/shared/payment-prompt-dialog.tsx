"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";

export type PaymentPromptStatus = "partial" | "received";
export type PaymentPromptSubmitResult = { success: true } | { success: false; error: string };

const PAYMENT_PROMPT_TITLE_BY_STATUS: Record<PaymentPromptStatus, string> = {
  partial: "Record partial payment",
  received: "Record payment received",
};

const PAYMENT_PROMPT_DESCRIPTION = "Leave a field blank to keep its current value unchanged.";
const PAYMENT_PROMPT_AMOUNT_LABEL = "Amount Received";
const PAYMENT_PROMPT_DETAILS_LABEL = "Payment Details";
const PAYMENT_PROMPT_CANCEL_LABEL = "Cancel";
const PAYMENT_PROMPT_SUBMIT_LABEL = "Submit";

type PaymentPromptDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  status: PaymentPromptStatus;
  onSubmit: (amountReceived: string, paymentDetails: string) => Promise<PaymentPromptSubmitResult>;
};

export function PaymentPromptDialog({ open, onOpenChange, status, onSubmit }: PaymentPromptDialogProps) {
  const [amountReceived, setAmountReceived] = useState("");
  const [paymentDetails, setPaymentDetails] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function resetFields() {
    setAmountReceived("");
    setPaymentDetails("");
    setError(null);
  }

  function handleOpenChange(nextOpen: boolean) {
    if (!nextOpen) resetFields();
    onOpenChange(nextOpen);
  }

  async function handleSubmit() {
    setIsSubmitting(true);
    setError(null);
    const result = await onSubmit(amountReceived, paymentDetails);
    setIsSubmitting(false);

    if (!result.success) {
      setError(result.error);
      return;
    }

    resetFields();
    onOpenChange(false);
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{PAYMENT_PROMPT_TITLE_BY_STATUS[status]}</DialogTitle>
          <DialogDescription>{PAYMENT_PROMPT_DESCRIPTION}</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-3 py-2">
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="payment-prompt-amount-received">{PAYMENT_PROMPT_AMOUNT_LABEL}</Label>
            <Input
              id="payment-prompt-amount-received"
              type="number"
              value={amountReceived}
              onChange={(event) => setAmountReceived(event.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <Label htmlFor="payment-prompt-payment-details">{PAYMENT_PROMPT_DETAILS_LABEL}</Label>
            <Textarea
              id="payment-prompt-payment-details"
              value={paymentDetails}
              onChange={(event) => setPaymentDetails(event.target.value.toUpperCase())}
            />
          </div>
          {error && <p className="text-sm text-destructive">{error}</p>}
        </div>

        <DialogFooter>
          <Button type="button" variant="ghost" onClick={() => handleOpenChange(false)}>
            {PAYMENT_PROMPT_CANCEL_LABEL}
          </Button>
          <Button type="button" onClick={handleSubmit} disabled={isSubmitting}>
            {PAYMENT_PROMPT_SUBMIT_LABEL}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
