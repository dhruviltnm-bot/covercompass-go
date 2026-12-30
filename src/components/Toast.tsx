import { useCallback, useState, type ReactNode } from "react";
import { X } from "lucide-react";
import { Toast as RToast } from "radix-ui";
import { IconButton } from "@/components/Button";
import { ToastContext, type ShowToast } from "@/components/toastContext";

interface ToastItem {
  id: number;
  message: ReactNode;
}

/**
 * Small bottom-centre toast on the navy hero surface, auto-dismissed after 2.5 seconds and announced
 * politely (reference project `Toast/Toast.tsx`). A new toast replaces the one showing, so several
 * quick confirmations never stack. Errors stay as inline `Alert`s, never toasts (CLAUDE.md §8).
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const show = useCallback<ShowToast>((message) => {
    setItems([{ id: Date.now() + Math.random(), message }]);
  }, []);

  return (
    <ToastContext.Provider value={show}>
      <RToast.Provider duration={2500} swipeDirection="down">
        {children}
        {items.map((item) => (
          <RToast.Root
            key={item.id}
            type="foreground"
            onOpenChange={(open) => {
              if (!open) setItems((prev) => prev.filter((i) => i.id !== item.id));
            }}
            className="hero-band flex animate-pop-in items-center gap-2 rounded-full border border-separator py-2 pl-5 pr-2 text-subheadline font-medium shadow-float"
          >
            <RToast.Description className="min-w-0 flex-1">{item.message}</RToast.Description>
            <RToast.Close asChild>
              <IconButton
                label="Dismiss"
                icon={<X aria-hidden />}
                size="sm"
                className="text-label"
              />
            </RToast.Close>
          </RToast.Root>
        ))}
        <RToast.Viewport className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+1.5rem)] z-[60] mx-auto flex w-max max-w-[calc(100vw-2rem)] flex-col items-center gap-2 outline-none" />
      </RToast.Provider>
    </ToastContext.Provider>
  );
}
