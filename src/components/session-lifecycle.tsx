import {changeSessionStateAction} from "@/app/actions/session-lifecycle";
import {ConfirmSubmit} from "@/components/confirm-submit";
import type {SessionStatus} from "@prisma/client";
export function SessionLifecycle({id,status}:{id:string;status:SessionStatus}){
  const options=status==="OPEN"||status==="SCHEDULED"?[["CLOSED","Clôturer"],["CANCELLED","Annuler"]]:status==="CLOSED"||status==="CANCELLED"?[["ARCHIVED","Archiver"]]:[];
  if(!options.length)return null;
  return <form action={changeSessionStateAction.bind(null,id)} className="card" style={{marginTop:16}}><h2 style={{fontSize:16}}>Cycle de la session</h2><label className="label">Action</label><select className="input" name="state">{options.map(([v,l])=><option key={v} value={v}>{l}</option>)}</select><label className="label">Motif *</label><textarea className="input" name="reason" minLength={5} maxLength={1000} required rows={2}/><div style={{marginTop:10}}><ConfirmSubmit message="Confirmer le changement d’état de cette session ?">Confirmer le changement</ConfirmSubmit></div></form>;
}
