"use server";
import { z } from "zod";
import argon2 from "argon2";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import { signIn, signOut } from "@/lib/auth";

const loginSchema = z.object({ login: z.string().trim().min(1).max(120), password: z.string().min(1).max(256), redirectTo:z.string().optional() });
export async function loginAction(formData: FormData) {
  const parsed = loginSchema.safeParse({ login: formData.get("login"), password: formData.get("password"), redirectTo:formData.get("redirectTo")||undefined });
  if (!parsed.success) redirect("/connexion?erreur=1");
  const login = parsed.data.login.toUpperCase();
  const forwarded=(await headers()).get("x-forwarded-for")?.split(",").at(-1)?.trim()??"unknown";
  const throttleKey=createHash("sha256").update(`${forwarded}\0${login}`).digest("hex");
  const now=new Date();
  let throttle=await db.loginThrottle.findUnique({where:{key:throttleKey}});
  if(throttle?.lockedUntil&&throttle.lockedUntil>now)redirect("/connexion?erreur=1");
  if(!throttle||now.getTime()-throttle.windowStartedAt.getTime()>15*60_000){await db.loginThrottle.upsert({where:{key:throttleKey},create:{key:throttleKey,attempts:0,windowStartedAt:now},update:{attempts:0,windowStartedAt:now,lockedUntil:null}});throttle=await db.loginThrottle.findUnique({where:{key:throttleKey}});}
  const user = await db.user.findUnique({ where: { login } });
  const valid = user?.active ? await argon2.verify(user.passwordHash, parsed.data.password).catch(() => false) : false;
  if (!valid || !user) {const attempts=(throttle?.attempts??0)+1;await db.loginThrottle.upsert({where:{key:throttleKey},create:{key:throttleKey,attempts,windowStartedAt:now,lockedUntil:attempts>=5?new Date(now.getTime()+10*60_000):null},update:{attempts,lockedUntil:attempts>=5?new Date(now.getTime()+10*60_000):null}});redirect("/connexion?erreur=1");}
  if(throttle)await db.loginThrottle.update({where:{key:throttleKey},data:{attempts:0,lockedUntil:null,windowStartedAt:now}});
  await signIn(user);
  if (user.mustChangePassword) redirect("/mot-de-passe/changer");
  if(parsed.data.redirectTo?.startsWith("/rejoindre/")) redirect(parsed.data.redirectTo);
  redirect(user.role === "ADMIN" ? "/admin" : user.role === "TEACHER" ? "/enseignant" : "/etudiant");
}
export async function logoutAction() { await signOut(); redirect("/connexion"); }
