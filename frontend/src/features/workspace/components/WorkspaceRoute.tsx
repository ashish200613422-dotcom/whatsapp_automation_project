import Workspace from "./Workspace";
import type { WorkspacePage } from "../types";

export function WorkspaceRoute({ page }: { page: WorkspacePage }) {
  return <Workspace page={page} />;
}
