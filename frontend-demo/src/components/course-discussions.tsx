"use client";

import { useCallback, useEffect, useState } from "react";
import { MessageCircle, Send } from "lucide-react";
import { useDemo } from "@/lib/demo-store";
import { courseName, visibleSessions } from "@/lib/demo-repository";
import { getSupabaseClient } from "@/lib/supabase/client";
import { EmptyState, Field, PageHeader } from "./ui";

type Post = { id: string; course_id: string; author_id: string; body: string; created_at: string };
export function CourseDiscussions() {
  const { data, role, personId, notify } = useDemo();
  const teacherCourses = data.courses.filter(course => role === "ADMIN" || course.teacherId === personId);
  const studentCourseIds = new Set(visibleSessions(data, "STUDENT", personId).map(session => session.courseId));
  const courses = role === "STUDENT" ? data.courses.filter(course => studentCourseIds.has(course.id)) : teacherCourses;
  const [courseId, setCourseId] = useState(courses[0]?.id ?? "");
  const [posts, setPosts] = useState<Post[]>([]);
  const [body, setBody] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    if (!courseId) { setPosts([]); return; }
    const { data: rows, error } = await getSupabaseClient().from("course_discussion_posts").select("id,course_id,author_id,body,created_at").eq("course_id", courseId).order("created_at", { ascending: true }).limit(200);
    if (error) { notify("Les échanges ne sont pas disponibles. Vérifiez que la migration de discussions est installée.", "error"); return; }
    setPosts((rows ?? []) as Post[]);
  }, [courseId, notify]);
  useEffect(() => { const timer = window.setTimeout(() => { void load(); }, 0); return () => window.clearTimeout(timer); }, [load]);
  useEffect(() => {
    if (!courseId) return;
    const client = getSupabaseClient();
    const channel = client.channel(`course-discussion-${courseId}`).on("postgres_changes", { event: "*", schema: "public", table: "course_discussion_posts", filter: `course_id=eq.${courseId}` }, () => { void load(); }).subscribe();
    return () => { void client.removeChannel(channel); };
  }, [courseId, load]);
  async function submit(event: React.FormEvent) {
    event.preventDefault();
    const value = body.trim();
    if (!value || busy || !courseId) return;
    setBusy(true);
    const { error } = await getSupabaseClient().from("course_discussion_posts").insert({ course_id: courseId, author_id: personId, body: value });
    if (error) notify("Impossible de publier ce message. Vérifiez les droits d’accès du cours.", "error");
    else { setBody(""); await load(); }
    setBusy(false);
  }
  return <><PageHeader eyebrow="Échanges de cours" title="Discussions" description="Posez une question ou partagez une précision dans un cours auquel vous avez accès." />
    {!courses.length ? <EmptyState title="Aucun cours accessible" description="Les échanges apparaissent après l’affectation d’un cours." /> : <><section className="panel content-panel"><Field label="Cours"><select value={courseId} onChange={event => setCourseId(event.target.value)}>{courses.map(course => <option key={course.id} value={course.id}>{course.title}</option>)}</select></Field>
      <div className="discussion-list" aria-live="polite">{posts.map(post => { const author = data.people.find(person => person.id === post.author_id); return <article className={`discussion-post ${post.author_id === personId ? "discussion-post-mine" : ""}`} key={post.id}><span className="discussion-avatar">{author ? `${author.first[0] ?? ""}${author.last[0] ?? ""}` : "IA"}</span><div><div className="panel-heading"><strong>{author ? `${author.first} ${author.last}` : "Membre du cours"}</strong><time dateTime={post.created_at}>{new Date(post.created_at).toLocaleString("fr-FR", { dateStyle: "medium", timeStyle: "short" })}</time></div><p className="preserve-lines">{post.body}</p></div></article>; })}{!posts.length && <EmptyState title="Aucun échange pour le moment" description="Soyez le premier à poser une question à propos de ce cours." />}</div>
      <form className="discussion-compose" onSubmit={event => void submit(event)}><Field label="Votre message"><textarea required maxLength={4000} rows={3} value={body} onChange={event => setBody(event.target.value)} placeholder="Écrivez un message lié au cours…" /></Field><button className="btn btn-primary" disabled={!body.trim() || busy} aria-busy={busy}><Send size={16} /> {busy ? "Publication…" : "Publier"}</button></form>
    </section><p className="muted"><MessageCircle size={15} /> Les messages sont visibles uniquement aux personnes autorisées sur ce cours.</p></>}
  </>;
}
