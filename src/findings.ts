import type { Workspace } from "./model";

export type FindingFilters = {
  scope: "all" | "current";
  status: "all" | "open" | "resolved";
  query: string;
};

export const DEFAULT_FINDING_FILTERS: FindingFilters = { scope: "all", status: "all", query: "" };

export function filterFindings(workspace: Workspace, fileId: string, filters: FindingFilters) {
  const query = filters.query.trim().toLowerCase();
  const paths = new Map(workspace.files.map((file) => [file.id, file.path]));
  return workspace.findings.filter(
    (finding) =>
      (filters.scope === "all" || finding.fileId === fileId) &&
      (filters.status === "all" || finding.resolved === (filters.status === "resolved")) &&
      (!query ||
        `${paths.get(finding.fileId) || ""}\n${finding.message}`.toLowerCase().includes(query)),
  );
}
