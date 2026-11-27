import { describe, expect, it } from "vitest";
import { csvCell, csvLine } from "../../src/lib/csv";
import { parseRange } from "../../src/lib/reports";
import { can } from "../../src/lib/permissions";

const TZ = "America/New_York";
describe("report date ranges", () => {
  it("defaults to the last 30 days ending today in shop time", () => {
    // 2026-12-02 03:00 UTC is still Dec 1 evening in New York
    const r = parseRange(null, null, TZ, new Date("2026-12-02T03:00:00Z"));
    expect(r.to).toBe("2026-12-01");
    expect(r.from).toBe("2026-11-02");
  });
  it("covers whole shop-local days (winter = UTC-5)", () => {
    const r = parseRange("2026-12-01", "2026-12-01", TZ);
    expect(r.start.toISOString()).toBe("2026-12-01T05:00:00.000Z");
    expect(r.endExclusive.toISOString()).toBe("2026-12-02T05:00:00.000Z");
  });
  it("handles the daylight-saving day (23 hours)", () => {
    const r = parseRange("2026-03-08", "2026-03-08", TZ);
    expect(r.endExclusive.getTime() - r.start.getTime()).toBe(23 * 3600 * 1000);
  });
  it("refuses bad, reversed and huge ranges", () => {
    expect(() => parseRange("2026-13-01", null, TZ)).toThrow();
    expect(() => parseRange("2026-12-05", "2026-12-01", TZ)).toThrow();
    expect(() => parseRange("2020-01-01", "2026-12-01", TZ)).toThrow();
    expect(() => parseRange("not-a-date", "2026-12-01", TZ)).toThrow();
  });
});

describe("csv safety", () => {
  it("neutralises spreadsheet formulas and quotes", () => {
    expect(csvCell("=HYPERLINK(\"x\")")).toBe(`"'=HYPERLINK(""x"")"`);
    expect(csvCell("+1 555")).toBe(`"'+1 555"`);
    expect(csvCell(null)).toBe('""');
    expect(csvLine(["a,b", 5])).toBe('"a,b","5"');
  });
});

describe("who can see reports", () => {
  it("money reports are owner and manager only; the dashboard is for all staff", () => {
    expect(can("manager", "reports.view")).toBe(true);
    expect(can("staff", "reports.view")).toBe(false);
    expect(can("support", "reports.view")).toBe(false);
    expect(can("support", "dashboard.view")).toBe(true);
    expect(can("customer", "dashboard.view")).toBe(false);
    expect(can("staff", "audit.view")).toBe(false);
  });
});
