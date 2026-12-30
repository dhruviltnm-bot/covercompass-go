import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * Class composition, ported from the reference project (cc-poc-frontend/packages/ui/src/lib/cn.ts).
 * tailwind-merge is taught the custom type, radius and shadow scales (tailwind.config.js), so
 * `text-title-1` (a size) and `text-label` (a colour) are not treated as conflicting classes, and a
 * later class genuinely overrides an earlier one (`cn("p-6", padded === false && "p-0")`).
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "large-title",
            "title-1",
            "title-2",
            "title-3",
            "headline",
            "body",
            "callout",
            "subheadline",
            "footnote",
            "caption",
          ],
        },
      ],
      shadow: [
        {
          shadow: [
            "float",
            "focus",
            "raised",
            "card",
            "card-lift",
            "turn",
            "turn-other",
            "turn-done",
          ],
        },
      ],
    },
    theme: {
      borderRadius: ["control", "card", "sheet"],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
