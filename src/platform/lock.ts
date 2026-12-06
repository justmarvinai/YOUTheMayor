// One tab at a time may write saves. Two tabs saving the same slot would each overwrite the other's city every
// thirty seconds, so a tab that does not get the lock plays without saving. A reload hands the lock over: the old
// page lets go as it closes, which is why the new one waits a moment before giving up.

/** Hold the named lock for as long as the page lives. False if another tab still holds it after `waitMs`. */
export function holdLock(name: string, waitMs: number): Promise<boolean> {
  // Browsers without Web Locks (and pages not served over https) cannot tell tabs apart: then every tab saves.
  if (typeof navigator === 'undefined' || !('locks' in navigator) || typeof AbortSignal.timeout !== 'function')
    return Promise.resolve(true);
  return new Promise((resolve) => {
    navigator.locks
      .request(name, { signal: AbortSignal.timeout(waitMs) }, () => {
        resolve(true);
        // Never settles: the lock is released when the page goes away.
        return new Promise<void>(() => undefined);
      })
      .catch(() => resolve(false));
  });
}
