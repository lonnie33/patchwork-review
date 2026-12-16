import { describe, expect, it } from "vitest";
import {
  approvalBlockers,
  classifyCheck,
  exportMarkdown,
  MAX_SOURCE_LENGTH,
  parseWorkspace,
  updateSources,
} from "../src/model";
import { sampleWorkspace } from "../src/sample";

describe("review file validation", () => {
  it("round-trips an entire workspace without losing review evidence", () => {
    const workspace = sampleWorkspace();
    expect(parseWorkspace(JSON.stringify(workspace))).toEqual(workspace);
  });
  it.each(["{broken", "null", '{"version":99}'])(
    "rejects malformed or unsupported imports: %s",
    (value) => {
      expect(() => parseWorkspace(value)).toThrow();
    },
  );
  it("rejects duplicate file identifiers", () => {
    const workspace = sampleWorkspace();
    workspace.files[1].id = workspace.files[0].id;
    expect(() => parseWorkspace(JSON.stringify(workspace))).toThrow(/Duplicate/);
  });
  it("rejects dangling and invalid line anchors", () => {
    const workspace = sampleWorkspace();
    workspace.findings[0].fileId = "missing-file";
    expect(() => parseWorkspace(JSON.stringify(workspace))).toThrow(/unknown file or line/);
    workspace.findings[0].fileId = "client";
    workspace.findings[0].line = 500;
    expect(() => parseWorkspace(JSON.stringify(workspace))).toThrow(/unknown file or line/);
  });
  it("rejects approvals that contradict failed checks or blocking findings", () => {
    const workspace = sampleWorkspace();
    workspace.decision = "approved";
    expect(() => parseWorkspace(JSON.stringify(workspace))).toThrow(/Approval/);
  });
  it("rejects oversized sources and unknown fields", () => {
    const workspace = sampleWorkspace();
    workspace.files[0].after = "x".repeat(MAX_SOURCE_LENGTH + 1);
    expect(() => parseWorkspace(JSON.stringify(workspace))).toThrow();
    expect(() =>
      parseWorkspace(JSON.stringify({ ...sampleWorkspace(), script: "execute me" })),
    ).toThrow();
  });
  it("treats markup inside a source or note as ordinary data", () => {
    const workspace = sampleWorkspace();
    workspace.files[0].after = '<img src=x onerror="alert(1)">\n'.repeat(20);
    workspace.findings[0].message = "<script>alert(1)</script>";
    expect(parseWorkspace(JSON.stringify(workspace)).findings[0].message).toContain("<script>");
    expect(exportMarkdown(workspace)).toContain("\\<script\\>");
  });
});

describe("review decisions and source changes", () => {
  it("identifies regressions separately from fixes and new checks", () => {
    expect(sampleWorkspace().checks.map(classifyCheck)).toEqual([
      "unchanged",
      "fixed",
      "fixed",
      "regression",
      "new",
    ]);
  });
  it("clears approval and makes previous evidence stale after editing", () => {
    const workspace = sampleWorkspace();
    workspace.checks = workspace.checks.map((check) => ({ ...check, after: "pass" }));
    workspace.findings[0].resolved = true;
    workspace.decision = "approved";
    const next = updateSources(workspace, "client", workspace.files[0].before, "changed();\n");
    expect(next.decision).toBe("pending");
    expect(next.findings[0].outdated).toBe(true);
    expect(next.checks.every((check) => check.after === "missing")).toBe(true);
    expect(() => parseWorkspace(JSON.stringify(next))).not.toThrow();
    expect(approvalBlockers(next).length).toBeGreaterThan(0);
  });
  it("also invalidates baseline check evidence when the baseline changes", () => {
    const workspace = sampleWorkspace();
    const next = updateSources(workspace, "client", "new baseline", workspace.files[0].after);
    expect(next.checks.every((check) => check.before === "missing")).toBe(true);
  });
  it("does not invalidate anything when sources are unchanged", () => {
    const workspace = sampleWorkspace();
    expect(
      updateSources(workspace, "client", workspace.files[0].before, workspace.files[0].after),
    ).toBe(workspace);
  });
  it("keeps proposed evidence and findings current when only the baseline changes", () => {
    const workspace = sampleWorkspace();
    workspace.findings.push({ ...workspace.findings[0], id: "base-note", side: "before" });
    const next = updateSources(workspace, "client", "new baseline\n", workspace.files[0].after);
    expect(next.checks.map((check) => check.after)).toEqual(
      workspace.checks.map((check) => check.after),
    );
    expect(next.findings[0].outdated).toBe(false);
    expect(next.checks.map((check) => check.detail)).toEqual(
      workspace.checks.map((check) => check.detail),
    );
    expect(next.findings[1].outdated).toBe(true);
    expect(next.decision).toBe("pending");
  });
  it("keeps baseline evidence and unrelated findings when only proposed code changes", () => {
    const workspace = sampleWorkspace();
    workspace.findings.push({ ...workspace.findings[0], id: "base-note", side: "before" });
    workspace.findings.push({
      ...workspace.findings[0],
      id: "other-note",
      fileId: workspace.files[1].id,
      line: 1,
    });
    const next = updateSources(workspace, "client", workspace.files[0].before, "changed();\n");
    expect(next.checks.map((check) => check.before)).toEqual(
      workspace.checks.map((check) => check.before),
    );
    expect(next.findings.map((finding) => finding.outdated)).toEqual([true, false, false]);
  });
  it("allows approval when checks pass and blocking findings are resolved", () => {
    const workspace = sampleWorkspace();
    workspace.checks.forEach((check) => {
      check.after = "pass";
    });
    workspace.findings[0].resolved = true;
    workspace.decision = "approved";
    expect(approvalBlockers(workspace)).toEqual([]);
    expect(parseWorkspace(JSON.stringify(workspace)).decision).toBe("approved");
  });
  it("includes evidence, finding anchors, and provenance limits in reports", () => {
    const report = exportMarkdown(sampleWorkspace());
    expect(report).toContain("src/client.ts:16 (after)");
    expect(report).toContain("regression");
    expect(report).toContain("does not execute code or verify CI provenance");
  });
  it("exports check diagnostics as escaped text associated with their check", () => {
    const workspace = sampleWorkspace();
    workspace.checks = [
      {
        name: "HTTP [response]",
        before: "pass",
        after: "fail",
        detail: "Expected 503 rejection.\r\n<script>unexpected success</script> | retry",
      },
      { name: "No diagnostics", before: "pass", after: "pass", detail: " \n " },
    ];
    const report = exportMarkdown(workspace);
    expect(report).toContain("## Check details");
    expect(report).toContain("### HTTP \\[response\\]");
    expect(report).toContain(
      "Expected 503 rejection. \\<script\\>unexpected success\\</script\\> \\| retry",
    );
    expect(report).not.toContain("### No diagnostics");
  });
  it("omits an empty diagnostic section", () => {
    const workspace = sampleWorkspace();
    workspace.checks.forEach((check) => {
      check.detail = "";
    });
    expect(exportMarkdown(workspace)).not.toContain("## Check details");
  });
});
