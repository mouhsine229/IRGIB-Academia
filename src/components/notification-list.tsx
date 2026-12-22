import Link from "next/link";
import {markNotificationReadAction} from "@/app/actions/admin";
import type {Notification} from "@prisma/client";
export function NotificationList({items,returnTo}:{items:Notification[];returnTo:string}){
  return <section className="card">{items.length?items.map(n=><article key={n.id} className="activity-row" style={{alignItems:"flex-start"}}><i className="dot" style={{background:n.readAt?"#bdc8cd":"#43a397"}}/><div style={{flex:1}}><Link href={n.href}><strong>{n.title}</strong></Link><p className="sub">{n.body}</p><small className="muted">{n.createdAt.toLocaleString("fr-FR",{timeZone:"Africa/Porto-Novo"})}</small></div>{!n.readAt&&<form action={markNotificationReadAction.bind(null,n.id,returnTo)}><button className="btn">Marquer comme lue</button></form>}</article>):<div className="empty">Aucune notification.</div>}</section>;
}
