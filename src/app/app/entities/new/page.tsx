import { getT } from "@/lib/i18n/server";
import { PageHead } from "../../_ui/bits";
import { EntityForm } from "../../_ui/EntityForm";
import { createEntityAction } from "../../actions";

export async function generateMetadata() {
  const t = await getT();
  return { title: t("Add an entity") };
}

export default async function NewEntity() {
  const t = await getT();
  return (
    <>
      <PageHead title={t("Add an entity")} crumbs={[{ href: "/app", label: t("Overview") }]}
        lead={t("A company, a person or a trust, with its own IRD number. You can add more later and switch between them.")} />
      <section className="panel panel--narrow">
        <EntityForm action={createEntityAction} back="/app/entities/new" submitLabel={t("Add the entity")} />
      </section>
    </>
  );
}
