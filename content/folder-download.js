(function initFolderDownload() {
  const MEDIA_CHUNK_TIMEOUT_MS = 45000;

  async function save(directory, files, onProgress) {
    let saved = 0;
    const failures = [];
    for (const [index, file] of files.entries()) {
      onProgress(index + 1);
      try {
        // Serialize writes from X tabs so two posts cannot choose the same unused name.
        await navigator.locks.request('xmd-folder-download', () => writeFile(directory, file));
        saved += 1;
      } catch (error) {
        failures.push(new Error(`${file.filename}: ${error.message}`));
      }
    }
    return { saved, failures };
  }

  async function writeFile(directory, { filename, url }) {
    const parts = filename.split('/');
    if (parts.some((part) => !part || part === '.' || part === '..' || part.includes('\\'))) {
      throw new Error('Invalid filename path');
    }
    const basename = parts.pop();
    for (const part of parts) {
      directory = await directory.getDirectoryHandle(part, { create: true });
    }

    const name = await findAvailableName(directory, basename);
    const handle = await directory.getFileHandle(name, { create: true });
    let writable;
    try {
      writable = await handle.createWritable();
      await readMedia(url).pipeTo(writable);
    } catch (error) {
      await writable?.abort().catch(() => {});
      await directory.removeEntry(name).catch(() => {});
      throw error;
    }
  }

  async function findAvailableName(directory, basename) {
    const dot = basename.lastIndexOf('.');
    const stem = dot > 0 ? basename.slice(0, dot) : basename;
    const extension = dot > 0 ? basename.slice(dot) : '';
    for (let copy = 0; ; copy += 1) {
      const name = copy ? `${stem} (${copy})${extension}` : basename;
      try {
        await directory.getFileHandle(name);
      } catch (error) {
        if (error.name === 'NotFoundError') {
          return name;
        }
        if (error.name !== 'TypeMismatchError') {
          throw error;
        }
      }
    }
  }

  function readMedia(url) {
    const port = chrome.runtime.connect({ name: 'XMD_MEDIA_STREAM' });
    let request = { url };
    let receivedBytes = false;
    let timeoutId;
    let resolvePull;

    function finishPull() {
      clearTimeout(timeoutId);
      resolvePull?.();
      resolvePull = undefined;
    }

    return new ReadableStream({
      start(controller) {
        port.onMessage.addListener((message) => {
          finishPull();
          if (message.error || (message.done && !receivedBytes)) {
            controller.error(new Error(message.error || 'X returned an empty media file'));
            port.disconnect();
            return;
          }
          if (message.done) {
            controller.close();
            port.disconnect();
            return;
          }
          const bytes = typeof Uint8Array.fromBase64 === 'function'
            ? Uint8Array.fromBase64(message.chunk)
            : Uint8Array.from(atob(message.chunk), (character) => character.charCodeAt(0));
          receivedBytes ||= bytes.length > 0;
          controller.enqueue(bytes);
        });
        port.onDisconnect.addListener(() => {
          finishPull();
          controller.error(new Error(chrome.runtime.lastError?.message || 'Media download stream disconnected'));
        });
      },
      pull(controller) {
        // Request one chunk at a time to let the file writer apply backpressure.
        port.postMessage(request);
        request = {};
        return new Promise((resolve) => {
          resolvePull = resolve;
          timeoutId = setTimeout(() => {
            finishPull();
            controller.error(new Error('Media download timed out'));
            port.disconnect();
          }, MEDIA_CHUNK_TIMEOUT_MS);
        });
      },
      cancel() {
        finishPull();
        port.disconnect();
      },
    });
  }

  window.XMDFolderDownload = { save };
})();
