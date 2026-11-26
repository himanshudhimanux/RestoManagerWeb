import { useId, useRef, useState } from 'react';
import { ImagePlus, Loader2, Trash2, Upload } from 'lucide-react';
import toast from 'react-hot-toast';
import { ACCEPTED_IMAGE_TYPES, MAX_IMAGE_MB, imageUrl, validateImageFile } from '../../utils/image';
import { getErrorMessage } from '../../utils/apiError';

/**
 * Image picker with preview. Uploads immediately via `onUpload(file)` and
 * removes via `onRemove()`; both return promises. `aspect` keeps previews
 * consistent (e.g. "1 / 1", "4 / 3", "16 / 9").
 */
export default function ImageUploader({
  label,
  value,
  onUpload,
  onRemove,
  aspect = '4 / 3',
  previewWidth = 480,
  hint,
  disabled = false,
  disabledMessage,
}) {
  const inputId = useId();
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const problem = validateImageFile(file);
    if (problem) {
      toast.error(problem);
      return;
    }

    setBusy(true);
    try {
      await onUpload(file);
      toast.success('Image uploaded');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const handleRemove = async () => {
    setBusy(true);
    try {
      await onRemove();
      toast.success('Image removed');
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const src = imageUrl(value, { width: previewWidth });

  return (
    <div className="rm-uploader">
      {label && <label className="form-label" htmlFor={inputId}>{label}</label>}

      <div className={`rm-uploader-frame${value ? ' has-image' : ''}`} style={{ aspectRatio: aspect }}>
        {value ? (
          <img src={src} alt="" loading="lazy" />
        ) : (
          <div className="rm-uploader-empty">
            <ImagePlus size={26} aria-hidden="true" />
            <span>{disabled && disabledMessage ? disabledMessage : 'No image yet'}</span>
          </div>
        )}
        {busy && (
          <div className="rm-uploader-busy" role="status" aria-live="polite">
            <Loader2 size={22} className="rm-spin" aria-hidden="true" />
            <span className="visually-hidden">Uploading</span>
          </div>
        )}
      </div>

      <input
        ref={inputRef}
        id={inputId}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES.join(',')}
        className="visually-hidden"
        onChange={handleFile}
        disabled={disabled || busy}
      />

      <div className="d-flex flex-wrap gap-2 mt-2">
        <button
          type="button"
          className="btn btn-light btn-sm"
          onClick={() => inputRef.current?.click()}
          disabled={disabled || busy}
        >
          <Upload size={15} aria-hidden="true" /> {value ? 'Change' : 'Upload'}
        </button>
        {value && onRemove && (
          <button type="button" className="btn btn-light btn-sm text-danger" onClick={handleRemove} disabled={disabled || busy}>
            <Trash2 size={15} aria-hidden="true" /> Remove
          </button>
        )}
      </div>
      <div className="form-text">{hint || `JPG, PNG or WebP, up to ${MAX_IMAGE_MB} MB.`}</div>
    </div>
  );
}
