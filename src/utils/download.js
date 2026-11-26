import api from '../api/client';

function filenameFromHeader(header, fallback) {
  const match = /filename="?([^";]+)"?/i.exec(header || '');
  return match ? match[1] : fallback;
}

/** Error responses for blob requests arrive as Blobs; turn them back into JSON so error helpers work. */
async function normalizeBlobError(err) {
  const data = err?.response?.data;
  if (data instanceof Blob) {
    try {
      err.response.data = JSON.parse(await data.text());
    } catch {
      // Not JSON: leave as is.
    }
  }
  return err;
}

/** Fetches an authenticated file and returns { blob, filename }. */
export async function fetchFile(url, fallbackName = 'download') {
  try {
    const res = await api.get(url, { responseType: 'blob' });
    return { blob: res.data, filename: filenameFromHeader(res.headers['content-disposition'], fallbackName) };
  } catch (err) {
    throw await normalizeBlobError(err);
  }
}

/** Triggers a browser download for a Blob. */
export function saveBlob(blob, filename) {
  const href = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(href), 1000);
}

export async function downloadFile(url, fallbackName) {
  const { blob, filename } = await fetchFile(url, fallbackName);
  saveBlob(blob, filename);
}
