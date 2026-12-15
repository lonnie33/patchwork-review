import { useEffect, useState } from "react";
import { FileCode, Pencil } from "lucide-react";
import type { Anchor, SourceFile } from "../model";
import { splitRows, type DiffRow } from "../diff";
type DiffState = { rows: DiffRow[]; loading: boolean; error: string | null };

function useDiff(file: SourceFile): DiffState {
  const [state, setState] = useState<DiffState>({ rows: [], loading: true, error: null });
  useEffect(() => {
    setState({ rows: [], loading: true, error: null });
    const worker = new Worker(new URL("../diff.worker.ts", import.meta.url), { type: "module" });
    worker.onmessage = (event) =>
      setState({ rows: event.data.rows || [], loading: false, error: event.data.error || null });
    worker.onerror = () =>
      setState({
        rows: [],
        loading: false,
        error: "The comparison could not finish. Try a smaller file.",
      });
    worker.postMessage({ before: file.before, after: file.after });
    return () => {
      worker.onmessage = null;
      worker.terminate();
    };
  }, [file.before, file.after]);
  return state;
}

export function DiffView({
  file,
  anchor,
  onAnchor,
  edit,
}: {
  file: SourceFile;
  anchor: Anchor;
  onAnchor: (value: Anchor) => void;
  edit: () => void;
}) {
  const [mode, setMode] = useState<"split" | "unified">(() =>
    window.matchMedia("(max-width: 760px)").matches ? "unified" : "split",
  );
  const state = useDiff(file);
  const added = state.rows.filter((row) => row.kind === "add").length;
  const removed = state.rows.filter((row) => row.kind === "remove").length;
  function content(row: DiffRow | null) {
    return (
      <>
        <code>{row?.text || " "}</code>
        {row?.noNewline && <span className="no-newline"> ⏎ no final newline</span>}
      </>
    );
  }
  function number(row: DiffRow | null, side: "before" | "after") {
    const line = row?.[side];
    if (!line) return null;
    const selected = anchor.fileId === file.id && anchor.side === side && anchor.line === line;
    return (
      <button
        className={`line-number ${selected ? "selected" : ""}`}
        aria-label={`Add finding at ${side} line ${line}`}
        aria-pressed={selected}
        onClick={() => onAnchor({ fileId: file.id, side, line })}
      >
        {line}
      </button>
    );
  }
  return (
    <section className="diff-card" aria-label="Code comparison">
      <div className="diff-toolbar">
        <div className="file-title">
          <FileCode size={17} />
          <strong>{file.path}</strong>
          <span className="add-count">+{added}</span>
          <span className="remove-count">−{removed}</span>
        </div>
        <div className="diff-tools">
          <div className="segmented" aria-label="Diff layout">
            <button aria-pressed={mode === "split"} onClick={() => setMode("split")}>
              Split
            </button>
            <button aria-pressed={mode === "unified"} onClick={() => setMode("unified")}>
              Unified
            </button>
          </div>
          <button className="button compact" onClick={edit}>
            <Pencil size={14} />
            Edit sources
          </button>
        </div>
      </div>
      {state.loading ? (
        <p className="empty-state" role="status">
          Comparing sources…
        </p>
      ) : state.error ? (
        <p role="alert" className="empty-state error-text">
          {state.error}
        </p>
      ) : (
        <div className="diff-scroll" tabIndex={0} aria-label="Scrollable code diff">
          {state.rows.length === 0 ? (
            <p className="empty-state">Both files are empty. Use Edit sources to add code.</p>
          ) : mode === "split" ? (
            <table className="diff-table split" aria-label={`Split diff for ${file.path}`}>
              <thead>
                <tr>
                  <th colSpan={2}>
                    BASE <span>before the change</span>
                  </th>
                  <th colSpan={2}>
                    PROPOSED <span>after the change</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {splitRows(state.rows).map((row, index) => (
                  <tr key={index}>
                    <td className={`gutter ${row.left?.kind || "blank"}`}>
                      {number(row.left, "before")}
                    </td>
                    <td className={`code-cell ${row.left?.kind || "blank"}`}>
                      {content(row.left)}
                    </td>
                    <td className={`gutter ${row.right?.kind || "blank"}`}>
                      {number(row.right, "after")}
                    </td>
                    <td className={`code-cell ${row.right?.kind || "blank"}`}>
                      {content(row.right)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <table className="diff-table unified" aria-label={`Unified diff for ${file.path}`}>
              <thead>
                <tr>
                  <th>BASE</th>
                  <th>NEW</th>
                  <th colSpan={2}>{file.path}</th>
                </tr>
              </thead>
              <tbody>
                {state.rows.map((row, index) => (
                  <tr key={index}>
                    <td className={`gutter ${row.kind}`}>{number(row, "before")}</td>
                    <td className={`gutter ${row.kind}`}>{number(row, "after")}</td>
                    <td className={`sign ${row.kind}`}>
                      {row.kind === "add" ? "+" : row.kind === "remove" ? "−" : " "}
                    </td>
                    <td className={`code-cell ${row.kind}`}>{content(row)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}
      <div className="diff-footer">
        <span>
          <span className="legend-dot added" />
          Added <span className="legend-dot removed" />
          Removed
        </span>
        <span>Choose a line number to attach a finding</span>
      </div>
    </section>
  );
}
