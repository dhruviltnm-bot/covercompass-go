import type { ReactNode } from "react";
import { X } from "lucide-react";
import { Dialog } from "radix-ui";
import { cx } from "@/lib/utils";
import { useReturnFocus } from "@/lib/useReturnFocus";
import { IconButton } from "@/components/Button";

type ModalSize = "md" | "lg" | "xl" | "2xl";

const sizeClasses: Record<ModalSize, string> = {
  md: "md:w-[min(560px,calc(100vw-3rem))]",
  lg: "md:w-[min(720px,calc(100vw-3rem))]",
  xl: "md:w-[min(960px,calc(100vw-3rem))]",
  "2xl": "md:w-[min(1200px,calc(100vw-3rem))]",
};

/**
 * Dialog in the reference project's `Sheet` style (cc-poc-frontend `Overlay/Sheet.tsx`): centred
 * on desktop, a bottom sheet with a grabber on phones. Radix traps focus, returns it on close and
 * closes on Esc. The API is unchanged from the earlier hand-rolled modal (`open`/`onClose`/`title`/
 * `size`), so every existing dialog restyles in place; `footer` renders the reference's hairline
 * action bar (secondary leading, primary trailing) for dialogs that pass one.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  size = "md",
}: {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children: ReactNode;
  footer?: ReactNode;
  size?: ModalSize;
}) {
  const returnFocus = useReturnFocus();
  return (
    <Dialog.Root open={open} onOpenChange={(next) => !next && onClose()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-40 animate-fade-in bg-[rgb(0_0_0/0.35)]" />
        <Dialog.Content
          {...returnFocus}
          className={cx(
            "fixed z-50 flex max-h-[90dvh] flex-col bg-bg-elevated text-label shadow-float outline-none",
            "inset-x-0 bottom-0 animate-sheet-up rounded-t-[20px] pb-[env(safe-area-inset-bottom)]",
            "md:inset-x-auto md:bottom-auto md:left-1/2 md:top-1/2 md:-translate-x-1/2 md:-translate-y-1/2 md:animate-pop-in md:rounded-sheet md:pb-0",
            sizeClasses[size],
          )}
        >
          <div className="mx-auto mt-2 h-1.5 w-9 rounded-full bg-fill md:hidden" aria-hidden />
          <div className="flex items-start justify-between gap-4 px-5 pb-2 pt-4 md:px-6 md:pt-5">
            <div className="flex min-w-0 flex-col gap-1">
              <Dialog.Title className="text-title-3 text-label">{title}</Dialog.Title>
              {description ? (
                <Dialog.Description className="text-subheadline text-label-secondary">
                  {description}
                </Dialog.Description>
              ) : (
                <Dialog.Description className="sr-only">{title}</Dialog.Description>
              )}
            </div>
            <Dialog.Close asChild>
              <IconButton label="Close" icon={<X aria-hidden />} size="sm" />
            </Dialog.Close>
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-2 md:px-6 md:pb-6">
            {children}
          </div>
          {footer ? (
            <div className="flex flex-col-reverse gap-2 border-t border-separator px-5 py-4 md:flex-row md:justify-end md:px-6">
              {footer}
            </div>
          ) : null}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

/**
 * The reference's dialog footer row, for dialogs that keep their actions inside their own form
 * (so a submit button stays in the `<form>`): a hairline, secondary leading, primary trailing.
 */
export function ModalActions({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <div
      className={cx(
        "-mx-5 mt-5 flex flex-col-reverse gap-2 border-t border-separator px-5 pt-4 md:-mx-6 md:flex-row md:justify-end md:px-6",
        className,
      )}
    >
      {children}
    </div>
  );
}
