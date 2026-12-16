import { Modal } from "./components/Modal";
import { SourceEditor } from "./components/SourceEditor";
import { DiffView } from "./components/DiffView";
import { Checks } from "./components/Checks";
import { useEffect, useRef, useState } from "react";
import {
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle,
  ChevronRight,
  Code,
  Download,
  FileCode,
  GitCompare,
  HelpCircle,
  MessageSquare,
  Plus,
  RotateCcw,
  ShieldCheck,
  Upload,
} from "lucide-react";
import {
  approvalBlockers,
  classifyCheck,
  exportMarkdown,
  lineCount,
  MAX_IMPORT_BYTES,
  parseWorkspace,
  STORAGE_KEY,
  updateSources,
  type Anchor,
  type Finding,
  type Workspace,
} from "./model";
import { sampleWorkspace } from "./sample";
import { DEFAULT_FINDING_FILTERS, filterFindings, type FindingFilters } from "./findings";

type Tab = "changes" | "checks" | "report";

function restore() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return {
      workspace: saved ? parseWorkspace(saved) : sampleWorkspace(),
      notice: saved
        ? "Saved review restored from this browser."
        : "Example data is loaded. Changes and findings are saved in this browser.",
    };
  } catch {
    return {
      workspace: sampleWorkspace(),
      notice:
        "The saved review could not be restored. The sample is loaded; your saved data has not been overwritten yet.",
    };
  }
}

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function App() {
  const [initial] = useState(restore);
  const [workspace, setWorkspace] = useState(initial.workspace);
  const [fileId, setFileId] = useState(initial.workspace.files[0].id);
  const [anchor, setAnchor] = useState<Anchor>({
    fileId: initial.workspace.files[0].id,
    side: "after",
    line: 1,
  });
  const [tab, setTab] = useState<Tab>("changes");
  const [message, setMessage] = useState(initial.notice);
  const [storageError, setStorageError] = useState("");
  const [editing, setEditing] = useState(false);
  const [guide, setGuide] = useState(false);
  const [reset, setReset] = useState(false);
  const [imported, setImported] = useState<Workspace | null>(null);
  const [findingText, setFindingText] = useState("");
  const [severity, setSeverity] = useState<Finding["severity"]>("major");
  const [findingFilters, setFindingFilters] = useState<FindingFilters>(DEFAULT_FINDING_FILTERS);
  const upload = useRef<HTMLInputElement>(null);
  const findingInput = useRef<HTMLTextAreaElement>(null);
  const file = workspace.files.find((item) => item.id === fileId) || workspace.files[0];
  const visibleFindings = filterFindings(workspace, file.id, findingFilters);
  const blockers = approvalBlockers(workspace);
  const passed = workspace.checks.filter((check) => check.after === "pass").length;
  const regressions = workspace.checks.filter(
    (check) => classifyCheck(check) === "regression",
  ).length;
  const open = workspace.findings.filter((finding) => !finding.resolved).length;

  useEffect(() => {
    // Keep an unreadable saved review available until the user explicitly changes the sample.
    if (initial.notice.startsWith("The saved review could not") && workspace === initial.workspace)
      return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
      setStorageError("");
    } catch {
      setStorageError("This browser could not save the review. Export JSON to keep your work.");
    }
  }, [workspace, initial]);

  function commit(next: Workspace, notice: string) {
    const validated = parseWorkspace(
      JSON.stringify({ ...next, updatedAt: new Date().toISOString() }),
    );
    setWorkspace(validated);
    setMessage(notice);
  }

  function replace(next: Workspace) {
    commit(next, "Workspace loaded and saved on this device.");
    setFileId(next.files[0].id);
    setAnchor({ fileId: next.files[0].id, side: "after", line: 1 });
    setTab("changes");
    setFindingText("");
    setFindingFilters(DEFAULT_FINDING_FILTERS);
  }

  function chooseFile(id: string) {
    setFileId(id);
    setAnchor({ fileId: id, side: "after", line: 1 });
    setTab("changes");
  }

  async function importFile(selected: File | undefined) {
    if (!selected) return;
    try {
      if (selected.size > MAX_IMPORT_BYTES)
        throw new Error("Review files must be smaller than 2 MB.");
      setImported(parseWorkspace(await selected.text()));
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The review could not be imported.");
    }
    if (upload.current) upload.current.value = "";
  }

  function exportFile(format: "json" | "md") {
    const name =
      workspace.title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .slice(0, 60) || "review";
    download(
      `${name}.${format}`,
      format === "json" ? JSON.stringify(workspace, null, 2) : exportMarkdown(workspace),
      format === "json" ? "application/json" : "text/markdown",
    );
    setMessage(`${format === "json" ? "JSON review" : "Markdown report"} exported.`);
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#workspace-main">
        Skip to workspace
      </a>
      <aside className="sidebar">
        <a className="brand" href="./">
          <span className="brand-mark">
            <GitCompare size={22} />
          </span>
          <span>
            patchwork<span className="brand-subtitle">REVIEW WORKSPACE</span>
          </span>
        </a>
        <div className="workspace-label">
          WORKSPACE <span className="demo-badge">LOCAL</span>
        </div>
        <div className="sidebar-project">
          <span className="project-icon">
            <Code size={19} />
          </span>
          <div>
            <strong>Code review</strong>
            <span>{workspace.files.length} files in this review</span>
          </div>
        </div>
        <div className="file-section-title">
          FILES <span>{workspace.files.length}</span>
        </div>
        <nav className="file-list" aria-label="Review files">
          {workspace.files.map((item) => (
            <button
              key={item.id}
              className={file.id === item.id ? "active" : ""}
              onClick={() => chooseFile(item.id)}
              aria-current={file.id === item.id ? "true" : undefined}
            >
              <FileCode size={16} />
              <span title={item.path}>{item.path}</span>
              {item.before !== item.after && (
                <span className="modified-dot" aria-label="Modified" />
              )}
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <button onClick={() => setGuide(true)}>
            <HelpCircle size={17} />
            How to use Patchwork
          </button>
          <a href="https://github.com/lonnie33/patchwork-review" target="_blank" rel="noreferrer">
            <ArrowUpRight size={17} />
            Source & documentation
          </a>
          <p>
            <ShieldCheck size={15} />
            Your code stays in this browser.
          </p>
        </div>
      </aside>

      <div className="main-shell">
        <header className="topbar">
          <div className="breadcrumbs">
            Workspace <ChevronRight size={14} />
            <span>Change review</span>
          </div>
          <div className="top-actions">
            <button
              className="button"
              aria-label="Load example"
              title="Load example"
              onClick={() => setReset(true)}
            >
              <RotateCcw size={15} />
              <span>Load example</span>
            </button>
            <button className="button" onClick={() => upload.current?.click()}>
              <Upload size={15} />
              Import
            </button>
            <button className="button primary" onClick={() => exportFile("json")}>
              <Download size={15} />
              Export review
            </button>
          </div>
          <input
            ref={upload}
            type="file"
            accept=".json,application/json"
            aria-label="Import review JSON"
            className="visually-hidden"
            onChange={(event) => void importFile(event.target.files?.[0])}
          />
        </header>
        <main id="workspace-main" className="workspace-main">
          <div className="review-heading">
            <div>
              <div className="eyebrow">
                <span className="status-dot" />
                LOCAL REVIEW
              </div>
              <h1>{workspace.title}</h1>
              <p>{workspace.summary}</p>
            </div>
            <span className={`decision-badge ${workspace.decision}`}>
              {
                {
                  pending: "Needs review",
                  "changes-requested": "Changes requested",
                  approved: "Approved",
                }[workspace.decision]
              }
            </span>
          </div>
          <div className="metrics">
            <div>
              <span>Changed files</span>
              <strong>
                {workspace.files.filter((item) => item.before !== item.after).length}
                <small> / {workspace.files.length}</small>
              </strong>
            </div>
            <div>
              <span>Checks passed</span>
              <strong>
                {passed}
                <small> / {workspace.checks.length}</small>
              </strong>
            </div>
            <div>
              <span>Regressions</span>
              <strong className={regressions ? "danger" : ""}>
                {regressions}
                <small>{regressions === 1 ? " needs a look" : " reported"}</small>
              </strong>
            </div>
            <div>
              <span>Open findings</span>
              <strong>
                {open}
                <small> to follow up</small>
              </strong>
            </div>
          </div>
          {storageError && (
            <p role="alert" className="banner error">
              {storageError}
            </p>
          )}
          <div className="workspace-grid">
            <div className="review-content">
              <div className="tabs" role="tablist" aria-label="Workspace views">
                {(["changes", "checks", "report"] as Tab[]).map((value, index, values) => (
                  <button
                    id={`tab-${value}`}
                    role="tab"
                    key={value}
                    aria-selected={tab === value}
                    aria-controls={`panel-${value}`}
                    tabIndex={tab === value ? 0 : -1}
                    onClick={() => setTab(value)}
                    onKeyDown={(event) => {
                      const next =
                        event.key === "ArrowRight"
                          ? values[(index + 1) % values.length]
                          : event.key === "ArrowLeft"
                            ? values[(index + values.length - 1) % values.length]
                            : event.key === "Home"
                              ? values[0]
                              : event.key === "End"
                                ? values[values.length - 1]
                                : null;
                      if (next) {
                        event.preventDefault();
                        setTab(next);
                        document.getElementById(`tab-${next}`)?.focus();
                      }
                    }}
                  >
                    {value === "changes" ? (
                      <GitCompare size={16} />
                    ) : value === "checks" ? (
                      <CheckCircle size={16} />
                    ) : (
                      <FileCode size={16} />
                    )}
                    {value === "changes" ? "Changes" : value === "checks" ? "Checks" : "Report"}
                    {value === "checks" && (
                      <span className="tab-count">{workspace.checks.length}</span>
                    )}
                  </button>
                ))}
              </div>
              <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
                {tab === "changes" && (
                  <DiffView
                    key={file.id}
                    file={file}
                    anchor={anchor}
                    onAnchor={(value) => {
                      setAnchor(value);
                      findingInput.current?.focus();
                    }}
                    edit={() => setEditing(true)}
                  />
                )}
                {tab === "checks" && <Checks workspace={workspace} />}
                {tab === "report" && (
                  <section className="content-card">
                    <div className="section-heading">
                      <h2>Review report</h2>
                      <button className="button compact" onClick={() => exportFile("md")}>
                        <Download size={14} />
                        Download Markdown
                      </button>
                    </div>
                    <p className="section-description">
                      A portable record of the decision, supplied checks, and findings.
                    </p>
                    <pre className="report-text">{exportMarkdown(workspace)}</pre>
                  </section>
                )}
              </div>
              <p className="workspace-caption">
                <ShieldCheck size={14} />
                {storageError
                  ? "Local saving is unavailable. Export JSON to keep your work."
                  : "Saved on this device. Import and export JSON to move a review between browsers."}
              </p>
            </div>

            <aside className="findings-panel" aria-label="Review findings">
              <div className="panel-heading">
                <h2>
                  <MessageSquare size={17} />
                  Review notes
                </h2>
                <span>{workspace.findings.length}</span>
              </div>
              <div className="decision-controls">
                <label htmlFor="decision">Decision</label>
                <select
                  id="decision"
                  value={workspace.decision}
                  onChange={(event) =>
                    commit(
                      { ...workspace, decision: event.target.value as Workspace["decision"] },
                      "Review decision saved.",
                    )
                  }
                >
                  <option value="pending">Needs review</option>
                  <option value="changes-requested">Request changes</option>
                  <option value="approved" disabled={blockers.length > 0}>
                    Approve
                  </option>
                </select>
                {blockers.length > 0 && (
                  <p className="approval-warning">
                    <AlertTriangle size={13} />
                    <span>Approval unavailable: {blockers.join("; ")}.</span>
                  </p>
                )}
              </div>
              <form
                className="finding-form"
                onSubmit={(event) => {
                  event.preventDefault();
                  try {
                    commit(
                      {
                        ...workspace,
                        decision: "pending",
                        findings: [
                          ...workspace.findings,
                          {
                            ...anchor,
                            id: crypto.randomUUID(),
                            severity,
                            message: findingText.trim(),
                            resolved: false,
                            outdated: false,
                          },
                        ],
                      },
                      "Finding added and saved.",
                    );
                    setFindingText("");
                  } catch (error) {
                    setMessage(
                      error instanceof Error ? error.message : "Finding could not be added.",
                    );
                  }
                }}
              >
                <div className="finding-form-heading">
                  <h3>Add a finding</h3>
                  <span>{file.path.split("/").at(-1)}</span>
                </div>
                <div className="anchor-fields">
                  <label>
                    Side
                    <select
                      value={anchor.side}
                      onChange={(event) =>
                        setAnchor({
                          ...anchor,
                          side: event.target.value as Anchor["side"],
                          line: 1,
                        })
                      }
                    >
                      <option value="after">Proposed</option>
                      <option value="before">Base</option>
                    </select>
                  </label>
                  <label>
                    Line
                    <input
                      aria-label="Finding line"
                      type="number"
                      min={1}
                      max={lineCount(file[anchor.side])}
                      value={anchor.line}
                      onChange={(event) =>
                        setAnchor({ ...anchor, line: Number(event.target.value) })
                      }
                      required
                    />
                  </label>
                  <label>
                    Severity
                    <select
                      value={severity}
                      onChange={(event) => setSeverity(event.target.value as Finding["severity"])}
                    >
                      <option value="blocker">Blocker</option>
                      <option value="major">Major</option>
                      <option value="minor">Minor</option>
                      <option value="note">Note</option>
                    </select>
                  </label>
                </div>
                <label className="visually-hidden" htmlFor="finding-text">
                  Finding description
                </label>
                <textarea
                  ref={findingInput}
                  id="finding-text"
                  placeholder="What goes wrong, and how can someone reproduce it?"
                  value={findingText}
                  maxLength={2000}
                  onChange={(event) => setFindingText(event.target.value)}
                  required
                />
                <button
                  className="button add-finding"
                  type="submit"
                  disabled={!findingText.trim() || workspace.findings.length >= 100}
                >
                  <Plus size={15} />
                  Add finding
                </button>
              </form>
              <div className="finding-results">
                <div className="finding-filters">
                  <div className="finding-filter-row">
                    <label>
                      Finding scope
                      <select
                        aria-label="Finding scope"
                        value={findingFilters.scope}
                        onChange={(event) =>
                          setFindingFilters({
                            ...findingFilters,
                            scope: event.target.value as FindingFilters["scope"],
                          })
                        }
                      >
                        <option value="all">All files</option>
                        <option value="current">Current file</option>
                      </select>
                    </label>
                    <label>
                      Finding status
                      <select
                        aria-label="Finding status"
                        value={findingFilters.status}
                        onChange={(event) =>
                          setFindingFilters({
                            ...findingFilters,
                            status: event.target.value as FindingFilters["status"],
                          })
                        }
                      >
                        <option value="all">All statuses</option>
                        <option value="open">Open</option>
                        <option value="resolved">Resolved</option>
                      </select>
                    </label>
                  </div>
                  <label>
                    Search findings
                    <input
                      type="search"
                      value={findingFilters.query}
                      onChange={(event) =>
                        setFindingFilters({ ...findingFilters, query: event.target.value })
                      }
                      placeholder="Message or file path"
                    />
                  </label>
                  <p aria-live="polite">
                    Showing {visibleFindings.length} of {workspace.findings.length} findings
                  </p>
                </div>
                <div className="findings-list">
                  {!workspace.findings.length ? (
                    <p className="notes-empty">
                      No findings yet. Choose a line in the diff and leave a note.
                    </p>
                  ) : !visibleFindings.length ? (
                    <p className="notes-empty">No findings match these filters.</p>
                  ) : (
                    visibleFindings.map((finding) => {
                      const source = workspace.files.find((item) => item.id === finding.fileId)!;
                      return (
                        <article
                          className={`finding-card ${finding.resolved ? "resolved" : ""}`}
                          key={finding.id}
                        >
                          <div className="finding-meta">
                            <span className={`severity ${finding.severity}`}>
                              {finding.severity}
                            </span>
                            {finding.outdated && <span className="outdated">Outdated</span>}
                            <span>{finding.resolved ? "Resolved" : "Open"}</span>
                          </div>
                          <button
                            className="finding-location"
                            onClick={() => {
                              setFileId(finding.fileId);
                              setAnchor(finding);
                              setTab("changes");
                            }}
                          >
                            {source.path}:{finding.line} <ArrowUpRight size={12} />
                          </button>
                          <p>{finding.message}</p>
                          <button
                            className="resolve-button"
                            aria-pressed={finding.resolved}
                            onClick={() =>
                              commit(
                                {
                                  ...workspace,
                                  decision: "pending",
                                  findings: workspace.findings.map((item) =>
                                    item.id === finding.id
                                      ? { ...item, resolved: !item.resolved }
                                      : item,
                                  ),
                                },
                                finding.resolved ? "Finding reopened." : "Finding resolved.",
                              )
                            }
                          >
                            <Check size={13} />
                            {finding.resolved ? "Reopen" : "Resolve"}
                          </button>
                        </article>
                      );
                    })
                  )}
                </div>
              </div>
            </aside>
          </div>
          <p className="notice" role="status" aria-live="polite">
            {message || "Example data is loaded. Changes and findings are saved in this browser."}
          </p>
        </main>
      </div>
      {editing && (
        <SourceEditor
          file={file}
          close={() => setEditing(false)}
          save={(before, after) => {
            commit(
              updateSources(workspace, file.id, before, after),
              "Sources updated. Review status and check evidence need a fresh look.",
            );
            setAnchor({ fileId: file.id, side: "after", line: 1 });
            setEditing(false);
          }}
        />
      )}
      {imported && (
        <Modal title="Import review" onClose={() => setImported(null)}>
          <p>
            Replace this workspace with <strong>{imported.title}</strong>?
          </p>
          <p className="muted">
            {imported.files.length} files, {imported.checks.length} check results, and{" "}
            {imported.findings.length} findings. Export the current review first if you want to keep
            a separate copy.
          </p>
          <div className="dialog-actions">
            <button className="button" onClick={() => setImported(null)}>
              Cancel
            </button>
            <button
              className="button primary"
              onClick={() => {
                replace(imported);
                setImported(null);
              }}
            >
              Replace workspace
            </button>
          </div>
        </Modal>
      )}
      {reset && (
        <Modal title="Load example review" onClose={() => setReset(false)}>
          <p>
            This replaces the current workspace and its notes with the bundled example. Export JSON
            first to keep a copy of your work.
          </p>
          <div className="dialog-actions">
            <button className="button" onClick={() => setReset(false)}>
              Cancel
            </button>
            <button
              className="button primary"
              onClick={() => {
                replace(sampleWorkspace());
                setReset(false);
              }}
            >
              Load example review
            </button>
          </div>
        </Modal>
      )}
      {guide && (
        <Modal title="A careful second look" onClose={() => setGuide(false)}>
          <div className="guide">
            <p>
              1. Choose a file and compare the base and proposed code. Use Edit sources to work with
              your own snippets.
            </p>
            <p>
              2. Open Checks to compare results supplied in the review file. A passing check that
              becomes a failure is marked as a regression.
            </p>
            <p>
              3. Select a line number, explain the problem, and add a finding. Resolve findings once
              you have checked the correction.
            </p>
            <p>
              4. Choose a decision and export JSON to continue the review later, or download a
              Markdown report from the Report tab.
            </p>
            <p className="muted">
              The example check results are fixtures, not a live CI run. Your code is never executed
              or uploaded by this application. Private browsing and browser cleanup can remove
              locally saved reviews.
            </p>
          </div>
        </Modal>
      )}
    </div>
  );
}
