"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  Activity, ArrowLeftRight, BarChart3, Bell, BookMarked, BookOpen, CalendarDays,
  ChevronDown, ChevronRight, GraduationCap, LayoutDashboard, LogOut,
  Menu, UserRound, Users, UsersRound, X, type LucideIcon,
} from "lucide-react";
import { useDemo } from "@/lib/demo-store";
import { fullName } from "@/lib/demo-repository";
import { roleLabels, rolePaths, type Role } from "@/lib/types";
import { PhotoEditor, TeacherAvatar } from "./teacher-profile";
import { Modal } from "./ui";

type NavItem = { label: string; path: string; icon: LucideIcon };
const navigation: Record<Role, { title: string; items: NavItem[] }[]> = {
  ADMIN: [
    { title: "Vue générale", items: [{ label: "Tableau de bord", path: "/admin", icon: LayoutDashboard }] },
    { title: "Pédagogie", items: [
      { label: "Cours", path: "/admin/cours", icon: BookOpen }, { label: "Sessions", path: "/admin/sessions", icon: CalendarDays },
      { label: "Classes", path: "/admin/classes", icon: GraduationCap },
    ] },
    { title: "Gestion", items: [
      { label: "Étudiants", path: "/admin/etudiants", icon: Users }, { label: "Enseignants", path: "/admin/enseignants", icon: UsersRound },
      { label: "Résultats", path: "/admin/resultats", icon: BarChart3 }, { label: "Notifications", path: "/admin/notifications", icon: Bell },
    ] },
  ],
  TEACHER: [
    { title: "Espace pédagogique", items: [
      { label: "Tableau de bord", path: "/enseignant", icon: LayoutDashboard },
      { label: "Mes cours", path: "/enseignant/mes-cours", icon: BookOpen },
      { label: "Mes sessions", path: "/enseignant/mes-sessions", icon: CalendarDays },
      { label: "Mes étudiants", path: "/enseignant/etudiants", icon: Users },
      { label: "Résultats", path: "/enseignant/resultats", icon: BarChart3 },
      { label: "Notifications", path: "/enseignant/notifications", icon: Bell },
      { label: "Profil", path: "/enseignant/profil", icon: UserRound },
    ] },
  ],
  STUDENT: [
    { title: "Mon apprentissage", items: [
      { label: "Accueil", path: "/etudiant", icon: LayoutDashboard }, { label: "Mes cours", path: "/etudiant/mes-cours", icon: BookOpen },
      { label: "Ma bibliothèque", path: "/etudiant/bibliotheque", icon: BookMarked }, { label: "Mes résultats", path: "/etudiant/resultats", icon: BarChart3 },
      { label: "Notifications", path: "/etudiant/notifications", icon: Bell }, { label: "Profil", path: "/etudiant/profil", icon: UserRound },
    ] },
  ],
};
export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return <div className={`brand-logo ${compact ? "brand-compact" : ""}`}>
    <span className="brand-mark"><Image src="/brand/Sans titre.png" alt="Blason officiel IRGIB AFRICA" width={54} height={54} priority unoptimized /></span>
    {!compact && <span className="brand-text"><strong>IRGIB Academia</strong><small>IRGIB AFRICA</small></span>}
  </div>;
}
export function AppShell({ children }: { children: ReactNode }) {
  const { role, data, personId, chooseRole, reset } = useDemo();
  const path = usePathname();
  const router = useRouter();
  const [drawer, setDrawer] = useState(false);
  const closeDrawer = useRef<HTMLButtonElement>(null);
  const menuButton = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!drawer) return;
    closeDrawer.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setDrawer(false); menuButton.current?.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [drawer]);
  const person = data.people.find(p => p.id === personId);
  const unread = data.notices.filter(n => n.personId === personId && !n.read).length;
  const base = rolePaths[role];
  const active = navigation[role].flatMap(g => g.items).filter(n => (path === "/" && n.path === base) || path === n.path || (n.path !== base && path.startsWith(n.path + "/"))).at(-1);
  const switchRole = (next: Role) => { chooseRole(next); setDrawer(false); router.push(rolePaths[next]); };
  const initials = person ? person.first[0] + person.last[0] : "IA";
  const needsPhoto = role === "TEACHER" && (path === "/enseignant" || path.startsWith("/enseignant/")) && person?.role === "TEACHER" && !person.photo;
  return <div className={`app-shell ${data.preferences[`density-${personId}`] === "Compacte" ? "compact-density" : ""}`}>
    {drawer && <button className="drawer-backdrop" aria-label="Fermer la navigation" onClick={() => setDrawer(false)} />}
    <aside className={`sidebar ${drawer ? "sidebar-open" : ""}`}>
      <div className="sidebar-brand"><Link href={base} onClick={() => setDrawer(false)}><BrandLogo /></Link><button ref={closeDrawer} className="mobile-close icon-btn" aria-label="Fermer" onClick={() => { setDrawer(false); menuButton.current?.focus(); }}><X size={20} /></button></div>
      <div className="side-scroll">{navigation[role].map(group => <div className="nav-group" key={group.title}>
        <div className="nav-caption">{group.title}</div>
        <nav aria-label={group.title}>{group.items.map(({ label, path: href, icon: Icon }) => <Link key={href} href={href}
          className={`nav-link ${active?.path === href ? "nav-active" : ""}`} aria-current={active?.path === href ? "page" : undefined} onClick={() => setDrawer(false)}>
          <Icon size={19} strokeWidth={1.7} /><span>{label}</span>{active?.path === href && <ChevronRight className="nav-chevron" size={15} />}
          {label === "Notifications" && unread > 0 && <span className="nav-count">{unread}</span>}
        </Link>)}</nav>
      </div>)}</div>
      <div className="side-profile"><Link href={`${base}/profil`} onClick={() => setDrawer(false)}>{role === "TEACHER" ? <TeacherAvatar person={person} /> : <span className="avatar">{initials}</span>}<span><strong>{fullName(person)}</strong><small>{roleLabels[role]}</small></span></Link>
        <Link className="side-exit" href="/connexion" aria-label="Retour à la connexion"><LogOut size={18} /></Link>
      </div>
    </aside>
    <div className="workspace">
      <header className="topbar">
        <button ref={menuButton} className="menu-toggle icon-btn" aria-label="Ouvrir la navigation" aria-expanded={drawer} onClick={() => setDrawer(true)}><Menu size={22} /></button>
        <div className="breadcrumbs"><span>Espace {roleLabels[role].toLocaleLowerCase("fr")}</span><ChevronRight size={15} /><strong>{active?.label ?? "Vue détaillée"}</strong></div>
        <div className="top-actions">
          <span className="demo-hint">Données fictives · aucun envoi</span>
          <details className="demo-menu"><summary><span className="demo-indicator" />Démonstration <ChevronDown size={15} /></summary>
            <div className="dropdown"><div className="dropdown-caption">Changer de profil démo</div><p className="dropdown-note">Données fictives, aucun envoi au serveur.</p>
              {(["ADMIN", "TEACHER", "STUDENT"] as Role[]).map(r => <button key={r} onClick={e => { e.currentTarget.closest("details")?.removeAttribute("open"); switchRole(r); }}>
                <ArrowLeftRight size={16} />{roleLabels[r]}{role === r && <span className="current-label">Actif</span>}
              </button>)}
              <button onClick={e => { e.currentTarget.closest("details")?.removeAttribute("open"); reset(); }}><Activity size={16} />Réinitialiser les données</button>
            </div>
          </details>
          <Link href={`${base}/notifications`} className="top-icon" aria-label={`Notifications, ${unread} non lues`}><Bell size={20} />{unread > 0 && <i />}</Link>
          <Link href={`${base}/profil`} className="top-avatar" aria-label="Mon profil">{role === "TEACHER" ? <TeacherAvatar person={person} size={38} /> : initials}</Link>
        </div>
      </header>
      <main className="main-content" key={role}>{children}</main>
      <footer className="app-footer"><span>IRGIB Academia · IRGIB AFRICA</span><span>Mode de démonstration · données fictives</span></footer>
    </div>
    {needsPhoto && person && <Modal title="Ajoutez votre photo de profil" description="Une photo personnelle est nécessaire pour votre espace enseignant." onClose={() => router.push("/connexion")}>
      <PhotoEditor person={person} /><button className="btn btn-ghost" onClick={() => router.push("/connexion")}>Quitter cet espace</button>
    </Modal>}
  </div>;
}
