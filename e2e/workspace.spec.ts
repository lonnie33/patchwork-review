import { expect, test } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { readFile } from "node:fs/promises";
import { sampleWorkspace } from "../src/sample";

test.beforeEach(async ({ page }) => {
  await page.goto("./");
});

test("loads local fonts and captures the workspace", async ({ page }, testInfo) => {
  await expect(page.getByRole("table", { name: /diff for/ })).toBeVisible();
  expect(
    await page.evaluate(async () => {
      await document.fonts.ready;
      return (
        document.fonts.check('14px "Inter Variable"') &&
        document.fonts.check('12px "JetBrains Mono"')
      );
    }),
  ).toBe(true);
  await page.screenshot({
    path: `test-results/workspace-${testInfo.project.name}.jpg`,
    fullPage: true,
    type: "jpeg",
    quality: 85,
  });
});

test("switches diff layouts and exposes check regressions", async ({ page }) => {
  await page.getByRole("button", { name: "Split", exact: true }).click();
  await expect(page.getByRole("table", { name: /Split diff/ })).toBeVisible();
  await page.getByRole("button", { name: "Unified", exact: true }).click();
  await expect(page.getByRole("table", { name: /Unified diff/ })).toBeVisible();
  await page.getByRole("tab", { name: "Checks" }).click();
  await expect(page.getByText("Regression", { exact: true })).toBeVisible();
  await expect(page.getByRole("option", { name: "Approve", exact: true })).toBeDisabled();
});

test("adds a line finding and restores it after reload", async ({ page }) => {
  await page.getByRole("button", { name: "Add finding at after line 3", exact: true }).click();
  await expect(page.getByLabel("Finding line")).toHaveValue("3");
  await page.getByLabel("Finding description").fill("Check the deadline boundary at this line.");
  await page.getByRole("button", { name: "Add finding", exact: true }).click();
  await page.reload();
  await expect(page.getByText("Check the deadline boundary at this line.")).toBeVisible();
  await expect(page.getByRole("status")).toContainText("restored");
});

test("source edits invalidate checks and previous findings", async ({ page }) => {
  await page.getByRole("button", { name: "Edit sources" }).click();
  await page.getByLabel("Proposed source", { exact: true }).fill("return changed();\n");
  await page.getByRole("button", { name: "Save sources" }).click();
  await expect(page.getByText("Outdated", { exact: true })).toBeVisible();
  await page.getByRole("tab", { name: "Checks" }).click();
  await expect(page.getByText("Not supplied", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("option", { name: "Approve", exact: true })).toBeDisabled();
});

test("rejects invalid imports without replacing the current workspace", async ({ page }) => {
  await page.getByLabel("Import review JSON").setInputFiles({
    name: "invalid.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await expect(page.getByRole("status")).toContainText("version");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Keep cancellation and timeouts in sync",
  );
});

test("imports valid evidence, allows approval, and exports the decision", async ({ page }) => {
  const workspace = sampleWorkspace();
  workspace.title = "Imported review";
  workspace.checks.forEach((check) => {
    check.after = "pass";
  });
  workspace.findings.forEach((finding) => {
    finding.resolved = true;
  });
  await page.getByLabel("Import review JSON").setInputFiles({
    name: "review.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(workspace)),
  });
  await expect(page.getByRole("dialog", { name: "Import review" })).toBeVisible();
  await page.getByRole("button", { name: "Replace workspace" }).click();
  await page.getByLabel("Decision", { exact: true }).selectOption("approved");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export review", exact: true }).click();
  const file = await download;
  const exported = JSON.parse(await readFile((await file.path())!, "utf8"));
  expect(exported.decision).toBe("approved");
  expect(exported.title).toBe("Imported review");
});

test("downloads the check diagnostics with the Markdown report", async ({ page }) => {
  await page.getByRole("tab", { name: "Report", exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Download Markdown", exact: true }).click();
  const file = await download;
  const report = await readFile((await file.path())!, "utf8");
  expect(report).toContain("## Check details");
  for (const check of sampleWorkspace().checks.filter((check) => check.detail.trim())) {
    expect(report).toContain(`### ${check.name}`);
    expect(report).toContain(check.detail);
  }
});

test("supports keyboard tabs and closing dialogs with Escape", async ({ page }) => {
  await page.getByRole("tab", { name: "Changes" }).focus();
  await page.keyboard.press("ArrowRight");
  await expect(page.getByRole("tab", { name: "Checks" })).toBeFocused();
  await page.getByRole("tab", { name: "Changes" }).click();
  await page.getByRole("button", { name: "Edit sources" }).click();
  await expect(page.getByRole("dialog", { name: "Edit sources" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).toHaveCount(0);
});

test("renders untrusted source as text and contains horizontal scrolling", async ({ page }) => {
  await page.getByRole("button", { name: "Edit sources" }).click();
  await page
    .getByLabel("Proposed source", { exact: true })
    .fill('<img src=x onerror="window.compromised=true">\n');
  await page.getByRole("button", { name: "Save sources" }).click();
  await expect(page.getByRole("table", { name: /diff for/ })).toBeVisible();
  await expect(page.locator(".diff-table img")).toHaveCount(0);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("has no detected WCAG A/AA violations on the review and checks views", async ({ page }) => {
  await expect(page.getByRole("table", { name: /diff for/ })).toBeVisible();
  for (const view of ["Changes", "Checks"]) {
    await page.getByRole("tab", { name: view }).click();
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa"])
      .analyze();
    expect(
      results.violations.map((violation) => ({
        id: violation.id,
        nodes: violation.nodes.map((node) => ({
          target: node.target,
          problem: node.failureSummary,
        })),
      })),
    ).toEqual([]);
  }
});
