import { CheckCircle, XCircle } from "lucide-react";
import { classifyCheck, type Workspace } from "../model";

const statusNames = { pass: "Passed", fail: "Failed", skipped: "Skipped", missing: "Not supplied" };
function CheckStatus({ value }: { value: Workspace["checks"][number]["after"] }) {
  return (
    <span className={`check-status ${value}`}>
      {value === "pass" ? (
        <CheckCircle size={15} />
      ) : value === "fail" ? (
        <XCircle size={15} />
      ) : (
        <span className="status-dot" />
      )}
      {statusNames[value]}
    </span>
  );
}

export function Checks({ workspace }: { workspace: Workspace }) {
  return (
    <section className="content-card">
      <div className="section-heading">
        <h2>Check results</h2>
        <span className="subtle-label">Supplied evidence</span>
      </div>
      <p className="section-description">
        Compare the reported results before and after the change. Patchwork does not execute this
        code or contact your CI service.
      </p>
      {!workspace.checks.length ? (
        <p className="empty-state">
          No check results supplied. Import a review file to include results.
        </p>
      ) : (
        <div className="table-scroll">
          <table className="checks-table">
            <thead>
              <tr>
                <th>Check</th>
                <th>Before</th>
                <th>After</th>
                <th>Change</th>
              </tr>
            </thead>
            <tbody>
              {workspace.checks.map((check) => (
                <tr key={check.name}>
                  <td>
                    <details>
                      <summary>{check.name}</summary>
                      <p>{check.detail || "No additional detail supplied."}</p>
                    </details>
                  </td>
                  <td>
                    <CheckStatus value={check.before} />
                  </td>
                  <td>
                    <CheckStatus value={check.after} />
                  </td>
                  <td>
                    <span className={`delta ${classifyCheck(check)}`}>
                      {
                        {
                          regression: "Regression",
                          fixed: "Fixed",
                          new: "New check",
                          unchanged: "No change",
                        }[classifyCheck(check)]
                      }
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
