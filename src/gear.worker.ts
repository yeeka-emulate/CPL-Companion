import { optimizeGear } from "./domain/gear";
self.onmessage = (
  e: MessageEvent<{
    rows: Parameters<typeof optimizeGear>[0];
    inventory: Parameters<typeof optimizeGear>[1];
    mode: Parameters<typeof optimizeGear>[2];
  }>,
) => {
  try {
    self.postMessage({
      result: optimizeGear(e.data.rows, e.data.inventory, e.data.mode),
    });
  } catch (err) {
    self.postMessage({
      error: err instanceof Error ? err.message : String(err),
    });
  }
};
