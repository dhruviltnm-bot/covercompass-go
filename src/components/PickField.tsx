import { useId, useState, type KeyboardEvent, type ReactNode } from "react";
import { ChevronDown, Plus, X } from "lucide-react";
import { Select } from "@/components/Select";
import { TextField } from "@/components/TextField";
import { Checkbox } from "@/components/Choice";
import { Popover } from "@/components/Overlay";
import { Button } from "@/components/Button";
import {
  ERROR_CLASSES,
  FIELD_HEIGHT,
  HINT_CLASSES,
  LABEL_CLASSES,
  controlClasses,
} from "@/components/fieldStyles";
import { OTHER } from "@/lib/profileOptions";
import { cx } from "@/lib/utils";

/**
 * A dropdown with an "Other" choice that opens a text box (2026-11-18), for details such as job
 * title where the list can't cover everyone. A saved value that isn't in the list shows as Other
 * with that text, so nothing is lost.
 */
export function SelectWithOther({
  label,
  value,
  onChange,
  options,
  placeholder = "Choose…",
  otherLabel,
  required,
  error,
  helperText,
  disabled,
  containerClassName,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
  placeholder?: string;
  /** Label for the text box, e.g. "Your job title". */
  otherLabel?: string;
  required?: boolean;
  error?: string;
  helperText?: ReactNode;
  disabled?: boolean;
  containerClassName?: string;
}) {
  const listed = options.includes(value);
  const [pickedOther, setPickedOther] = useState(false);
  const other = pickedOther || (value !== "" && !listed);
  const id = useId();
  return (
    <div className={cx("flex flex-col gap-2", containerClassName)}>
      <Select
        id={`${id}-select`}
        label={label}
        required={required}
        disabled={disabled}
        placeholder={placeholder}
        value={other ? OTHER : value}
        onChange={(e) => {
          const next = e.target.value;
          if (next === OTHER) {
            setPickedOther(true);
            if (listed) onChange("");
          } else {
            setPickedOther(false);
            onChange(next);
          }
        }}
        options={[
          ...options.map((o) => ({ value: o, label: o })),
          { value: OTHER, label: "Other…" },
        ]}
        error={other ? undefined : error}
        helperText={other ? undefined : helperText}
      />
      {other && (
        <TextField
          id={`${id}-other`}
          label={otherLabel ?? `${label} (other)`}
          hideLabel
          disabled={disabled}
          autoFocus={pickedOther}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={`Type the ${label.toLowerCase()}`}
          error={error}
          helperText={helperText}
        />
      )}
    </div>
  );
}

/**
 * A dropdown of checkboxes for picking several (2026-11-18), e.g. areas of specialisation. The
 * chosen ones show as removable chips; "Add another" covers anything not in the list.
 */
export function MultiSelectField({
  label,
  values,
  onChange,
  options,
  placeholder = "Choose…",
  helperText,
  error,
  disabled,
  allowOther = true,
}: {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
  options: string[];
  placeholder?: string;
  helperText?: ReactNode;
  error?: string;
  disabled?: boolean;
  allowOther?: boolean;
}) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [extra, setExtra] = useState("");
  const has = (v: string) => values.some((x) => x.toLowerCase() === v.toLowerCase());
  const toggle = (v: string, on: boolean) =>
    onChange(on ? (has(v) ? values : [...values, v]) : values.filter((x) => x !== v));
  // The list, plus anything saved earlier that isn't in it.
  const all = [...options, ...values.filter((v) => !options.includes(v))];
  const addExtra = () => {
    const v = extra.trim();
    if (v && !has(v)) onChange([...values, v]);
    setExtra("");
  };
  const onExtraKey = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") {
      event.preventDefault();
      addExtra();
    }
  };

  return (
    <div className="flex flex-col">
      <span id={`${id}-label`} className={LABEL_CLASSES}>
        {label}
      </span>
      <Popover
        open={open}
        onOpenChange={setOpen}
        className="w-[var(--radix-popover-trigger-width)] min-w-64 p-0"
        trigger={
          <button
            type="button"
            disabled={disabled}
            aria-labelledby={`${id}-label`}
            aria-describedby={error ? `${id}-error` : helperText ? `${id}-hint` : undefined}
            className={cx(
              controlClasses(Boolean(error)),
              FIELD_HEIGHT,
              "relative flex items-center pr-10 text-left",
              values.length === 0 && "text-label-tertiary",
            )}
          >
            <span className="truncate">
              {values.length === 0
                ? placeholder
                : values.length <= 2
                  ? values.join(", ")
                  : `${values.length} chosen`}
            </span>
            <ChevronDown
              aria-hidden
              strokeWidth={2}
              className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-label-secondary"
            />
          </button>
        }
      >
        <ul className="flex max-h-72 flex-col gap-2.5 overflow-y-auto p-4" aria-label={label}>
          {all.map((option) => (
            <li key={option}>
              <Checkbox
                label={option}
                checked={has(option)}
                onCheckedChange={(on) => toggle(option, on)}
              />
            </li>
          ))}
        </ul>
        {allowOther && (
          <div className="flex items-end gap-2 border-t border-separator p-3">
            <TextField
              id={`${id}-extra`}
              label="Add another"
              hideLabel
              containerClassName="flex-1"
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
              onKeyDown={onExtraKey}
              placeholder="Not listed? Type it here"
            />
            <Button
              type="button"
              variant="secondary"
              leadingIcon={<Plus aria-hidden />}
              onClick={addExtra}
              disabled={!extra.trim()}
            >
              Add
            </Button>
          </div>
        )}
      </Popover>
      {values.length > 0 && (
        <ul className="mt-2 flex flex-wrap gap-2">
          {values.map((v) => (
            <li
              key={v}
              className="inline-flex items-center gap-1 rounded-full border border-slate-200 bg-white py-1 pl-3 pr-1.5 text-xs text-slate-700"
            >
              {v}
              {!disabled && (
                <button
                  type="button"
                  aria-label={`Remove ${v}`}
                  onClick={() => toggle(v, false)}
                  className="rounded-full p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
                >
                  <X className="size-3.5" aria-hidden />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
      {error ? (
        <p id={`${id}-error`} className={ERROR_CLASSES} role="alert">
          {error}
        </p>
      ) : (
        helperText && (
          <p id={`${id}-hint`} className={HINT_CLASSES}>
            {helperText}
          </p>
        )
      )}
    </div>
  );
}
