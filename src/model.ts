import { z } from "zod";

export const MAX_SOURCE_LENGTH = 50_000;
export const MAX_IMPORT_BYTES = 2_000_000;
export const STORAGE_KEY = "patchwork-review:v1";
const status = z.enum(["pass", "fail", "skipped", "missing"]);
const fileSchema = z
  .object({
    id: z.string().min(1).max(80),
    path: z.string().min(1).max(200),
    before: z.string().max(MAX_SOURCE_LENGTH),
    after: z.string().max(MAX_SOURCE_LENGTH),
  })
  .strict();
const findingSchema = z
  .object({
    id: z.string().min(1).max(80),
    fileId: z.string().min(1).max(80),
    side: z.enum(["before", "after"]),
    line: z.number().int().min(1).max(50_001),
    severity: z.enum(["blocker", "major", "minor", "note"]),
    message: z.string().trim().min(1).max(2000),
    resolved: z.boolean(),
    outdated: z.boolean(),
  })
  .strict();
const baseSchema = z
  .object({
    version: z.literal(1),
    title: z.string().trim().min(1).max(120),
    summary: z.string().max(1000),
    files: z.array(fileSchema).min(1).max(12),
    checks: z
      .array(
        z
          .object({
            name: z.string().min(1).max(120),
            before: status,
            after: status,
            detail: z.string().max(1000),
          })
          .strict(),
      )
      .max(50),
    findings: z.array(findingSchema).max(100),
    decision: z.enum(["pending", "changes-requested", "approved"]),
    updatedAt: z.string().datetime(),
  })
  .strict();

export type Workspace = z.infer<typeof baseSchema>;
export type Finding = Workspace["findings"][number];
export type SourceFile = Workspace["files"][number];
export type CheckResult = Workspace["checks"][number];
export type Anchor = Pick<Finding, "fileId" | "side" | "line">;

export function approvalBlockers(workspace: Workspace): string[] {
  const reasons: string[] = [];
  const checks = workspace.checks.filter((check) => check.after !== "pass").length;
  const findings = workspace.findings.filter(
    (finding) =>
      !finding.resolved &&
      (finding.outdated || finding.severity === "blocker" || finding.severity === "major"),
  ).length;
  if (checks) reasons.push(`${checks} check${checks === 1 ? " is" : "s are"} not passing`);
  if (findings)
    reasons.push(
      `${findings} blocking or outdated finding${findings === 1 ? " is" : "s are"} unresolved`,
    );
  return reasons;
}

export function lineCount(source: string): number {
  return Math.max(1, source.split("\n").length - (source.endsWith("\n") ? 1 : 0));
}

export const workspaceSchema = baseSchema.superRefine((workspace, context) => {
  for (const [collection, values] of [
    ["files", workspace.files.map((file) => file.id)],
    ["findings", workspace.findings.map((finding) => finding.id)],
    ["checks", workspace.checks.map((check) => check.name)],
  ] as const) {
    if (new Set(values).size !== values.length) {
      context.addIssue({
        code: "custom",
        path: [collection],
        message: "Duplicate identifiers are not allowed",
      });
    }
  }
  workspace.findings.forEach((finding, index) => {
    const file = workspace.files.find((item) => item.id === finding.fileId);
    if (!file || (!finding.outdated && finding.line > lineCount(file[finding.side]))) {
      context.addIssue({
        code: "custom",
        path: ["findings", index],
        message: "Finding points to an unknown file or line",
      });
    }
  });
  if (workspace.decision === "approved" && approvalBlockers(workspace).length) {
    context.addIssue({
      code: "custom",
      path: ["decision"],
      message: "Approval has unresolved checks or findings",
    });
  }
});

export function parseWorkspace(text: string): Workspace {
  if (new TextEncoder().encode(text).length > MAX_IMPORT_BYTES)
    throw new Error("Review files must be smaller than 2 MB.");
  let input: unknown;
  try {
    input = JSON.parse(text);
  } catch {
    throw new Error("This file is not valid JSON.");
  }
  const parsed = workspaceSchema.safeParse(input);
  if (!parsed.success) {
    throw new Error(
      parsed.error.issues
        .slice(0, 3)
        .map((issue) => `${issue.path.join(".") || "workspace"}: ${issue.message}`)
        .join("; "),
    );
  }
  return parsed.data;
}

export function classifyCheck(check: CheckResult): "regression" | "fixed" | "new" | "unchanged" {
  if (check.before === "pass" && check.after === "fail") return "regression";
  if (check.before === "fail" && check.after === "pass") return "fixed";
  if (check.before === "missing" && check.after !== "missing") return "new";
  return "unchanged";
}

export function updateSources(
  workspace: Workspace,
  id: string,
  before: string,
  after: string,
): Workspace {
  if (before.length > MAX_SOURCE_LENGTH || after.length > MAX_SOURCE_LENGTH) {
    throw new Error("Each source must be 50,000 characters or fewer.");
  }
  const file = workspace.files.find((item) => item.id === id);
  if (!file) throw new Error("Unknown file.");
  if (file.before === before && file.after === after) return workspace;
  const changed = { before: file.before !== before, after: file.after !== after };
  return {
    ...workspace,
    files: workspace.files.map((item) => (item.id === id ? { ...item, before, after } : item)),
    checks: workspace.checks.map((check) => ({
      ...check,
      before: changed.before ? "missing" : check.before,
      after: changed.after ? "missing" : check.after,
    })),
    findings: workspace.findings.map((finding) =>
      finding.fileId === id && changed[finding.side] ? { ...finding, outdated: true } : finding,
    ),
    decision: "pending",
    updatedAt: new Date().toISOString(),
  };
}

function markdown(value: string): string {
  return value.replace(/[\\`*_[\]<>|]/g, "\\$&").replace(/\r?\n/g, " ");
}

export function exportMarkdown(workspace: Workspace): string {
  const lines = [
    `# ${markdown(workspace.title)}`,
    "",
    markdown(workspace.summary),
    "",
    `Decision: **${workspace.decision}**`,
    `Updated: ${workspace.updatedAt}`,
    "",
    "## Checks",
    "",
    "| Check | Before | After | Change |",
    "| --- | --- | --- | --- |",
    ...workspace.checks.map(
      (check) =>
        `| ${markdown(check.name)} | ${check.before} | ${check.after} | ${classifyCheck(check)} |`,
    ),
    "",
  ];
  const diagnostics = workspace.checks.filter((check) => check.detail.trim());
  if (diagnostics.length) {
    lines.push("## Check details", "");
    for (const check of diagnostics) {
      lines.push(`### ${markdown(check.name)}`, "", `> ${markdown(check.detail.trim())}`, "");
    }
  }
  lines.push("## Findings", "");
  for (const finding of workspace.findings) {
    const file = workspace.files.find((item) => item.id === finding.fileId)!;
    lines.push(
      `- **${finding.severity}** · ${markdown(file.path)}:${finding.line} (${finding.side})` +
        ` · ${finding.resolved ? "resolved" : "open"}${finding.outdated ? " · outdated" : ""}`,
      `  ${markdown(finding.message)}`,
    );
  }
  if (!workspace.findings.length) lines.push("No findings recorded.");
  lines.push(
    "",
    "Check results are supplied by the review author. Patchwork does not execute code or verify CI provenance.",
    "",
  );
  return lines.join("\n");
}
