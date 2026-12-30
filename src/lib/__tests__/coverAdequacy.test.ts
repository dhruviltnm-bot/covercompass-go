import { describe, expect, it } from "vitest";
import {
  COVER_CONFIG,
  coverLabel,
  expectedCovers,
  inForce,
  policyProblems,
  scoreCover,
} from "@/lib/coverAdequacy";
import type { CoverPolicy } from "@/api/types";

const makePolicy = (overrides: Partial<CoverPolicy>): CoverPolicy => ({
  id: "p1",
  document_id: "d1",
  document_name: "policy.pdf",
  cover: "public_liability",
  insurer: "Acme Insurer",
  limit: 5_000_000,
  extensions: [],
  start_date: "2026-01-01",
  expiry_date: "2026-12-31",
  example: false,
  ...overrides,
});

describe("coverAdequacy", () => {
  it("resolves cover labels and industry-specific expected covers", () => {
    expect(coverLabel("employers_liability")).toBe("Employers' liability");
    expect(coverLabel("unknown_key")).toBe("Other cover");

    const baseKeys = expectedCovers(null).map((c) => c.key);
    expect(baseKeys).toContain("employers_liability");
    expect(baseKeys).not.toContain("goods_in_transit");

    const transportKeys = expectedCovers("transport").map((c) => c.key);
    expect(transportKeys).toContain("motor");
    expect(transportKeys).toContain("goods_in_transit");
  });

  it("validates incomplete and invalid policies", () => {
    expect(policyProblems(makePolicy({}))).toEqual([]);
    expect(
      policyProblems(
        makePolicy({
          cover: null,
          limit: null,
          start_date: "2026-12-31",
          expiry_date: "2026-01-01",
        }),
      ),
    ).toEqual(["Choose the type of cover.", "The expiry date is before the start date."]);
    expect(policyProblems(makePolicy({ cover: "public_liability", limit: 0 }))).toContain(
      "The limit must be more than £0.",
    );
    expect(policyProblems(makePolicy({ cover: "public_liability", limit: null }))).toContain(
      "Enter the limit.",
    );
  });

  it("checks whether a policy is in force on a given date", () => {
    const policy = makePolicy({ start_date: "2026-01-01", expiry_date: "2026-12-31" });
    expect(inForce(policy, "2025-12-31")).toBe(false);
    expect(inForce(policy, "2026-01-01")).toBe(true);
    expect(inForce(policy, "2026-12-31")).toBe(true);
    expect(inForce(policy, "2027-01-01")).toBe(false);
  });

  it("returns null when no policies are supplied", () => {
    expect(scoreCover([], null, "2026-06-01")).toBeNull();
  });

  it("scores full, low-limit, expired, not-started, and duplicate policies deterministically", () => {
    const allBasePolicies = expectedCovers(null).map((c, idx) =>
      makePolicy({
        id: `p-${idx}`,
        cover: c.key,
        limit: c.minimum ?? 1_000_000,
      }),
    );
    const fullScore = scoreCover(allBasePolicies, null, "2026-06-01");
    expect(fullScore?.total).toBe(100);
    expect(fullScore?.gaps).toEqual([]);
    expect(fullScore?.rules_version).toBe(COVER_CONFIG.version);

    const mixed = allBasePolicies.map((p) => {
      if (p.cover === "public_liability") return { ...p, limit: 2_500_000 };
      if (p.cover === "cyber") return { ...p, expiry_date: "2026-05-01" };
      if (p.cover === "legal_expenses")
        return { ...p, start_date: "2026-07-01", expiry_date: "2027-06-30" };
      return p;
    });
    // Add a second higher-limit public liability policy: should use the higher limit (held).
    mixed.push(makePolicy({ id: "pl-high", cover: "public_liability", limit: 5_000_000 }));

    const result = scoreCover(mixed, null, "2026-06-01")!;
    expect(result.rows.find((r) => r.key === "public_liability")?.status).toBe("held");
    expect(result.rows.find((r) => r.key === "cyber")?.status).toBe("expired");
    expect(result.rows.find((r) => r.key === "legal_expenses")?.status).toBe("not_started");
    expect(result.gaps.map((g) => g.key)).toEqual(["cyber", "legal_expenses"]);
    expect(result.total).toBeLessThan(100);
  });
});
