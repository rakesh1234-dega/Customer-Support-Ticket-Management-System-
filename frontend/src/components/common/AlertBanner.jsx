import { XIcon } from './Icons';

export function AlertBanner({ type = 'error', message, onClose }) {
  if (!message) return null;

  return (
    <div className={`alert alert-${type}`} role="alert">
      <span>{message}</span>
      {onClose ? (
        <button
          type="button"
          className="btn-ghost"
          onClick={onClose}
          aria-label="Dismiss alert"
          style={{ padding: '2px', border: 'none', background: 'transparent', cursor: 'pointer' }}
        >
          <XIcon size={16} />
        </button>
      ) : null}
    </div>
  );
}
