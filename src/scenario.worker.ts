import { simulateReplacement } from "./domain/scenario";
self.onmessage = (e) => {
  try {
    self.postMessage({
      result: simulateReplacement(
        e.data.workspace,
        e.data.candidate,
        e.data.incumbent,
        e.data.join,
        e.data.target,
      ),
    });
  } catch (error) {
    self.postMessage({
      error: error instanceof Error ? error.message : String(error),
    });
  }
};
