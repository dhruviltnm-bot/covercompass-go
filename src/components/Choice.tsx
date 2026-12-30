import { useId, type ReactNode } from "react";
import { Check } from "lucide-react";
import {
  Checkbox as RCheckbox,
  RadioGroup as RRadio,
  Switch as RSwitch,
  ToggleGroup,
} from "radix-ui";
import { cn } from "@/lib/cn";

/*
 * Choice controls ported from the reference project
 * (cc-poc-frontend/packages/ui/src/components/Choice/Choice.tsx, 2026-11-02).
 */

export function Checkbox({
  label,
  description,
  checked,
  onCheckedChange,
  disabled,
  id,
  className,
}: {
  label: ReactNode;
  description?: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  className?: string;
}) {
  const autoId = useId();
  const cid = id ?? autoId;
  return (
    <div className={cn("flex items-start gap-2.5", className)}>
      <RCheckbox.Root
        id={cid}
        checked={checked}
        disabled={disabled}
        onCheckedChange={(v) => onCheckedChange(v === true)}
        aria-describedby={description ? `${cid}-desc` : undefined}
        className={cn(
          "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-[6px] border-[1.5px] border-control-border bg-bg-elevated",
          "data-[state=checked]:border-accent data-[state=checked]:bg-accent-fill data-[state=checked]:text-on-accent",
          "disabled:opacity-40",
        )}
      >
        <RCheckbox.Indicator>
          <Check className="size-3.5" strokeWidth={3} aria-hidden />
        </RCheckbox.Indicator>
      </RCheckbox.Root>
      <div className="flex flex-col gap-0.5">
        <label htmlFor={cid} className="text-body text-label">
          {label}
        </label>
        {description ? (
          <p id={`${cid}-desc`} className="text-footnote text-label-secondary">
            {description}
          </p>
        ) : null}
      </div>
    </div>
  );
}

export interface ChoiceOption<V extends string = string> {
  value: V;
  label: ReactNode;
  description?: ReactNode;
  disabled?: boolean;
}

/** A fieldset of radios. A yes/no question is this component with two options. */
export function RadioGroup<V extends string = string>({
  legend,
  hint,
  options,
  value,
  onValueChange,
  orientation = "vertical",
  disabled,
  className,
}: {
  legend: ReactNode;
  hint?: ReactNode;
  options: ChoiceOption<V>[];
  value: V | null;
  onValueChange: (value: V) => void;
  orientation?: "horizontal" | "vertical";
  disabled?: boolean;
  className?: string;
}) {
  const id = useId();
  return (
    <fieldset className={cn("flex flex-col gap-2", className)} disabled={disabled}>
      <legend className="mb-1 text-headline text-label">{legend}</legend>
      {hint ? (
        <p id={`${id}-hint`} className="-mt-1 text-footnote text-label-secondary">
          {hint}
        </p>
      ) : null}
      <RRadio.Root
        value={value ?? ""}
        onValueChange={(v) => onValueChange(v as V)}
        orientation={orientation}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className={cn("flex gap-3", orientation === "vertical" ? "flex-col" : "flex-row flex-wrap")}
      >
        {options.map((o) => {
          const oid = `${id}-${o.value}`;
          return (
            <div key={o.value} className="flex items-start gap-2.5">
              <RRadio.Item
                id={oid}
                value={o.value}
                disabled={o.disabled}
                className={cn(
                  "mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border-[1.5px] border-control-border bg-bg-elevated",
                  "data-[state=checked]:border-accent disabled:opacity-40",
                )}
              >
                <RRadio.Indicator className="size-2.5 rounded-full bg-accent" />
              </RRadio.Item>
              <label htmlFor={oid} className="flex flex-col text-body text-label">
                {o.label}
                {o.description ? (
                  <span className="text-footnote text-label-secondary">{o.description}</span>
                ) : null}
              </label>
            </div>
          );
        })}
      </RRadio.Root>
    </fieldset>
  );
}

export function Switch({
  label,
  checked,
  onCheckedChange,
  disabled,
  className,
}: {
  label: ReactNode;
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  className?: string;
}) {
  const id = useId();
  return (
    <div className={cn("inline-flex items-center gap-2.5", className)}>
      <RSwitch.Root
        id={id}
        checked={checked}
        onCheckedChange={onCheckedChange}
        disabled={disabled}
        className={cn(
          "relative inline-flex h-[1.5rem] w-[2.5rem] shrink-0 items-center rounded-full border-[1.5px] border-control-border bg-fill transition-colors duration-200",
          "disabled:opacity-40 data-[state=checked]:border-accent data-[state=checked]:bg-accent-fill",
        )}
      >
        <RSwitch.Thumb
          className={cn(
            "block size-[1.125rem] translate-x-0.5 rounded-full bg-on-accent shadow-raised transition-transform duration-200 ease-spring",
            "data-[state=checked]:translate-x-[1.0625rem]",
          )}
        />
      </RSwitch.Root>
      <label htmlFor={id} className="text-body text-label">
        {label}
      </label>
    </div>
  );
}

/** Sub-view tabs and small option sets: a tinted track, the selected item raised in white. */
export function SegmentedControl<V extends string = string>({
  label,
  options,
  value,
  onValueChange,
  className,
}: {
  /** Accessible name for the group, e.g. "View". */
  label: string;
  options: { value: V; label: ReactNode; disabled?: boolean }[];
  value: V;
  onValueChange: (value: V) => void;
  className?: string;
}) {
  return (
    <ToggleGroup.Root
      type="single"
      aria-label={label}
      value={value}
      onValueChange={(v) => {
        if (v) onValueChange(v as V);
      }}
      className={cn(
        "inline-flex max-w-full overflow-x-auto rounded-control bg-fill p-0.5",
        className,
      )}
    >
      {options.map((o) => (
        <ToggleGroup.Item
          key={o.value}
          value={o.value}
          disabled={o.disabled}
          className={cn(
            "inline-flex min-h-8 items-center gap-1.5 whitespace-nowrap rounded-[7px] px-3 text-footnote font-medium text-label",
            "data-[state=on]:bg-bg-elevated data-[state=on]:shadow-raised disabled:opacity-40",
          )}
        >
          {o.label}
        </ToggleGroup.Item>
      ))}
    </ToggleGroup.Root>
  );
}
