"use client";

import { forwardRef } from "react";

type BtnVariant = "primary" | "secondary" | "ghost" | "danger";

const BTN: Record<BtnVariant, string> = {
  primary: "bg-brand text-white hover:bg-brand-strong shadow-sm disabled:bg-brand/50",
  secondary: "bg-surface text-ink border border-line hover:bg-bg disabled:opacity-50",
  ghost: "text-muted hover:text-ink hover:bg-black/5 disabled:opacity-50",
  danger: "text-danger hover:bg-danger-soft disabled:opacity-50",
};

export const Button = forwardRef<
  HTMLButtonElement,
  React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: BtnVariant; size?: "md" | "lg" }
>(function Button({ variant = "primary", size = "md", className = "", ...props }, ref) {
  const sizing = size === "lg" ? "h-12 px-6 text-base" : "h-10 px-4 text-sm";
  return (
    <button
      ref={ref}
      className={`inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors disabled:cursor-not-allowed ${sizing} ${BTN[variant]} ${className}`}
      {...props}
    />
  );
});

type Tone = "green" | "amber" | "gray" | "blue" | "red";
const TONE: Record<Tone, string> = {
  green: "bg-brand-soft text-brand-strong",
  amber: "bg-warn-soft text-warn",
  gray: "bg-black/5 text-muted",
  blue: "bg-info-soft text-info",
  red: "bg-danger-soft text-danger",
};

export function Badge({ tone = "gray", children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium whitespace-nowrap ${TONE[tone]}`}>
      {children}
    </span>
  );
}

export function PageHeader({ title, subtitle, children }: { title: string; subtitle: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <span className="mb-2 block h-1 w-10 rounded-full bg-brand" aria-hidden />
        <h1 className="text-2xl font-bold tracking-tight sm:text-3xl">{title}</h1>
        <p className="mt-1 text-muted">{subtitle}</p>
      </div>
      {children}
    </div>
  );
}

export function Notice({ tone = "amber", children }: { tone?: "amber" | "red" | "blue"; children: React.ReactNode }) {
  const t = tone === "red" ? "bg-danger-soft text-danger" : tone === "blue" ? "bg-info-soft text-info" : "bg-warn-soft text-warn";
  return <div className={`rounded-xl px-4 py-3 text-sm ${t}`}>{children}</div>;
}
