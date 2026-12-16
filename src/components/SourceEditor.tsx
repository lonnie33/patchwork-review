import { useState } from "react";
import { Modal } from "./Modal";
import type { SourceFile } from "../model";

export function SourceEditor({
  file,
  save,
  close,
}: {
  file: SourceFile;
  save: (before: string, after: string) => void;
  close: () => void;
}) {
  const [before, setBefore] = useState(file.before);
  const [after, setAfter] = useState(file.after);
  const [error, setError] = useState("");
  return (
    <Modal title="Edit sources" onClose={close}>
      <p className="muted">
        Editing code clears the decision and resets evidence and findings on the changed sides.
        Evidence on unchanged sides stays current.
      </p>
      <div className="source-editors">
        <label>
          Base source
          <textarea
            autoFocus
            aria-label="Base source"
            spellCheck={false}
            value={before}
            maxLength={50000}
            onChange={(event) => setBefore(event.target.value)}
          />
        </label>
        <label>
          Proposed source
          <textarea
            aria-label="Proposed source"
            spellCheck={false}
            value={after}
            maxLength={50000}
            onChange={(event) => setAfter(event.target.value)}
          />
        </label>
      </div>
      {error && (
        <p role="alert" className="error-text">
          {error}
        </p>
      )}
      <div className="dialog-actions">
        <button className="button" onClick={close}>
          Cancel
        </button>
        <button
          className="button primary"
          onClick={() => {
            try {
              save(before, after);
            } catch (issue) {
              setError(issue instanceof Error ? issue.message : "Unable to save sources.");
            }
          }}
        >
          Save sources
        </button>
      </div>
    </Modal>
  );
}
