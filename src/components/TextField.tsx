import { forwardRef, type InputHTMLAttributes, type ReactNode } from "react";
import { cx } from "@/lib/utils";
import {
  ERROR_CLASSES,
  HINT_CLASSES,
  LABEL_CLASSES,
  FIELD_HEIGHT,
  controlClasses,
  fieldId,
} from "@/components/fieldStyles";

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  error?: string;
  helperText?: ReactNode;
  hideLabel?: boolean;
  containerClassName?: string;
}

export const TextField = forwardRef<HTMLInputElement, TextFieldProps>(
  (
    { label, error, helperText, hideLabel, containerClassName, id, className, required, ...rest },
    ref,
  ) => {
    const inputId = fieldId(id, label);
    return (
      <div className={containerClassName}>
        <label htmlFor={inputId} className={cx(LABEL_CLASSES, hideLabel && "sr-only")}>
          {label}
          {required && <span className="ml-0.5 text-red-text">*</span>}
        </label>
        <input
          ref={ref}
          id={inputId}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-error` : helperText ? `${inputId}-hint` : undefined}
          className={cx(controlClasses(Boolean(error)), FIELD_HEIGHT, className)}
          {...rest}
        />
        {error ? (
          <p id={`${inputId}-error`} className={ERROR_CLASSES} role="alert">
            {error}
          </p>
        ) : (
          helperText && (
            <p id={`${inputId}-hint`} className={HINT_CLASSES}>
              {helperText}
            </p>
          )
        )}
      </div>
    );
  },
);
TextField.displayName = "TextField";
