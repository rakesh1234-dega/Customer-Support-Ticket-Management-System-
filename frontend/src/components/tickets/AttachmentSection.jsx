import { useEffect, useState } from 'react';
import { ticketService } from '../../services/ticketService';
import { ATTACHMENT_LIMITS } from '../../utils/constants';
import { formatFileSize } from '../../utils/formatters';
import { Modal } from '../common/Modal';

export function validateSelectedFiles(fileList, existingCount = 0) {
  const valid = [];
  const errors = [];
  const incoming = Array.from(fileList || []);

  if (existingCount + incoming.length > ATTACHMENT_LIMITS.MAX_FILES) {
    errors.push(`You can attach up to ${ATTACHMENT_LIMITS.MAX_FILES} files at once.`);
  }

  for (const file of incoming.slice(0, Math.max(0, ATTACHMENT_LIMITS.MAX_FILES - existingCount))) {
    if (!ATTACHMENT_LIMITS.ALLOWED_TYPES.includes(file.type)) {
      errors.push(`${file.name}: unsupported type. Use PNG, JPG, WEBP, GIF, or PDF.`);
      continue;
    }
    if (file.size > ATTACHMENT_LIMITS.MAX_SIZE_BYTES) {
      errors.push(`${file.name}: exceeds 5 MB limit.`);
      continue;
    }
    valid.push(file);
  }

  return { valid, errors };
}

export function AttachmentPicker({ files = [], onChange, disabled = false, label = 'Attachments (Optional)' }) {
  const [pickerError, setPickerError] = useState('');

  const handleSelect = (e) => {
    const { valid, errors } = validateSelectedFiles(e.target.files, files.length);
    setPickerError(errors.join(' '));
    if (valid.length > 0) {
      onChange([...files, ...valid]);
    }
    e.target.value = '';
  };

  const handleRemove = (index) => {
    onChange(files.filter((_, i) => i !== index));
    setPickerError('');
  };

  return (
    <div className="form-group">
      <label className="form-label">{label}</label>
      <div style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', flexWrap: 'wrap' }}>
        <label
          className={`btn btn-secondary btn-sm ${disabled ? 'disabled' : ''}`}
          style={{ cursor: disabled ? 'not-allowed' : 'pointer', marginBottom: 0 }}
        >
          <span>Choose Photos / PDF</span>
          <input
            type="file"
            multiple
            accept={ATTACHMENT_LIMITS.ACCEPT_ATTR}
            onChange={handleSelect}
            disabled={disabled || files.length >= ATTACHMENT_LIMITS.MAX_FILES}
            style={{ display: 'none' }}
          />
        </label>
        <span className="form-hint">PNG, JPG, WEBP, GIF, PDF • Max 5 MB each (up to 5 files)</span>
      </div>

      {pickerError ? <span className="form-error">{pickerError}</span> : null}

      {files.length > 0 ? (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.45rem', marginTop: '0.4rem' }}>
          {files.map((file, idx) => (
            <span
              key={`${file.name}-${idx}`}
              className="badge badge-neutral"
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.4rem',
                padding: '0.3rem 0.55rem',
                textTransform: 'none',
              }}
            >
              <span>
                {file.name} ({formatFileSize(file.size)})
              </span>
              <button
                type="button"
                aria-label={`Remove ${file.name}`}
                onClick={() => handleRemove(idx)}
                disabled={disabled}
                style={{
                  border: 'none',
                  background: 'transparent',
                  cursor: 'pointer',
                  fontWeight: 700,
                  color: 'var(--color-text-secondary)',
                  padding: 0,
                  lineHeight: 1,
                }}
              >
                ×
              </button>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ImageThumbnail({ fileId, filename, onPreview }) {
  const [src, setSrc] = useState('');

  useEffect(() => {
    let active = true;
    let objectUrl = '';
    ticketService
      .fetchAttachmentBlob(fileId)
      .then((blob) => {
        if (!active) return;
        objectUrl = URL.createObjectURL(blob);
        setSrc(objectUrl);
      })
      .catch(() => {});
    return () => {
      active = false;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [fileId]);

  if (!src) return null;

  return (
    <button
      type="button"
      onClick={() => onPreview({ fileId, filename, src })}
      style={{
        padding: 0,
        border: '1px solid var(--color-border)',
        borderRadius: '6px',
        overflow: 'hidden',
        cursor: 'pointer',
        background: 'var(--color-bg-subtle)',
        width: '60px',
        height: '46px',
        flexShrink: 0,
      }}
      title={`Preview ${filename}`}
    >
      <img
        src={src}
        alt={filename}
        style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
      />
    </button>
  );
}

export function AttachmentList({ attachments = [], canRemove, onRemove, removingId = '' }) {
  const [previewItem, setPreviewItem] = useState(null);
  const [busyId, setBusyId] = useState('');

  if (!attachments || attachments.length === 0) return null;

  const handleOpenOrDownload = async (att, download = false) => {
    setBusyId(att.fileId);
    try {
      const blob = await ticketService.fetchAttachmentBlob(att.fileId, download);
      const url = URL.createObjectURL(blob);
      if (download) {
        const a = document.createElement('a');
        a.href = url;
        a.download = att.filename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      } else if (att.mimeType?.startsWith('image/')) {
        setPreviewItem({ fileId: att.fileId, filename: att.filename, src: url, revokeOnClose: true });
      } else {
        window.open(url, '_blank', 'noopener,noreferrer');
        setTimeout(() => URL.revokeObjectURL(url), 60000);
      }
    } finally {
      setBusyId('');
    }
  };

  const closePreview = () => {
    if (previewItem?.revokeOnClose && previewItem.src) {
      URL.revokeObjectURL(previewItem.src);
    }
    setPreviewItem(null);
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.65rem' }}>
      {attachments.map((att) => {
        const isImage = att.mimeType?.startsWith('image/');
        const allowDelete = typeof canRemove === 'function' ? canRemove(att) : Boolean(canRemove);

        return (
          <div
            key={att.fileId}
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '0.75rem',
              padding: '0.5rem 0.7rem',
              borderRadius: 'var(--radius-md)',
              border: '1px solid var(--color-border)',
              background: 'var(--color-bg-subtle)',
              flexWrap: 'wrap',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', minWidth: 0 }}>
              {isImage ? (
                <ImageThumbnail
                  fileId={att.fileId}
                  filename={att.filename}
                  onPreview={setPreviewItem}
                />
              ) : (
                <span className="badge badge-info">PDF</span>
              )}
              <div style={{ minWidth: 0 }}>
                <div
                  style={{
                    fontWeight: 600,
                    fontSize: '0.84rem',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                    whiteSpace: 'nowrap',
                    maxWidth: '280px',
                  }}
                >
                  {att.filename}
                </div>
                <div style={{ fontSize: '0.75rem', color: 'var(--color-text-muted)' }}>
                  {formatFileSize(att.size)}
                  {att.uploadedBy?.name ? ` • ${att.uploadedBy.name}` : ''}
                </div>
              </div>
            </div>

            <div style={{ display: 'flex', gap: '0.4rem', alignItems: 'center' }}>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => handleOpenOrDownload(att, false)}
                disabled={busyId === att.fileId}
              >
                {isImage ? 'Preview' : 'View'}
              </button>
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => handleOpenOrDownload(att, true)}
                disabled={busyId === att.fileId}
              >
                Download
              </button>
              {allowDelete ? (
                <button
                  type="button"
                  className="btn btn-danger btn-sm"
                  onClick={() => onRemove?.(att.fileId)}
                  disabled={removingId === att.fileId}
                >
                  {removingId === att.fileId ? '...' : 'Remove'}
                </button>
              ) : null}
            </div>
          </div>
        );
      })}

      <Modal
        isOpen={Boolean(previewItem)}
        title={previewItem?.filename || 'Image Preview'}
        onClose={closePreview}
      >
        {previewItem?.src ? (
          <img
            src={previewItem.src}
            alt={previewItem.filename}
            style={{ width: '100%', maxHeight: '70vh', objectFit: 'contain', borderRadius: '6px' }}
          />
        ) : null}
      </Modal>
    </div>
  );
}
