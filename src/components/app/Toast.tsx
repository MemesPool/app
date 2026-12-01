interface ToastProps {
  message: string | null;
}

/** Small glass toast. The live region stays mounted so screen readers announce changes. */
export function Toast({ message }: ToastProps) {
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-6 z-[80] flex justify-center px-4">
      {message && (
        <p key={message} className="glass toast-in m-0 !rounded-full px-5 py-3 font-mono text-[0.8rem] text-bone">
          {message}
        </p>
      )}
    </div>
  );
}
