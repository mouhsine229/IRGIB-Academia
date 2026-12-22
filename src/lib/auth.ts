import "server-only";
import { cookies } from "next/headers";
import { createHash, randomBytes } from "node:crypto";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import type { Role, User } from "@prisma/client";

const COOKIE = "irgib_session";
const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export async function signIn(user: User) {
  const raw = randomBytes(32).toString("base64url");
  await db.authSession.create({ data: { tokenHash: digest(raw), userId: user.id, expiresAt: new Date(Date.now() + 1000 * 60 * 60 * 12) } });
  (await cookies()).set(COOKIE, raw, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", maxAge: 60 * 60 * 12 });
}
export async function currentUser() {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const session = await db.authSession.findUnique({ where: { tokenHash: digest(raw) }, include: { user: true } });
  if (!session || session.revokedAt || session.expiresAt <= new Date() || !session.user.active) return null;
  return session.user;
}
export async function requireRole(role: Role) {
  const user = await currentUser();
  if (!user) redirect("/connexion");
  if (user.role !== role) redirect(user.role === "ADMIN" ? "/admin" : user.role === "TEACHER" ? "/enseignant" : "/etudiant");
  if (user.mustChangePassword) redirect("/mot-de-passe/changer");
  return user;
}
export async function signOut() {
  const jar = await cookies(); const raw = jar.get(COOKIE)?.value;
  if (raw) await db.authSession.updateMany({ where: { tokenHash: digest(raw), revokedAt: null }, data: { revokedAt: new Date() } });
  jar.delete(COOKIE);
}
