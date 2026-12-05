import Link from "next/link";
import { session } from "../_lib/session";
import { listQuestions } from "@/lib/services/workflow";
import { fmtDateTime } from "@/lib/format";
import { Back, Empty, PageHead } from "../_ui/bits";
import { Submit } from "../_ui/client";
import { answerQuestionAction } from "../actions";

export const metadata = { title: "Questions" };

export default async function Questions({ searchParams }: { searchParams: Promise<{ show?: string }> }) {
  const { show } = await searchParams;
  const { ctx } = await session();
  const rows = await listQuestions(ctx, { status: show === "answered" ? "answered" : "open" });
  const back = show === "answered" ? "/app/questions?show=answered" : "/app/questions";
  return (
    <>
      <PageHead title="Questions" lead="What agents could not decide from the documents. Your answers become part of the handoff, so the next agent does not ask again." />
      <section className="panel panel--flush">
        <nav className="tabs tabs--inset" aria-label="Filter questions">
          <Link href="/app/questions" aria-current={show !== "answered" ? "page" : undefined}>Open</Link>
          <Link href="/app/questions?show=answered" aria-current={show === "answered" ? "page" : undefined}>Answered</Link>
        </nav>
        {rows.length === 0 ? <Empty title={show === "answered" ? "No answered questions yet" : "No open questions"}>Agents ask with ask_question when a cost could go either way.</Empty> : (
          <ul className="list panel__pad">
            {rows.map((q) => (
              <li key={q.id}>
                <p className="meta"><Link href={`/app/e/${q.entity_id}`}>{q.entity_name}</Link><span>Asked by {q.raised_by}</span><span>{fmtDateTime(q.created_at)}</span></p>
                <p>{q.text}</p>
                {q.status === "open" ? (ctx.canWrite ? (
                  <form action={answerQuestionAction} className="inline-form">
                    <Back to={back} /><input type="hidden" name="id" value={q.id} />
                    <label htmlFor={`a-${q.id}`} className="visually-hidden">Answer</label>
                    <input id={`a-${q.id}`} name="answer" required placeholder="Your answer" />
                    <Submit className="btn btn--card btn--sm">Answer</Submit>
                  </form>
                ) : null) : <p className="small"><strong>{q.answered_by}:</strong> {q.answer}</p>}
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
