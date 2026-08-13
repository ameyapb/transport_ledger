"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { signIn } from "./actions";
import { CapabilityTicker } from "./capability-ticker";

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null);
  const [stampLabel, setStampLabel] = useState("PENDING");
  const [isPending, startTransition] = useTransition();

  function handleSubmit(formData: FormData) {
    setError(null);
    startTransition(async () => {
      const result = await signIn(formData);
      if (result?.error) {
        setError(result.error);
      }
    });
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-background px-4">
      <div
        className="pointer-events-none absolute inset-0 bg-[repeating-linear-gradient(to_bottom,transparent_0,transparent_47px,var(--border)_47px,var(--border)_48px),repeating-linear-gradient(to_right,transparent_0,transparent_159px,var(--primary)_159px,var(--primary)_160px)] opacity-40 [mask-image:radial-gradient(ellipse_90%_70%_at_50%_40%,black_0%,transparent_75%)]"
        aria-hidden="true"
      />

      <div className="absolute inset-x-0 top-0 flex h-8.5 items-center overflow-hidden border-b border-border bg-white/2">
        <CapabilityTicker />
      </div>

      <div className="relative z-10 grid w-full max-w-4xl grid-cols-1 items-center gap-16 md:grid-cols-[1fr_420px]">
        <div className="hidden text-center md:block md:pr-4 md:text-left">
          <p className="mb-4.5 text-[3.6rem] leading-none text-sidebar-primary drop-shadow-[0_0_40px_rgba(166,226,46,0.25)] font-devanagari">
            दगडू शेठ
          </p>
          <div className="mb-7 flex items-center gap-2.5">
            <span className="text-[15px] font-bold tracking-[0.22em]">MANIFEST</span>
            <span className="rounded-sm bg-sidebar-primary px-2 py-0.75 font-mono text-[11px] font-semibold tracking-wider text-sidebar-primary-foreground">
              LEDGER
            </span>
          </div>
          <p className="max-w-90 text-[15px] leading-relaxed text-muted-foreground">
            Every loading entry, every bill, every rupee short — logged the way a waybill was
            always meant to be: numbered, dated, and impossible to lose.
          </p>
        </div>

        <div className="relative rounded-md border border-border-strong bg-card shadow-[0_30px_80px_-20px_rgba(0,0,0,0.6)]">
          <div className="flex items-start justify-between border-b border-dashed border-border-strong px-6.5 py-5.5">
            <div className="font-mono text-[10.5px] leading-relaxed text-muted-foreground">
              SESSION <span className="text-foreground">/ NEW</span>
              <br />
              FORM MW-07
            </div>
            <div
              className="rounded-sm border-1.5 px-2 py-1.25 font-mono text-[9.5px] font-bold tracking-[0.14em] transition-all duration-300 data-[live=true]:scale-105 data-[live=true]:border-primary data-[live=true]:text-primary data-[live=true]:shadow-[0_0_22px_rgba(166,226,46,0.35)] data-[live=false]:-rotate-3 data-[live=false]:border-border-strong data-[live=false]:text-muted-foreground data-[live=true]:rotate-[-4deg]"
              data-live={stampLabel !== "PENDING"}
            >
              {stampLabel}
            </div>
          </div>

          <form action={handleSubmit} className="flex flex-col gap-4 px-6.5 py-5.5">
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="email" className="font-mono text-[10px] tracking-[0.1em] text-muted-foreground uppercase">
                Email
              </Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                onFocus={() => setStampLabel("IDENTIFYING")}
                className="h-auto rounded-none border-0 border-b border-border-strong bg-transparent px-0.5 py-2.5 text-[15px] focus-visible:border-b-primary focus-visible:ring-0 dark:bg-transparent"
              />
            </div>
            <div className="flex flex-col gap-1.5">
              <Label htmlFor="password" className="font-mono text-[10px] tracking-[0.1em] text-muted-foreground uppercase">
                Password
              </Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                onFocus={() => setStampLabel("AUTHORIZED")}
                onBlur={(event) => {
                  if (!event.target.value) setStampLabel("PENDING");
                }}
                className="h-auto rounded-none border-0 border-b border-border-strong bg-transparent px-0.5 py-2.5 text-[15px] focus-visible:border-b-primary focus-visible:ring-0 dark:bg-transparent"
              />
            </div>
            {error && <p className="text-sm text-destructive">{error}</p>}
            <Button
              type="submit"
              disabled={isPending}
              className="relative mt-1 h-auto overflow-hidden rounded-sm py-3 text-[14px] font-bold"
            >
              Sign in
              {isPending && (
                <span className="absolute inset-0" aria-live="polite">
                  <span className="carbon-copy-under absolute inset-0 flex items-center justify-center bg-primary text-primary-foreground">
                    Authorized
                  </span>
                  <span className="carbon-copy-top absolute inset-0 flex items-center justify-center bg-muted text-muted-foreground shadow-[2px_3px_6px_rgba(0,0,0,0.25)]">
                    Signing in&hellip;
                  </span>
                </span>
              )}
            </Button>
          </form>

          <div className="flex items-center justify-between border-t border-dashed border-border-strong px-6.5 py-3.5 font-mono text-[10.5px] text-muted-foreground">
            <span className="flex items-center gap-1.5">
              <span
                className="size-1.5 rounded-full bg-primary shadow-[0_0_8px_rgba(166,226,46,0.7)]"
                aria-hidden="true"
              />
              Encrypted session
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}
