/**
 * Share one cold-cache build between concurrent requests, so N instances do
 * not each hit an upstream before the first one lands in KV. The Wire and the
 * Markets feed both need this gate; keeping two copies is how one path quietly
 * loses it during a refactor.
 */
export function createSingleFlight<T>(): (build: () => Promise<T>) => Promise<T> {
  let inFlight: Promise<T> | null = null;
  return (build) => {
    if (inFlight) return inFlight;
    inFlight = build().finally(() => {
      inFlight = null;
    });
    return inFlight;
  };
}
