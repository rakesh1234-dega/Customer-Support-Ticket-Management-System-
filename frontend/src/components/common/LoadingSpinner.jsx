export function LoadingSpinner({ label = 'Loading...', fullScreen = false, size = 'md' }) {
  const spinnerClass = size === 'sm' ? 'spinner spinner-sm' : 'spinner';
  return (
    <div className={`spinner-container ${fullScreen ? 'spinner-fullscreen' : ''}`} role="status">
      <div className={spinnerClass} />
      {label ? <span>{label}</span> : null}
    </div>
  );
}
