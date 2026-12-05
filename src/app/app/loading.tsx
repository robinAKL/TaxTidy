export default function Loading() {
  return (
    <div className="panel" role="status" aria-live="polite">
      <div className="skeleton skeleton--title" />
      <div className="skeleton" />
      <div className="skeleton skeleton--short" />
      <span className="visually-hidden">Loading</span>
    </div>
  );
}
