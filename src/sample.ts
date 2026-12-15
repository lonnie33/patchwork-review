import type { Workspace } from "./model";

export function sampleWorkspace(): Workspace {
  return {
    version: 1,
    title: "Keep cancellation and timeouts in sync",
    summary: "Preserve caller cancellation, cover the response body, and clean up timers.",
    files: [
      {
        id: "client",
        path: "src/client.ts",
        before: `export async function getJson(url, options = {}) {\n  const { timeoutMs = 5000 } = options;\n  const controller = new AbortController();\n  setTimeout(() => controller.abort(), timeoutMs);\n\n  const response = await fetch(url, {\n    signal: controller.signal\n  });\n  if (!response.ok) {\n    throw new Error(\`HTTP \${response.status}\`);\n  }\n  return response.json();\n}\n`,
        after: `export async function getJson(url, options = {}) {\n  const { timeoutMs = 5000, signal } = options;\n  const controller = new AbortController();\n  const timer = setTimeout(() => {\n    controller.abort(new Error("Request timed out"));\n  }, timeoutMs);\n\n  const requestSignal = signal\n    ? AbortSignal.any([signal, controller.signal])\n    : controller.signal;\n\n  try {\n    const response = await fetch(url, {\n      signal: requestSignal\n    });\n    return await response.json();\n  } finally {\n    clearTimeout(timer);\n  }\n}\n`,
      },
      {
        id: "tests",
        path: "test/client.test.ts",
        before: `test("returns JSON", async () => {\n  const result = await getJson(url);\n  assert.equal(result.ok, true);\n});\n`,
        after: `test("returns JSON", async () => {\n  const result = await getJson(url);\n  assert.equal(result.ok, true);\n});\n\ntest("preserves caller cancellation", async () => {\n  const controller = new AbortController();\n  const reason = new Error("Navigation changed");\n  controller.abort(reason);\n\n  await assert.rejects(\n    getJson(url, { signal: controller.signal }),\n    error => error === reason\n  );\n});\n`,
      },
      {
        id: "docs",
        path: "docs/request-lifecycle.md",
        before: "# Request lifecycle\n\nRequests have a five-second timeout.\n",
        after:
          "# Request lifecycle\n\nRequests have a five-second timeout by default.\nThe timeout includes reading the JSON response body.\nPass an AbortSignal to cancel a request when it is no longer needed.\n",
      },
    ],
    checks: [
      {
        name: "JSON response decoding",
        before: "pass",
        after: "pass",
        detail: "The response is decoded before the attempt timer is cleared.",
      },
      {
        name: "Caller cancellation",
        before: "fail",
        after: "pass",
        detail: "The original caller reason reaches the request.",
      },
      {
        name: "Timer cleanup",
        before: "fail",
        after: "pass",
        detail: "The timer is released in a finally block.",
      },
      {
        name: "Non-success HTTP response",
        before: "pass",
        after: "fail",
        detail:
          "The proposed code still parses a 503 response as successful JSON. Check response.ok before decoding.",
      },
      {
        name: "Body timeout",
        before: "missing",
        after: "pass",
        detail: "The example includes a result for a body-read timeout.",
      },
    ],
    findings: [
      {
        id: "sample-finding",
        fileId: "client",
        side: "after",
        line: 16,
        severity: "major",
        message:
          "Check response.ok before decoding. A JSON error body from a 503 should not be returned as a successful result.",
        resolved: false,
        outdated: false,
      },
    ],
    decision: "pending",
    updatedAt: new Date().toISOString(),
  };
}
