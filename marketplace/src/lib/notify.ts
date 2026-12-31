import { db, notifications } from "@/db";
export type Note = "n_invite" | "n_proposal" | "n_hired" | "n_message" | "n_contract";
/** A failed notification must never undo or fail the action that caused it. */
export const notify = (userId: string, type: Note, href: string) => db.insert(notifications).values({ userId, type, data: { href } }).then(() => {}, console.error);
