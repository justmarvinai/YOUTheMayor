// Files the player hands to the game or takes from it: save files for backups and, after 0.0.1, for moving a
// career to the desktop version, which will open its own dialogs instead.

/** Offer bytes as a download under a file name. */
export function downloadFile(name: string, bytes: Uint8Array): void {
  const url = URL.createObjectURL(new Blob([bytes as Uint8Array<ArrayBuffer>], { type: 'application/octet-stream' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.hidden = true;
  document.body.append(a);
  a.click();
  a.remove();
  // The browser has the bytes once the download started; the address is freed a little later.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Let the player pick a file, and read it. Null if they cancel. Must be called while handling a click: browsers
 * open file pickers for nothing else. Older browsers do not report a cancel; then the promise never settles.
 */
export function chooseFile(accept: string): Promise<{ name: string; bytes: Uint8Array } | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.hidden = true;
    document.body.append(input);
    const done = (value: { name: string; bytes: Uint8Array } | null): void => {
      input.remove();
      resolve(value);
    };
    input.addEventListener('cancel', () => done(null));
    input.addEventListener('change', () => {
      const file = input.files?.[0];
      if (!file) {
        done(null);
        return;
      }
      file.arrayBuffer().then(
        (buffer) => done({ name: file.name, bytes: new Uint8Array(buffer) }),
        () => done(null),
      );
    });
    input.click();
  });
}
