import { notFound } from "next/navigation";
import { page, type Props } from "@/lib/page";
import { requireUser } from "@/lib/auth";
import { skillNames, visibleProject } from "@/lib/queries";
import { ProjectForm } from "@/components/project-form";
import { Files } from "@/components/market";

export default async function EditProject(props: Props) {
  const { locale, tr } = await page(props);
  const { user } = await requireUser(locale);
  const { id } = (await props.params) as { locale: string; id: string };
  const r = await visibleProject(id, user.id);
  if (!r || r.project.clientId !== user.id || (r.project.status !== "draft" && r.project.status !== "open")) notFound();
  return (
    <div className="wrap stack page slim">
      <h1>{tr("editProject")}</h1>
      <div className="card"><ProjectForm locale={locale} project={r.project} skills={(await skillNames("project", [id])).get(id)} /></div>
      <Files locale={locale} kind="project" entityId={id} />
    </div>
  );
}
