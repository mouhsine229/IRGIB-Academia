"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore, type ReactNode } from "react";
import {
  BarChart3, Bell, BookMarked, BookOpen, CalendarDays, ClipboardCheck, MessageCircle,
  ChevronRight, GraduationCap, LayoutDashboard, LogOut,
  Menu, Moon, Sun, UserRound, Users, UsersRound, X, type LucideIcon,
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
      { label: "Cours", path: "/admin/cours", icon: BookOpen }, { label: "Sessions", path: "/admin/sessions", icon: CalendarDays }, { label: "Agenda", path: "/admin/agenda", icon: CalendarDays },
      { label: "Classes", path: "/admin/classes", icon: GraduationCap },
    ] },
    { title: "Gestion", items: [
      { label: "Étudiants", path: "/admin/etudiants", icon: Users }, { label: "Enseignants", path: "/admin/enseignants", icon: UsersRound },
      { label: "Résultats", path: "/admin/resultats", icon: BarChart3 }, { label: "Rapports", path: "/admin/rapports", icon: BarChart3 }, { label: "Échanges", path: "/admin/discussions", icon: MessageCircle }, { label: "Notifications", path: "/admin/notifications", icon: Bell },
    ] },
  ],
  TEACHER: [
    { title: "Espace pédagogique", items: [
      { label: "Tableau de bord", path: "/enseignant", icon: LayoutDashboard },
      { label: "Mes cours", path: "/enseignant/mes-cours", icon: BookOpen },
      { label: "À corriger", path: "/enseignant/corrections", icon: ClipboardCheck },
      { label: "Sessions de cours", path: "/enseignant/mes-sessions", icon: CalendarDays },
      { label: "Agenda", path: "/enseignant/agenda", icon: CalendarDays },
      { label: "Mes étudiants", path: "/enseignant/etudiants", icon: Users },
      { label: "Résultats", path: "/enseignant/resultats", icon: BarChart3 },
      { label: "Rapports", path: "/enseignant/rapports", icon: BarChart3 },
      { label: "Échanges", path: "/enseignant/discussions", icon: MessageCircle },
      { label: "Notifications", path: "/enseignant/notifications", icon: Bell },
      { label: "Profil", path: "/enseignant/profil", icon: UserRound },
    ] },
  ],
  STUDENT: [
    { title: "Mon apprentissage", items: [
      { label: "Accueil", path: "/etudiant", icon: LayoutDashboard }, { label: "Agenda", path: "/etudiant/agenda", icon: CalendarDays }, { label: "Mes cours", path: "/etudiant/mes-cours", icon: BookOpen },
      { label: "Ma bibliothèque", path: "/etudiant/bibliotheque", icon: BookMarked }, { label: "Mes résultats", path: "/etudiant/resultats", icon: BarChart3 },
      { label: "Échanges", path: "/etudiant/discussions", icon: MessageCircle }, { label: "Notifications", path: "/etudiant/notifications", icon: Bell }, { label: "Profil", path: "/etudiant/profil", icon: UserRound },
    ] },
  ],
};
export function BrandLogo({ compact = false, variant = "dark" }: { compact?: boolean; variant?: "light" | "dark" }) {
  if (compact) {
    return <Image className="brand-symbol" src="/icons/icon-192.png" alt="IRGIB Academia" width={54} height={54} priority unoptimized />;
  }
  const source = variant === "dark" ? "/brand/logo-full-dark.png" : "/brand/logo-full-light.png";
  const dimensions = variant === "dark" ? { width: 395, height: 145 } : { width: 710, height: 255 };
  return <span className={`brand-logo brand-logo-${variant}`}>
    <Image className="brand-logo-image" src={source} alt="IRGIB Academia" {...dimensions} priority unoptimized />
  </span>;
}
function subscribeTheme(listener: () => void) {
  window.addEventListener("irgib-theme-change", listener);
  window.addEventListener("storage", listener);
  return () => { window.removeEventListener("irgib-theme-change", listener); window.removeEventListener("storage", listener); };
}
function getDarkTheme() { return document.documentElement.dataset.theme === "dark"; }
export function ThemeToggle({ floating = false }: { floating?: boolean }) {
  const dark = useSyncExternalStore(subscribeTheme, getDarkTheme, () => false);
  useEffect(() => {
    let preference = "light";
    try { preference = localStorage.getItem("irgib-theme") ?? "light"; } catch { /* storage may be disabled */ }
    document.documentElement.dataset.theme = preference;
    window.dispatchEvent(new Event("irgib-theme-change"));
  }, []);
  function toggle() {
    const next = dark ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("irgib-theme", next); } catch { /* theme remains active for this page */ }
    window.dispatchEvent(new Event("irgib-theme-change"));
  }
  return <button className={`theme-toggle ${floating ? "theme-toggle-floating" : ""}`} type="button" onClick={toggle} aria-label={dark ? "Passer au thème clair" : "Passer au thème sombre"} aria-pressed={dark} title={dark ? "Thème clair" : "Thème sombre"}>{dark ? <Sun size={17} /> : <Moon size={17} />}<span>{dark ? "Clair" : "Sombre"}</span></button>;
}
export function AppShell({ children }: { children: ReactNode }) {
  const { role, data, personId, signOut } = useDemo();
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
        <button className="side-exit" type="button" aria-label="Se déconnecter" onClick={() => { void signOut().finally(() => router.push(base)); }}><LogOut size={18} /></button>
      </div>
    </aside>
    <div className="workspace">
      <header className="topbar">
        <button ref={menuButton} className="menu-toggle icon-btn" aria-label="Ouvrir la navigation" aria-expanded={drawer} onClick={() => setDrawer(true)}><Menu size={22} /></button>
        <div className="breadcrumbs"><span>Espace {roleLabels[role].toLocaleLowerCase("fr")}</span><ChevronRight size={15} /><strong>{active?.label ?? "Vue détaillée"}</strong></div>
        <div className="top-actions">
          <ThemeToggle />
          <Link href={`${base}/notifications`} className="top-icon" aria-label={`Notifications, ${unread} non lues`}><Bell size={20} />{unread > 0 && <i />}</Link>
          <Link href={`${base}/profil`} className="top-avatar" aria-label="Mon profil">{role === "TEACHER" ? <TeacherAvatar person={person} size={38} /> : initials}</Link>
        </div>
      </header>
      <main className="main-content" key={role}>{children}</main>
      <footer className="app-footer"><span>IRGIB Academia · IRGIB AFRICA</span></footer>
    </div>
    {needsPhoto && person && <Modal title="Ajoutez votre photo de profil" description="Une photo personnelle est nécessaire pour votre espace enseignant." onClose={() => router.push("/enseignant")}>
      <PhotoEditor person={person} /><button className="btn btn-ghost" onClick={() => router.push("/enseignant")}>Quitter cet espace</button>
    </Modal>}
  </div>;
}
