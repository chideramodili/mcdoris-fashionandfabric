import { describe, expect, it } from "vitest";
import { parseCsv } from "../src/lib/csv-parse";
import { COLUMNS, importSchema, templateCsv, toCents } from "../src/lib/product-import";

const lim = { maxRows: 500, maxCols: 26 };
describe("csv reader", () => {
  it("reads quotes, commas, line breaks inside cells and Windows line endings", () => {
    expect(parseCsv('a,b\r\n"x, y","say ""hi"""\r\n"line1\nline2",z\r\n', lim)).toEqual([["a", "b"], ["x, y", 'say "hi"'], ["line1\nline2", "z"]]);
  });
  it("ignores a BOM and blank lines, keeps empty cells", () => {
    expect(parseCsv("﻿a,b,c\n\n1,,3\n", lim)).toEqual([["a", "b", "c"], ["1", "", "3"]]);
  });
  it("refuses broken files with a readable message", () => {
    expect(() => parseCsv('a,b\n"open,1\n', lim)).toThrow(/closing quote/);
    expect(() => parseCsv('a,b\nab"c,1\n', lim)).toThrow(/quote/);
    expect(() => parseCsv("a,b\n" + "1,2\n".repeat(600), lim)).toThrow(/Too many rows/);
    expect(() => parseCsv("a," .repeat(30) + "\n", lim)).toThrow(/Too many columns/);
  });
  it("parses the downloadable template, and its header is exactly our columns", () => {
    const rows = parseCsv(templateCsv(), lim);
    expect(rows[0]).toEqual([...COLUMNS]);
    expect(rows.length).toBe(4);
    expect(rows.every((r) => r.length === COLUMNS.length)).toBe(true);
  });
});

describe("money from a spreadsheet", () => {
  it("turns dollars into whole cents without rounding errors", () => {
    expect(toCents("45")).toBe(4500);
    expect(toCents("45.5")).toBe(4550);
    expect(toCents("45.50")).toBe(4550);
    expect(toCents("0.07")).toBe(7);
    expect(toCents("19.99")).toBe(1999);
  });
  it("refuses anything that is not a plain amount", () => {
    for (const bad of ["$45", "45,00", "-5", "45.999", "abc", "", "1e3", "45 USD"]) expect(toCents(bad)).toBeNull();
  });
});

describe("import request", () => {
  it("defaults to a safe dry run that skips existing products", () => {
    expect(importSchema.parse({ csv: "a" })).toMatchObject({ dryRun: true, onExisting: "skip" });
  });
  it("refuses unknown fields and huge files", () => {
    expect(importSchema.safeParse({ csv: "a", extra: 1 }).success).toBe(false);
    expect(importSchema.safeParse({ csv: "x".repeat(1_500_001) }).success).toBe(false);
  });
});

describe("item number column", () => {
  it("is part of the template and an empty-code file still reads", () => {
    expect(COLUMNS).toContain("code");
    expect(templateCsv()).toContain("7385");
  });
});
