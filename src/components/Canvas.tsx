import type { HTMLAttributes } from "react";
import { cn } from "@/lib/cn";
import { Card } from "@/components/Card";

/**
 * Was the light canvas behind a top section (reference project `Canvas/Canvas.tsx`): a dot grid
 * and soft accent/teal/plum glows. Removed 2026-11-02 at the client's request: every page is plain
 * white so text over it reads clearly. Kept as a no-op so `HeroBand`/`CanvasCard` keep their
 * structure if the canvas ever comes back.
 */
export function CanvasBackdrop(_props: { size?: "hero" | "card"; className?: string }) {
  return null;
}

/** A header card on the light canvas: the submission header at the top of a workflow. */
export function CanvasCard({ className, children, ...rest }: HTMLAttributes<HTMLDivElement>) {
  return (
    <Card className={cn("relative isolate overflow-hidden", className)} {...rest}>
      <CanvasBackdrop />
      {children}
    </Card>
  );
}
