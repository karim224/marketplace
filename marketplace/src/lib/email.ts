/** Returns false when the message was not delivered. */
export async function sendEmail(to: string, subject: string, link: string) {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    if (process.env.NODE_ENV === "production") return false;
    console.log(`[dev email, NOT sent] to=${to} subject=${subject}\n${link}`);
    return true;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST", headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM, to, subject, text: `${subject}\n\n${link}` }),
  }).catch(() => null);
  return !!res?.ok;
}
