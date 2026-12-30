import type { ReactNode } from "react";
import { ClipboardCheck, FileText, Scale, type LucideIcon } from "lucide-react";
import { CanvasBackdrop } from "@/components/Canvas";
import { cn } from "@/lib/cn";
import { BrandLogo } from "@/components/layout/BrandLogo";

/**
 * The three steps of the Cover Compass Go broker portal (2026-11-10, project owner), shown on the
 * sign-in panel: check the quotes, compare the excesses, compare the policy wordings.
 */
const POINTS: Array<{ icon: LucideIcon; title: string; body: string; circle: string }> = [
  {
    icon: ClipboardCheck,
    title: "Step 1 – Check the quotes",
    body: "Identify errors, missing covers, differences in sums insured, drivers and insured perils, and the risk score.",
    circle: "bg-[rgb(11_102_228/0.28)] text-hero-accent-text",
  },
  {
    icon: Scale,
    title: "Step 2 – Compare the excesses",
    body: "Highlight any increased or unusual excesses which could affect our recommendation.",
    circle: "bg-[rgb(15_154_138/0.3)] text-[#7ee6d8]",
  },
  {
    icon: FileText,
    title: "Step 3 – Compare the policy wordings",
    body: "Spot differences in cover, conditions and exclusions between the insurers' wordings.",
    circle: "bg-[rgb(162_60_148/0.32)] text-[#f0b4e6]",
  },
];

/**
 * Sign-in and invitation layout (2026-11-02, project owner: bring back the split-screen login, in the
 * reference project's design language). From `lg`, a navy brand panel — the reference's hero colour
 * with its accent/teal/plum glows — beside the form; the form sits in one card on the light dot
 * canvas. Below `lg` only the card shows, with the brand mark above it.
 */
export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh bg-bg-grouped">
      <aside className="relative isolate hidden w-[44%] max-w-[44rem] flex-col justify-between overflow-hidden bg-hero p-12 text-white lg:flex xl:p-16">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
          <div className="absolute inset-0 bg-[radial-gradient(rgba(255,255,255,0.09)_1px,transparent_1.5px)] [background-size:22px_22px]" />
          <span className="absolute -right-24 -top-32 size-[28rem] rounded-full bg-accent opacity-40 blur-[120px]" />
          <span className="absolute -left-20 top-1/2 size-[22rem] rounded-full bg-spot-teal opacity-25 blur-[110px]" />
          <span className="absolute -bottom-40 right-1/4 size-[24rem] rounded-full bg-spot-plum opacity-30 blur-[120px]" />
        </div>

        <BrandLogo onNavy />

        <div className="flex flex-col gap-10">
          <div className="flex flex-col gap-3">
            <p className="text-footnote font-semibold uppercase tracking-[0.14em] text-hero-accent-text">
              Broker portal
            </p>
            <h2 className="max-w-lg text-[2.25rem] font-bold leading-[1.15] tracking-[-0.02em] text-white">
              Compare insurers&rsquo; quotes side by side and recommend the right cover with confidence.
            </h2>
          </div>
          <ul className="flex max-w-lg flex-col gap-4">
            {POINTS.map(({ icon: Icon, title: pointTitle, body, circle }) => (
              <li key={pointTitle} className="flex gap-4">
                <span
                  aria-hidden
                  className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-full",
                    circle,
                  )}
                >
                  <Icon className="size-5" strokeWidth={2} />
                </span>
                <span className="flex flex-col gap-0.5">
                  <span className="text-headline text-white">{pointTitle}</span>
                  <span className="text-callout text-hero-label-secondary">{body}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>

        <p className="text-footnote text-hero-label-secondary">
          © {new Date().getFullYear()} Cover Compass Go
        </p>
      </aside>

      <main
        id="main"
        className="relative isolate flex flex-1 flex-col items-center justify-center px-4 py-12 md:px-10"
      >
        <CanvasBackdrop size="hero" />
        <div className="flex w-full max-w-[420px] flex-col gap-6">
          <div className="lg:hidden">
            <BrandLogo />
          </div>
          <div className="flex flex-col gap-6 rounded-sheet border border-card-edge bg-bg-elevated p-6 shadow-card-lift md:p-8">
            <div className="flex flex-col gap-1.5">
              <h1 className="text-large-title text-label">{title}</h1>
              {subtitle ? <p className="text-body text-label-secondary">{subtitle}</p> : null}
            </div>
            {children}
          </div>
          {footer ? (
            <div className="text-center text-footnote text-label-secondary">{footer}</div>
          ) : null}
        </div>
      </main>
    </div>
  );
}
