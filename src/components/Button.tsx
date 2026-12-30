import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import { forwardRef, type ButtonHTMLAttributes, type ReactNode } from "react";
import { cn } from "@/lib/cn";
import { SPINNER_INHERIT, Spinner } from "@/components/Spinner";

/**
 * Button, ported from the reference project (cc-poc-frontend/packages/ui Button). Buttons by
 * meaning: `primary` (solid blue) is your next step, `tinted` an important-but-not-primary action,
 * `secondary` (outlined white) neutral actions such as Cancel or Close, `plain` a quiet accent-text
 * action in a row, `confirm` (green tint) opening or confirming something finished, `destructive`
 * a red tint, and `destructive-plain` red text for removing something from a list.
 *
 * The older variant names stay as aliases so existing screens keep working: `outline` → tinted,
 * `danger` → destructive, `success`/`successSoft` → confirm. `ghost` stays a neutral, grey-text
 * quiet button (it was never accent-coloured).
 */
const buttonVariants = cva(
  [
    "inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap font-medium select-none",
    "rounded-control transition-[background-color,opacity,color] duration-200 ease-spring",
    "disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:cursor-not-allowed aria-disabled:opacity-40",
    "[&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:stroke-[1.75]",
  ],
  {
    variants: {
      variant: {
        primary: "bg-accent-fill text-on-accent hover:bg-accent-fill-hover",
        tinted: "bg-tint-accent text-accent-text hover:opacity-85",
        secondary: "bg-bg-elevated text-label ring-1 ring-inset ring-separator hover:bg-fill",
        plain: "bg-transparent text-accent-text hover:bg-fill",
        ghost: "bg-transparent text-label-secondary hover:bg-fill hover:text-label",
        destructive: "bg-tint-red text-red-text hover:opacity-85",
        "destructive-plain": "bg-transparent text-red-text hover:bg-tint-red",
        confirm: "bg-tint-green text-green-text hover:opacity-85",
        // Aliases for the pre-2026-11-02 names.
        outline: "bg-tint-accent text-accent-text hover:opacity-85",
        danger: "bg-tint-red text-red-text hover:opacity-85",
        success: "bg-tint-green text-green-text hover:opacity-85",
        successSoft: "bg-tint-green text-green-text hover:opacity-85",
      },
      size: {
        sm: "min-h-8 px-2.5 text-footnote",
        md: "min-h-target px-3.5 text-body",
        lg: "min-h-11 px-5 text-headline",
      },
      block: { true: "w-full" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export type ButtonVariant = NonNullable<VariantProps<typeof buttonVariants>["variant"]>;

export interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  /** Render the child element (for example a router `Link`) with button styling. */
  asChild?: boolean;
  leadingIcon?: ReactNode;
  loading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { className, variant, size, block, asChild, leadingIcon, loading = false, disabled, children, ...rest },
  ref,
) {
  const classes = cn(buttonVariants({ variant, size, block }), className);
  if (asChild) {
    return (
      <Slot.Root ref={ref} className={classes} {...rest}>
        {children}
      </Slot.Root>
    );
  }
  return (
    <button ref={ref} disabled={disabled || loading} className={classes} {...rest}>
      {loading ? <Spinner size="sm" className={SPINNER_INHERIT} /> : leadingIcon}
      {children}
    </button>
  );
});

export interface IconButtonProps extends Omit<ButtonProps, "leadingIcon" | "children"> {
  /** Required: the accessible name, because the button shows only an icon. */
  label: string;
  icon: ReactNode;
}

export const IconButton = forwardRef<HTMLButtonElement, IconButtonProps>(function IconButton(
  { label, icon, className, variant = "ghost", size, type = "button", ...rest },
  ref,
) {
  return (
    <Button
      ref={ref}
      aria-label={label}
      title={label}
      variant={variant}
      size={size}
      type={type}
      className={cn("aspect-square px-0", size === "sm" ? "w-8" : "min-w-target", className)}
      {...rest}
    >
      {icon}
    </Button>
  );
});
