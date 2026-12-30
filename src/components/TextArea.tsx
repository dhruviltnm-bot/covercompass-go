import { forwardRef, type ReactNode, type TextareaHTMLAttributes } from "react";
import { cx } from "@/lib/utils";
import {
  ERROR_CLASSES,
  HINT_CLASSES,
  LABEL_CLASSES,
  controlClasses,
  fieldId,
} from "@/components/fieldStyles";

interface TextAreaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label: string;
  error?: string;
  helperText?: ReactNode;
  hideLabel?: boolean;
  containerClassName?: string;
}

export const TextArea = forwardRef<HTMLTextAreaElement, TextAreaProps>(
  (
    {
      label,
      error,
      helperText,
      hideLabel,
      containerClassName,
      id,
      className,
      required,
      rows = 4,
      ...rest
    },
    ref,
  ) => {
    const inputId = fieldId(id, label);
    return (
      <div className={containerClassName}>
        <label htmlFor={inputId} className={cx(LABEL_CLASSES, hideLabel && "sr-only")}>
          {label}
          {required && <span className="ml-0.5 text-red-text">*</span>}
        </label>
        <textarea
          ref={ref}
          id={inputId}
          rows={rows}
          required={required}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${inputId}-error` : helperText ? `${inputId}-hint` : undefined}
          className={cx(controlClasses(Boolean(error)), "py-2.5", className)}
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
TextArea.displayName = "TextArea";
