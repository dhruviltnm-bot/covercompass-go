import { useRef, useState, type ReactNode } from "react";
import { Upload as UploadIcon } from "lucide-react";
import { cx } from "@/lib/utils";
import { Button } from "@/components/Button";

const DEFAULT_HINT = "PDF, Word, Excel, PowerPoint, CSV, TXT, RTF, XML, JSON or HTML · up to 20 files";

/**
 * Dashed drop zone in the reference project's `UploadDropzone` style: accent-highlighted on
 * drag-over, with a keyboard-reachable "Choose files" button. The whole zone stays clickable too,
 * as it always was here.
 */
export function FileDropzone({
  onFilesSelected,
  disabled,
  multiple = true,
  title = "Drop files here",
  hint = DEFAULT_HINT,
  accept,
  compact = false,
  className,
}: {
  onFilesSelected: (files: File[]) => void;
  disabled?: boolean;
  multiple?: boolean;
  title?: ReactNode;
  hint?: ReactNode;
  accept?: string;
  /** Tighter padding, for a dropzone inside a dialog or rail. */
  compact?: boolean;
  className?: string;
}) {
  const [isDragging, setIsDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFiles = (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    onFilesSelected(Array.from(fileList));
  };

  return (
    <div
      onDragOver={(e) => {
        e.preventDefault();
        if (!disabled) setIsDragging(true);
      }}
      onDragLeave={() => setIsDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setIsDragging(false);
        if (!disabled) handleFiles(e.dataTransfer.files);
      }}
      onClick={(e) => {
        // The button opens the picker itself; this catches clicks anywhere else in the zone.
        if (!disabled && e.target === e.currentTarget) inputRef.current?.click();
      }}
      data-over={isDragging || undefined}
      aria-disabled={disabled || undefined}
      className={cx(
        "flex cursor-pointer flex-col items-center gap-3 rounded-card border-[1.5px] border-dashed border-control-border bg-bg-elevated text-center transition-colors duration-200",
        "data-[over]:border-accent data-[over]:bg-tint-accent",
        compact ? "px-4 py-5" : "px-6 py-8",
        disabled && "cursor-not-allowed opacity-50",
        className,
      )}
    >
      <UploadIcon className="pointer-events-none size-7 text-accent-text" strokeWidth={1.75} aria-hidden />
      <p className="pointer-events-none text-title-3 text-label">{title}</p>
      {hint ? <p className="pointer-events-none max-w-prose text-subheadline text-label-secondary">{hint}</p> : null}
      <input
        ref={inputRef}
        type="file"
        multiple={multiple}
        accept={accept}
        disabled={disabled}
        aria-label="Choose files"
        className="sr-only"
        tabIndex={-1}
        onChange={(e) => {
          handleFiles(e.target.files);
          e.target.value = "";
        }}
      />
      <Button type="button" variant="tinted" disabled={disabled} onClick={() => inputRef.current?.click()}>
        Choose files
      </Button>
    </div>
  );
}
