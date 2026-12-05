import Link from "next/link";
export default function NotFound() {
  return (
    <div className="panel">
      <h2>Not in this workspace</h2>
      <p className="muted">It may have been removed, or it belongs to another workspace. Switch workspace from the menu if you have more than one.</p>
      <div className="actions"><Link className="btn btn--ink" href="/app">Back to the overview</Link></div>
    </div>
  );
}
