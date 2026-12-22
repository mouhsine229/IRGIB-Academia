"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { saveAnswerAction } from "@/app/actions/student";

const prefix = (attemptId: string) => `irgib:draft:${attemptId}:`;
const announce = () => window.dispatchEvent(new Event("irgib-drafts-changed"));

export function AnswerAutoSave({ sessionId, attemptId, questionId, prompt, options, savedChoice }: {
  sessionId: string; attemptId: string; questionId: string; prompt: string;
  options: string[]; savedChoice?: number;
}) {
  const key = prefix(attemptId) + questionId;
  const [choice, setChoice] = useState<number | undefined>(savedChoice);
  const [status, setStatus] = useState<"idle" | "saved" | "pending" | "failed">(savedChoice === undefined ? "idle" : "saved");
  const [sending, setSending] = useState(false);
  const [ready, setReady] = useState(false);
  const busy = useRef(false);

  const synchronize = useCallback(async () => {
    if (busy.current) return;
    let draft: string | null;
    try { draft = localStorage.getItem(key); } catch { setStatus("failed"); return; }
    if (draft === null) return;
    const selected = Number(draft);
    if (!Number.isInteger(selected) || selected < 0 || selected >= options.length) {
      setStatus("failed");
      return;
    }
    setChoice(selected);
    setStatus("pending");
    if (!navigator.onLine) return;
    busy.current = true;
    setSending(true);
    try {
      const data = new FormData();
      data.set("questionId", questionId);
      data.set("choice", draft);
      await saveAnswerAction(sessionId, attemptId, data);
      if (localStorage.getItem(key) === draft) {
        localStorage.removeItem(key);
        setStatus("saved");
        announce();
      }
    } catch {
      setStatus("failed");
    } finally {
      busy.current = false;
      setSending(false);
    }
  }, [key, options.length, questionId, sessionId, attemptId]);

  useEffect(() => {
    const resume = () => { if (document.visibilityState === "visible") void synchronize(); };
    const initialSync = window.setTimeout(() => { setReady(true); void synchronize(); }, 0);
    window.addEventListener("online", resume);
    document.addEventListener("visibilitychange", resume);
    return () => {
      window.clearTimeout(initialSync);
      window.removeEventListener("online", resume);
      document.removeEventListener("visibilitychange", resume);
    };
  }, [synchronize]);

  function select(index: number) {
    setChoice(index);
    try {
      localStorage.setItem(key, String(index));
      setStatus("pending");
      announce();
      void synchronize();
    } catch { setStatus("failed"); }
  }

  return <fieldset className="answer-options" disabled={!ready}>
    <legend>{prompt}</legend>
    {options.map((option, index) => <label key={index}>
      <input type="radio" name={questionId} value={index} checked={choice === index} disabled={sending} onChange={() => select(index)} />
      {option}
    </label>)}
    <div className="answer-status" aria-live="polite">
      {status === "idle" && "Choisissez une réponse"}
      {status === "saved" && "Enregistrée sur le serveur"}
      {status === "pending" && "En attente de synchronisation"}
      {status === "failed" && "Échec, à réessayer"}
      {(status === "pending" || status === "failed") &&
        <button type="button" className="btn" onClick={() => void synchronize()}>Synchroniser maintenant</button>}
    </div>
  </fieldset>;
}

export function SubmitEvaluation({ attemptId, action }: { attemptId: string; action: () => Promise<void> }) {
  const [pending, setPending] = useState(false);
  useEffect(() => {
    const refresh = () => {
      try {
        setPending(Array.from({ length: localStorage.length }, (_, i) => localStorage.key(i))
          .some(key => key?.startsWith(prefix(attemptId))));
      } catch { setPending(true); }
    };
    refresh();
    window.addEventListener("irgib-drafts-changed", refresh);
    window.addEventListener("storage", refresh);
    return () => {
      window.removeEventListener("irgib-drafts-changed", refresh);
      window.removeEventListener("storage", refresh);
    };
  }, [attemptId]);
  return <form action={action} onSubmit={event => { if (pending) event.preventDefault(); }} style={{ marginTop: 18 }}>
    {pending && <p role="status">Synchronisez les réponses en attente avant de soumettre.</p>}
    <button className="btn btn-primary" disabled={pending}>Soumettre définitivement</button>
  </form>;
}
