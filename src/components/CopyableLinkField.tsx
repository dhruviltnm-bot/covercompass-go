import { useEffect, useRef, useState } from "react";
import { Check, Copy } from "lucide-react";
import { Button } from "@/components/Button";
import {
  ERROR_CLASSES,
  LABEL_CLASSES,
  FIELD_HEIGHT,
  controlClasses,
} from "@/components/fieldStyles";
import { cx } from "@/lib/utils";

type CopyState = "idle" | "copied" | "failed";

/**
 * A readonly input + Copy button, used for invitation-link fallbacks. `navigator.clipboard` is
 * only defined in a secure context (HTTPS, or localhost) — this app is deployed HTTP-only
 * (CLAUDE.md §3), so it's `undefined` there and a bare `.writeText()` call throws unguarded with
 * no visible feedback. This falls back to the `execCommand("copy")` legacy path (via the input's
 * own text selection) whenever the Clipboard API is unavailable or rejects, and always reports
 * success/failure on the button itself.
 */
export function CopyableLinkField({ label, value }: { label: string; value: string }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<CopyState>("idle");
  const resetTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    return () => clearTimeout(resetTimer.current);
  }, []);

  const reportResult = (result: CopyState) => {
    setState(result);
    clearTimeout(resetTimer.current);
    resetTimer.current = setTimeout(() => setState("idle"), 2000);
  };

  const copyWithFallback = (): boolean => {
    const input = inputRef.current;
    if (!input) return false;
    input.focus();
    input.select();
    try {
      return document.execCommand("copy");
    } catch {
      return false;
    }
  };

  const handleCopy = async () => {
    if (!value) return;
    if (navigator.clipboard?.writeText) {
      try {
        await navigator.clipboard.writeText(value);
        reportResult("copied");
        return;
      } catch {
        // Fall through to the legacy fallback below.
      }
    }
    reportResult(copyWithFallback() ? "copied" : "failed");
  };

  return (
    <div>
      <label className={LABEL_CLASSES}>{label}</label>
      <div className="flex gap-2">
        <input
          ref={inputRef}
          readOnly
          value={value}
          onFocus={(e) => e.currentTarget.select()}
          className={cx(
            controlClasses(false),
            FIELD_HEIGHT,
            "bg-bg-elevated text-footnote text-label",
          )}
        />
        <Button
          type="button"
          variant={state === "copied" ? "confirm" : "tinted"}
          onClick={handleCopy}
          leadingIcon={state === "copied" ? <Check aria-hidden /> : <Copy aria-hidden />}
        >
          {state === "copied" ? "Copied" : state === "failed" ? "Copy failed" : "Copy"}
        </Button>
      </div>
      {state === "failed" && (
        <p className={ERROR_CLASSES} role="alert">
          Couldn't copy automatically — select the text above and copy it manually.
        </p>
      )}
    </div>
  );
}
