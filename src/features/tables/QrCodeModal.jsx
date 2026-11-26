import { useEffect, useState } from 'react';
import { AlertTriangle, Copy, Download, FileText, Loader2, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import Modal from '../../components/common/Modal';
import LoadingButton from '../../components/common/LoadingButton';
import { tableApi } from '../../api/table.api';
import { downloadFile, fetchFile } from '../../utils/download';
import { getErrorMessage } from '../../utils/apiError';

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Clipboard API unavailable (e.g. non-HTTPS): fall back to a temporary textarea.
    const el = document.createElement('textarea');
    el.value = text;
    el.setAttribute('readonly', '');
    el.style.position = 'fixed';
    el.style.opacity = '0';
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand('copy');
    el.remove();
    return ok;
  }
}

export default function QrCodeModal({ table, onClose, onUpdated }) {
  const [previewUrl, setPreviewUrl] = useState(null);
  const [previewError, setPreviewError] = useState('');
  const [busy, setBusy] = useState('');
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);
  const token = table?.qr?.token;

  // Load the PNG preview (authenticated request → object URL).
  useEffect(() => {
    if (!table) return undefined;
    let objectUrl = null;
    let cancelled = false;
    setPreviewUrl(null);
    setPreviewError('');
    fetchFile(tableApi.qrPngUrl(table._id, 512), 'qr.png')
      .then(({ blob }) => {
        if (cancelled) return;
        objectUrl = URL.createObjectURL(blob);
        setPreviewUrl(objectUrl);
      })
      .catch((err) => !cancelled && setPreviewError(getErrorMessage(err)));
    return () => {
      cancelled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [table?._id, token]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => setConfirmRegenerate(false), [table?._id]);

  if (!table) return null;

  const run = async (key, fn) => {
    setBusy(key);
    try {
      await fn();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy('');
    }
  };

  const handleCopy = async () => {
    if (await copyText(table.qr.url)) toast.success('Menu link copied');
    else toast.error('Could not copy the link');
  };

  const handleRegenerate = () =>
    run('regenerate', async () => {
      const updated = await tableApi.regenerateQr(table._id);
      toast.success('New QR code generated');
      setConfirmRegenerate(false);
      onUpdated(updated);
    });

  return (
    <Modal
      show={Boolean(table)}
      onClose={onClose}
      preventClose={busy === 'regenerate'}
      title={`QR code · Table ${table.number}`}
      subtitle={table.name || null}
    >
      {table.status === 'inactive' && (
        <div className="alert alert-warning py-2" role="status">
          <AlertTriangle size={18} className="flex-shrink-0 mt-1" aria-hidden="true" />
          <span>This table is inactive. Customers can&apos;t order from it until it is activated.</span>
        </div>
      )}

      <div className="rm-qr-preview mb-3">
        {previewUrl && <img src={previewUrl} alt={`QR code for table ${table.number}`} />}
        {!previewUrl && !previewError && <Loader2 size={26} className="rm-spin" color="var(--rm-primary)" aria-label="Loading QR code" />}
        {previewError && <p className="rm-text-muted text-center mb-0 rm-text-sm">{previewError}</p>}
      </div>

      {table.qr && (
        <div className="mb-3">
          <label className="form-label" htmlFor="qr-link">Menu link</label>
          <div className="rm-copy-field">
            <input id="qr-link" className="form-control" value={table.qr.url} readOnly onFocus={(e) => e.target.select()} />
            <button type="button" className="btn btn-light btn-icon" onClick={handleCopy} aria-label="Copy menu link">
              <Copy size={16} />
            </button>
          </div>
        </div>
      )}

      <div className="d-grid gap-2 d-sm-flex">
        <LoadingButton
          className="btn btn-primary flex-fill"
          loading={busy === 'pdf'}
          onClick={() => run('pdf', () => downloadFile(tableApi.qrPdfUrl([table._id]), `table-${table.number}-qr.pdf`))}
        >
          <FileText size={16} aria-hidden="true" /> Print card (PDF)
        </LoadingButton>
        <LoadingButton
          className="btn btn-light flex-fill"
          loading={busy === 'png'}
          onClick={() => run('png', () => downloadFile(tableApi.qrPngUrl(table._id, 1024), `table-${table.number}-qr.png`))}
        >
          <Download size={16} aria-hidden="true" /> Download PNG
        </LoadingButton>
      </div>

      <hr className="my-4" />

      {confirmRegenerate ? (
        <div className="alert alert-danger mb-0 flex-column" role="alert">
          <strong>Regenerate this QR code?</strong>
          <span>The current QR code will stop working immediately. You will need to print and replace the card on the table.</span>
          <div className="d-flex gap-2 mt-2">
            <button type="button" className="btn btn-light btn-sm" onClick={() => setConfirmRegenerate(false)} disabled={busy === 'regenerate'}>
              Cancel
            </button>
            <LoadingButton className="btn btn-danger btn-sm" loading={busy === 'regenerate'} onClick={handleRegenerate}>
              Yes, regenerate
            </LoadingButton>
          </div>
        </div>
      ) : (
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-2">
          <span className="rm-text-muted rm-text-sm">Lost or damaged card? Issue a new code.</span>
          <button type="button" className="btn btn-light btn-sm" onClick={() => setConfirmRegenerate(true)}>
            <RefreshCw size={15} aria-hidden="true" /> Regenerate
          </button>
        </div>
      )}
    </Modal>
  );
}
