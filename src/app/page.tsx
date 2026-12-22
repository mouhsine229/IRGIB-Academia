import { redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
export default async function Home(){const user=await currentUser();if(!user)redirect("/connexion");redirect(user.role==="ADMIN"?"/admin":user.role==="TEACHER"?"/enseignant":"/etudiant")}
