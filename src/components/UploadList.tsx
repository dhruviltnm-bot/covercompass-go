import type { ReactNode } from "react";
import { FileText, LoaderCircle } from "lucide-react";
import { ProgressBar } from "@/components/Content";

export interface UploadListItem {
  id: string;
  name: string;
  /** e.g. the file size or document type. */
  meta?: ReactNode;
  /** 0..100 while uploading; omit once uploaded. */
  progress?: number;
  /** Plain-English processing message; shown with a spinner while `processing`. */
  message?: ReactNode;
  processing?: boolean;
  status?: ReactNode;
  /** Trailing action, e.g. Remove or Download. */
  action?: ReactNode;
}

/** A card of document rows (reference project `Upload/UploadList`). */
export function UploadList({
  items,
  label = "Documents",
}: {
  items: UploadListItem[];
  label?: string;
}) {
  return (
    <ul
      aria-label={label}
      className="overflow-hidden rounded-card border border-card-edge bg-bg-elevated shadow-card"
    >
      {items.map((item) => (
        <li key={item.id} className="group/row px-4">
          <div className="flex flex-col gap-3 border-separator py-3 group-[:not(:first-child)]/row:border-t md:flex-row md:items-start">
            <FileText
              className="mt-0.5 hidden size-5 shrink-0 text-label-secondary md:block"
              aria-hidden
            />
            <div className="flex min-w-0 flex-1 flex-col gap-1">
              <span className="break-words text-body text-label">{item.name}</span>
              {item.meta ? (
                <span className="text-footnote text-label-secondary">{item.meta}</span>
              ) : null}
              {item.progress !== undefined ? (
                <ProgressBar
                  label={`Uploading ${item.name}`}
                  value={item.progress}
                  className="mt-1 max-w-72"
                />
              ) : null}
              <div aria-live="polite">
                {item.message ? (
                  <span className="flex items-center gap-1.5 text-footnote text-label-secondary">
                    {item.processing ? (
                      <LoaderCircle className="size-3.5 animate-spin" aria-hidden />
                    ) : null}
                    {item.message}
                  </span>
                ) : null}
              </div>
              {item.status ? <div className="mt-1">{item.status}</div> : null}
            </div>
            {item.action ? <div className="shrink-0">{item.action}</div> : null}
          </div>
        </li>
      ))}
    </ul>
  );
}
