"use client";
import Link from "next/link";
import {usePathname} from "next/navigation";
import {Activity,Bell,BookOpen,Building2,ClipboardList,GraduationCap,LayoutDashboard,Users,UserRound} from "lucide-react";

const icons={dashboard:LayoutDashboard,book:BookOpen,building:Building2,clipboard:ClipboardList,activity:Activity,students:GraduationCap,users:Users,bell:Bell,profile:UserRound};
export type NavItem={label:string;href:string;icon:keyof typeof icons};
export function SpaceNav({items}:{items:NavItem[]}){
  const pathname=usePathname();
  const current=items.filter(item=>pathname===item.href||pathname.startsWith(`${item.href}/`)).sort((a,b)=>b.href.length-a.href.length)[0];
  return <nav className="nav" aria-label="Navigation de votre espace">{items.map(item=>{const Icon=icons[item.icon];const active=current?.href===item.href;return <Link key={item.href} href={item.href} className={active?"active":undefined} aria-current={active?"page":undefined}><Icon aria-hidden="true"/>{item.label}</Link>})}</nav>;
}
