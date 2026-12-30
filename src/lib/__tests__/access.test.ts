import { describe, expect, it } from "vitest";
import {
  FULL_ACCESS,
  NO_ACCESS,
  VIEW_ACCESS,
  accessSummary,
  areaForApiPath,
  areaForScreen,
  areasFor,
  canEdit,
  canView,
  fullAccessFor,
  normaliseAccess,
} from "@/lib/access";

describe("access", () => {
  it("keeps read-only areas capped at view even in full access", () => {
    expect(FULL_ACCESS.market_intelligence).toBe("view");
    expect(FULL_ACCESS.documents).toBe("view");
    expect(FULL_ACCESS.clients).toBe("full");
    expect(FULL_ACCESS.submissions).toBe("none");

    const underwriterFull = fullAccessFor("underwriter");
    expect(underwriterFull.submissions).toBe("full");
    expect(underwriterFull.clients).toBe("none");
    expect(areasFor("underwriter").map((a) => a.key)).toContain("submissions");
  });

  it("normalises partial or invalid access maps safely", () => {
    const normalised = normaliseAccess(
      {
        clients: "full",
        documents: "full",
        submissions: "full",
        unknown_area: "full",
      },
      "broker",
    );
    expect(normalised.clients).toBe("full");
    expect(normalised.documents).toBe("view");
    expect(normalised.submissions).toBe("none");
    expect("unknown_area" in normalised).toBe(false);
  });

  it("evaluates view/edit permissions and summaries", () => {
    expect(canView(VIEW_ACCESS, "clients")).toBe(true);
    expect(canEdit(VIEW_ACCESS, "clients")).toBe(false);
    expect(canEdit(FULL_ACCESS, "clients")).toBe(true);
    expect(canView(NO_ACCESS, "clients")).toBe(false);

    expect(accessSummary(FULL_ACCESS, "broker")).toBe("Full access");
    expect(accessSummary(VIEW_ACCESS, "broker")).toBe("View only");
    expect(accessSummary(NO_ACCESS, "broker")).toBe("No access");
    expect(accessSummary({ ...NO_ACCESS, clients: "view", emails: "full" }, "broker")).toBe(
      "2 of 12 areas",
    );
  });

  it("maps API paths and screen routes to the right access area", () => {
    expect(areaForApiPath("/submissions/123", "broker")).toBeNull();
    expect(areaForApiPath("/submissions/123", "underwriter")).toBe("submissions");
    expect(areaForApiPath("/placements/1", "broker")).toBe("quote_comparison");
    expect(areaForApiPath("/cover-checks/1", "broker")).toBe("cover_adequacy");

    expect(areaForScreen("/desk", "underwriter")).toBe("submissions");
    expect(areaForScreen("/desk", "broker")).toBeNull();
    expect(areaForScreen("/quote-comparison/new", "broker")).toBe("quote_comparison");
    expect(areaForScreen("/cover-adequacy/abc", "broker")).toBe("cover_adequacy");
    expect(areaForScreen("/settings/templates/1/scoring", "broker")).toBe("settings");
  });
});
