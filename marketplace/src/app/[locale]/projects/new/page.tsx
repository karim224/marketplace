import { page, type Props } from "@/lib/page";
import { requireUser } from "@/lib/auth";
import { switchRole } from "@/lib/actions";
import { ProjectForm } from "@/components/project-form";
import { Act } from "@/components/market";

export default async function NewProject(props: Props) {
  const { locale, tr } = await page(props);
  const { user, roles } = await requireUser(locale);
  return (
    <div className="wrap stack page slim">
      <h1>{tr("postProject")}</h1>
      {!roles.includes("client") ? <Act action={switchRole} values={{ locale, role: "client" }} label={`${tr("enable")}: ${tr("roleC")}`} />
        : !user.emailVerifiedAt ? <p className="card">{tr("e_verify")}</p>
        : <div className="card"><ProjectForm locale={locale} /></div>}
    </div>
  );
}
