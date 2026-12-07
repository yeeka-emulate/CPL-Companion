import { useEffect, useState } from "react";
import type { Workspace, GameDate } from "../domain/types";
import type { projectTeam } from "../domain/team";
import type { project } from "../domain/projection";
type Results = {
  current: ReturnType<typeof projectTeam>;
  projection: ReturnType<typeof projectTeam>;
  candidates: {
    p: Workspace["players"][number];
    result: ReturnType<typeof project>;
  }[];
};
export function useProjections(w: Workspace | null, target: GameDate) {
  const [state, setState] = useState<Results>({
    current: [],
    projection: [],
    candidates: [],
  });
  const [calculating, setCalculating] = useState(false),
    [calculationError, setError] = useState("");
  useEffect(() => {
    if (!w) return;
    setCalculating(true);
    setError("");
    const worker = new Worker(
      new URL("../projection.worker.ts", import.meta.url),
      { type: "module" },
    );
    worker.onmessage = (e) => {
      if (e.data.error) setError(e.data.error);
      else setState(e.data);
      setCalculating(false);
    };
    worker.onerror = (e) => {
      setError(e.message);
      setCalculating(false);
    };
    worker.postMessage({ workspace: w, target });
    return () => worker.terminate();
  }, [w, target]);
  return { ...state, calculating, calculationError };
}
