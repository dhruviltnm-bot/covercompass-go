import { forwardRef, type ReactNode, type SelectHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";
import { cx } from "@/lib/utils";
import {
  ERROR_CLASSES,
  HINT_CLASSES,
  LABEL_CLASSES,
  FIELD_HEIGHT,
  controlClasses,
  fieldId,
} from "@/components/fieldStyles";

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  error?: string;
  options: Array<{ value: string; label: string }>;
  placeholder?: string;
  /** Renders a red asterisk after the label, for a field the user must fill in to proceed. */
  required?: boolean;
  helperText?: ReactNode;
  hideLabel?: boolean;
  containerClassName?: string;
}

/** A native select with a drawn chevron, so it is clearly a dropdown in every browser. */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  (
    {
      label,
      error,
      id,
      className,
      options,
      placeholder,
      required,
      helperText,
      hideLabel,
      containerClassName,
      ...rest
    },
    ref,
  ) => {
    const selectId = fieldId(id, label);
    return (
      <div className={containerClassName}>
        <label htmlFor={selectId} className={cx(LABEL_CLASSES, hideLabel && "sr-only")}>
          {label}
          {required && <span className="ml-0.5 text-red-text">*</span>}
        </label>
        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            aria-invalid={error ? true : undefined}
            aria-describedby={
              error ? `${selectId}-error` : helperText ? `${selectId}-hint` : undefined
            }
            className={cx(
              controlClasses(Boolean(error)),
              FIELD_HEIGHT,
              "cursor-pointer appearance-none pr-10",
              placeholder !== undefined && rest.value === "" && "text-label-tertiary",
              className,
            )}
            {...rest}
          >
            {placeholder && (
              <option value="" disabled>
                {placeholder}
              </option>
            )}
            {options.map((option) => (
              <option key={option.value} value={option.value} className="text-label">
                {option.label}
              </option>
            ))}
          </select>
          <ChevronDown
            aria-hidden
            strokeWidth={2}
            className={cx(
              "pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-label-secondary",
              rest.disabled && "opacity-60",
            )}
          />
        </div>
        {error ? (
          <p id={`${selectId}-error`} className={ERROR_CLASSES} role="alert">
            {error}
          </p>
        ) : (
          helperText && (
            <p id={`${selectId}-hint`} className={HINT_CLASSES}>
              {helperText}
            </p>
          )
        )}
      </div>
    );
  },
);
Select.displayName = "Select";
