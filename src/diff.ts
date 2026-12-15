import { diffLines } from "diff";

export type DiffRow = {
  kind: "context" | "add" | "remove";
  text: string;
  before: number | null;
  after: number | null;
  noNewline: boolean;
};
export type SplitRow = { left: DiffRow | null; right: DiffRow | null };

export function buildDiff(before: string, after: string): DiffRow[] {
  const changes = diffLines(before, after, { timeout: 500, maxEditLength: 4000 });
  if (!changes)
    throw new Error("This change is too large to compare interactively. Try a smaller file.");
  const rows: DiffRow[] = [];
  let oldLine = 1;
  let newLine = 1;
  for (const change of changes) {
    if (!change.value) continue;
    const text = change.value.endsWith("\n") ? change.value.slice(0, -1) : change.value;
    const lines = text.split("\n");
    for (const [index, line] of lines.entries()) {
      rows.push({
        kind: change.added ? "add" : change.removed ? "remove" : "context",
        text: line,
        before: change.added ? null : oldLine++,
        after: change.removed ? null : newLine++,
        noNewline: !change.value.endsWith("\n") && index === lines.length - 1,
      });
    }
  }
  return rows;
}

export function splitRows(rows: DiffRow[]): SplitRow[] {
  const result: SplitRow[] = [];
  for (let index = 0; index < rows.length;) {
    if (rows[index].kind === "context") {
      result.push({ left: rows[index], right: rows[index] });
      index++;
      continue;
    }
    const left: DiffRow[] = [];
    const right: DiffRow[] = [];
    while (index < rows.length && rows[index].kind !== "context") {
      (rows[index].kind === "remove" ? left : right).push(rows[index++]);
    }
    for (let offset = 0; offset < Math.max(left.length, right.length); offset++) {
      result.push({ left: left[offset] || null, right: right[offset] || null });
    }
  }
  return result;
}
