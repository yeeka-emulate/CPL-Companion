import type { Workspace } from "./domain/types";
import { suggestAnalysis } from "./domain/team";
self.onmessage = (
  e: MessageEvent<{ workspace: Workspace; horizon: number }>,
) => {
  try {
    self.postMessage({
      blocks: suggestAnalysis(e.data.workspace, e.data.horizon),
    });
  } catch (err) {
    self.postMessage({
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
