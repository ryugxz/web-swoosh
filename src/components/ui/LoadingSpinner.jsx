/**
 * LoadingSpinner - Swoosh-themed loading indicator
 * Replaces inline "Loading..." text across the app
 */
function LoadingSpinner({ message = 'Loading...', size }) {
  if (size === 'small') return (
    <span role="status" className="inline-flex items-center justify-center gap-2 h-6">
      <span className="w-4 h-4 rounded-full border-2 border-current border-t-transparent animate-spin" />
      {message}
    </span>
  );
  return (
    <div className="min-h-[40vh] bg-swoosh-black flex flex-col items-center justify-center gap-4">
      <div className="w-8 h-8 border-2 border-swoosh-gold/30 border-t-swoosh-gold rounded-full animate-spin"></div>
      <p className="text-swoosh-gold uppercase tracking-widest text-xs">{message}</p>
    </div>
  );
}

export default LoadingSpinner;
