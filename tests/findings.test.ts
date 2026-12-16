import { describe, expect, it } from "vitest";
import { DEFAULT_FINDING_FILTERS, filterFindings } from "../src/findings";
import { sampleWorkspace } from "../src/sample";

describe("finding filters", () => {
  const workspace = sampleWorkspace();
  workspace.findings.push({
    ...workspace.findings[0],
    id: "resolved-test",
    fileId: workspace.files[1].id,
    resolved: true,
    message: "Timer cleanup verified",
  });
  it("retains original order without changing the workspace", () => {
    const snapshot = JSON.stringify(workspace);
    expect(filterFindings(workspace, "client", DEFAULT_FINDING_FILTERS)).toEqual(
      workspace.findings,
    );
    expect(JSON.stringify(workspace)).toBe(snapshot);
  });
  it("combines current-file and resolution filters", () => {
    expect(
      filterFindings(workspace, "client", { scope: "current", status: "open", query: "" }).map(
        (finding) => finding.id,
      ),
    ).toEqual([workspace.findings[0].id]);
    expect(
      filterFindings(workspace, "client", { scope: "current", status: "resolved", query: "" }),
    ).toEqual([]);
  });
  it("matches messages and paths without case or surrounding whitespace sensitivity", () => {
    expect(
      filterFindings(workspace, "client", {
        ...DEFAULT_FINDING_FILTERS,
        query: " TIMER CLEANUP ",
      }).map((finding) => finding.id),
    ).toEqual(["resolved-test"]);
    expect(
      filterFindings(workspace, "client", { ...DEFAULT_FINDING_FILTERS, query: "SRC/CLIENT.TS" }),
    ).toHaveLength(1);
  });
  it("returns no matches for a literal absent search", () => {
    expect(
      filterFindings(workspace, "client", { ...DEFAULT_FINDING_FILTERS, query: "[not a regex]" }),
    ).toEqual([]);
  });
});
