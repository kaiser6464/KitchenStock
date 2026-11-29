export default function LoadError({ error, onRetry }: { error: string; onRetry(): void }) {
  return (
    <div className="card centre">
      <p className="error">Couldn't load — {error}</p>
      <button onClick={onRetry}>Retry</button>
    </div>
  );
}
