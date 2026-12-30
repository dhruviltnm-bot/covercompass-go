import type { HTMLAttributes, ReactNode } from "react";
import { cx } from "@/lib/utils";

/** Reference card: a hairline edge and a soft navy shadow on the white page. */
export function Card({
  children,
  className,
  padded = true,
  ...rest
}: {
  children: ReactNode;
  className?: string;
  padded?: boolean;
} & Omit<HTMLAttributes<HTMLDivElement>, "className" | "children">) {
  return (
    <div
      className={cx(
        "rounded-card border border-card-edge bg-bg-elevated shadow-card",
        padded && "p-4 md:p-5",
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  );
}
