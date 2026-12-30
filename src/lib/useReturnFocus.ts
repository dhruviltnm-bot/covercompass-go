import { useMemo, useRef } from "react";

/**
 * Radix returns focus only to a <Dialog.Trigger>. Our dialogs are controlled without one, so this
 * remembers what had focus as the dialog opens and restores it on close (WCAG 2.4.3). Spread the
 * result onto <Dialog.Content>. Ported from the reference project.
 */
export function useReturnFocus(): {
  onOpenAutoFocus: () => void;
  onCloseAutoFocus: (event: Event) => void;
} {
  const previous = useRef<HTMLElement | null>(null);
  return useMemo(
    () => ({
      onOpenAutoFocus: () => {
        previous.current =
          document.activeElement instanceof HTMLElement ? document.activeElement : null;
      },
      onCloseAutoFocus: (event: Event) => {
        const el = previous.current;
        previous.current = null;
        if (el && el.isConnected && el !== document.body) {
          event.preventDefault();
          el.focus();
        }
      },
    }),
    [],
  );
}
