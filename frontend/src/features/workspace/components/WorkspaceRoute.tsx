import type { ReactNode } from "react";
import Workspace from "./Workspace";
import type { WorkspacePage } from "../types";

export function WorkspaceRoute({ page, children }: { page: WorkspacePage; children?: ReactNode }) {
  return <Workspace page={page}>{children}</Workspace>;
}
