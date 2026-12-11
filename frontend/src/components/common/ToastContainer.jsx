import { useToast } from '../../hooks/useToast';
import { XIcon } from './Icons';

export function ToastContainer() {
  const { toasts, removeToast } = useToast();

  if (!toasts.length) return null;

  return (
    <div className="toast-container" aria-live="polite">
      {toasts.map((toast) => (
        <div key={toast.id} className={`toast toast-${toast.type}`}>
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => removeToast(toast.id)}
            aria-label="Close notification"
            style={{ border: 'none', background: 'transparent', cursor: 'pointer', padding: '2px' }}
          >
            <XIcon size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
