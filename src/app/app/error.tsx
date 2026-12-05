"use client";
export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <div className="panel" role="alert">
      <h2>This page did not load</h2>
      <p className="muted">{error.message && !error.message.includes("digest") ? error.message : "Something went wrong on our side."}</p>
      <div className="actions"><button className="btn btn--ink" type="button" onClick={reset}>Try again</button><a className="btn btn--quiet" href="/app">Back to the overview</a></div>
    </div>
  );
}
