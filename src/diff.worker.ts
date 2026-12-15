import { buildDiff } from "./diff";
self.onmessage = (event: MessageEvent<{ before: string; after: string }>) => {
  try {
    self.postMessage({ rows: buildDiff(event.data.before, event.data.after) });
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : "Unable to compare this file.",
    });
  }
};
