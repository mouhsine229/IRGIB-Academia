"use server";
import { z } from "zod";
import argon2 from "argon2";
import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { db } from "@/lib/db";
const schema=z.object({password:z.string().min(8).max(256),confirm:z.string().min(8).max(256)}).refine(v=>v.password===v.confirm);
export async function changePasswordAction(formData:FormData){const user=await currentUser();if(!user)redirect("/connexion");const p=schema.safeParse({password:formData.get("password"),confirm:formData.get("confirm")});if(!p.success)redirect("/mot-de-passe/changer?erreur=1");await db.user.update({where:{id:user.id},data:{passwordHash:await argon2.hash(p.data.password,{type:argon2.argon2id}),mustChangePassword:false}});await db.authSession.updateMany({where:{userId:user.id,revokedAt:null},data:{revokedAt:new Date()}});redirect("/connexion?password=ok");}
