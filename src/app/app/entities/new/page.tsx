import { PageHead } from "../../_ui/bits";
import { EntityForm } from "../../_ui/EntityForm";
import { createEntityAction } from "../../actions";

export const metadata = { title: "Add an entity" };

export default function NewEntity() {
  return (
    <>
      <PageHead title="Add an entity" crumbs={[{ href: "/app", label: "Overview" }]}
        lead="A company, a person or a trust, with its own IRD number. You can add more later and switch between them." />
      <section className="panel panel--narrow">
        <EntityForm action={createEntityAction} back="/app/entities/new" submitLabel="Add the entity" />
      </section>
    </>
  );
}
