"use server";
import {requireRole} from "@/lib/auth";
import {db} from "@/lib/db";
import {studentRows} from "@/lib/csv";
import {createManagedUserAction} from "@/app/actions/admin";
export type ImportResult={line:number;login:string;status:string;temporaryPassword?:string};
export async function importStudentsAction(text:string):Promise<ImportResult[]>{
  await requireRole("ADMIN");
  if(text.length>100000)throw new Error("Fichier trop volumineux.");
  const rows=studentRows(text);if(rows.length>100)throw new Error("100 lignes maximum par import.");
  const classes=await db.academicClass.findMany({where:{active:true},select:{id:true,name:true}});
  const results:ImportResult[]=[];const seen=new Set<string>();
  for(const row of rows){
    const cls=classes.find(c=>c.name.toUpperCase()===row.className.toUpperCase());
    if(!row.login||!row.firstName||!row.lastName||!cls||seen.has(row.login)){results.push({line:row.line,login:row.login,status:"Champs manquants, classe inconnue ou doublon"});continue;}
    seen.add(row.login);
    const fd=new FormData();for(const [key,value] of Object.entries({role:"STUDENT",login:row.login,firstName:row.firstName,lastName:row.lastName,classId:cls.id}))fd.set(key,value);
    try{const result=await createManagedUserAction({},fd);results.push({line:row.line,login:row.login,status:result.error??"Créé",temporaryPassword:result.temporaryPassword});}
    catch{results.push({line:row.line,login:row.login,status:"Création impossible"});}
  }
  return results;
}
