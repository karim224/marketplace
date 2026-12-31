import { and, desc, eq, gt } from "drizzle-orm";
import { authenticator } from "otplib";
import QRCode from "qrcode";
import { db, sessions } from "@/db";
import { page, type Props } from "@/lib/page";
import { requireUser } from "@/lib/auth";
import { decrypt } from "@/lib/crypto";
import { changePassword, disableTwoFactor, enableTwoFactor, signOutOthers, startTwoFactor } from "@/lib/actions";
import { ActionForm } from "@/components/form";
import { Field } from "@/components/ui";
export default async function Security(props: Props) {
  const { locale, tr } = await page(props);
  const { user, session } = await requireUser(locale);
  const list = await db.select().from(sessions).where(and(eq(sessions.userId, user.id), gt(sessions.expiresAt, new Date()), eq(sessions.mfaPending, false))).orderBy(desc(sessions.createdAt));
  const secret = !user.totpEnabled && user.totpSecretEnc ? decrypt(user.totpSecretEnc) : null;
  const qr = secret ? await QRCode.toDataURL(authenticator.keyuri(user.email, "Sanaa Works", secret)) : null;
  const hidden = <input type="hidden" name="locale" value={locale} />;
  return (
    <div className="wrap stack" style={{ paddingBlock: "2rem", maxWidth: "40rem" }}>
      <h1>{tr("security")}</h1>
      <section className="card stack"><h2>{tr("changePw")}</h2>
        <ActionForm action={changePassword} locale={locale} submit={tr("changePw")}>
          <Field label={tr("currentPw")} name="current" type="password" required />
          <Field label={tr("newPw")} name="password" type="password" required minLength={10} />
          <Field label={tr("confirm")} name="confirm" type="password" required />
        </ActionForm></section>
      <section className="card stack"><h2>{tr("twoFactor")}</h2>
        {/* One ActionForm instance stays mounted while enabling, so recovery codes remain visible. */}
        {user.totpEnabled && !secret ? <p>{tr("on")}</p> : null}
        {!user.totpEnabled && !secret && <form action={startTwoFactor}>{hidden}<button className="btn">{tr("setup2fa")}</button></form>}
        {secret && <><p>{tr("scan")}</p>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={qr!} alt="QR" width={200} height={200} /><code dir="ltr">{secret}</code>
          <ActionForm action={enableTwoFactor} locale={locale} submit={tr("confirmCode")}><Field label={tr("code")} name="code" inputMode="numeric" required dir="ltr" /></ActionForm></>}
        {user.totpEnabled && <ActionForm action={disableTwoFactor} locale={locale} submit={tr("disable2fa")} danger><Field label={tr("currentPw")} name="current" type="password" required /><Field label={tr("code")} name="code" required dir="ltr" /></ActionForm>}
      </section>
      <section className="card stack"><h2>{tr("sessions")}</h2>
        {list.map((s) => <div key={s.id}><div dir="ltr" style={{ wordBreak: "break-word" }}>{s.userAgent ?? "?"}</div><small className="muted">{s.createdAt.toLocaleString(locale === "ar" ? "ar-EG" : "en-GB", { timeZone: "Africa/Cairo" })}{s.id === session.id ? ` · ${tr("current")}` : ""}</small></div>)}
        {list.length > 1 && <form action={signOutOthers}>{hidden}<button className="btn alt">{tr("signOutOthers")}</button></form>}
      </section>
    </div>
  );
}
