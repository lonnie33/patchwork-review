import { describe, expect, it } from "vitest";
import { buildDiff, splitRows } from "../src/diff";

describe("line comparison", () => {
  it("keeps independent old and new line numbers across changes", () => {
    const rows = buildDiff("one\ntwo\nthree\n", "one\nchanged\nextra\nthree\n");
    expect(rows.filter((row) => row.kind === "add").map((row) => row.after)).toEqual([2, 3]);
    expect(rows.filter((row) => row.kind === "remove").map((row) => row.before)).toEqual([2]);
    expect(rows.at(-1)).toMatchObject({ text: "three", before: 3, after: 4 });
  });
  it("aligns unequal change blocks without inventing line numbers", () => {
    const rows = splitRows(buildDiff("a\nb\n", "a\nx\ny\n"));
    expect(rows[1].left).toMatchObject({ before: 2, kind: "remove" });
    expect(rows[1].right).toMatchObject({ after: 2, kind: "add" });
    expect(rows[2].left).toBeNull();
    expect(rows[2].right).toMatchObject({ after: 3 });
  });
  it("handles empty files, blank lines, and deleted files", () => {
    expect(buildDiff("", "")).toEqual([]);
    expect(buildDiff("", "\n")).toHaveLength(1);
    expect(buildDiff("removed\n", "")[0]).toMatchObject({ kind: "remove", before: 1, after: null });
  });
  it("distinguishes a missing final newline", () => {
    expect(buildDiff("a\n", "a").some((row) => row.kind === "add" && row.noNewline)).toBe(true);
  });
  it("retains source markup as text", () => {
    expect(buildDiff("", "<script>run()</script>\n")[0].text).toBe("<script>run()</script>");
  });
});
