import { projectTeam } from "./domain/team";
import { project } from "./domain/projection";
import type { Workspace, GameDate } from "./domain/types";
self.onmessage = (
  e: MessageEvent<{ workspace: Workspace; target: GameDate }>,
) => {
  try {
    const { workspace: w, target } = e.data;
    self.postMessage({
      current: projectTeam(w, w.snapshot),
      projection: projectTeam(w, target),
      candidates: w.candidatePool.map((p) => ({
        p,
        result: project(
          p,
          w.snapshot,
          target,
          w.assumptions,
          w.analysisBlocks,
          w.matches,
        ),
      })),
    });
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
