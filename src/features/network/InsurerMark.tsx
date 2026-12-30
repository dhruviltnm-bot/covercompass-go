import { Building2 } from "lucide-react";
import type { NetworkInsurer } from "@/api/types";

/** An insurer's logo, or a building icon when it hasn't added one. */
export function InsurerMark({ insurer }: { insurer: Pick<NetworkInsurer, "logo"> }) {
  if (insurer.logo) {
    return <img src={insurer.logo} alt="" className="h-6 max-w-[3.5rem] rounded object-contain" />;
  }
  return (
    <span aria-hidden className="flex size-6 shrink-0 items-center justify-center rounded bg-fill text-label-tertiary">
      <Building2 className="size-3.5" />
    </span>
  );
}
