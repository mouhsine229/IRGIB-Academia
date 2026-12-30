"use client";

import { useEffect, useState } from "react";
import { Download } from "lucide-react";
import { usePathname } from "next/navigation";
import { Modal } from "./ui";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed"; platform: string }>;
};

export function PwaInstallButton() {
  const path = usePathname();
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(null);
  const [showHelp, setShowHelp] = useState(false);
  const [installed, setInstalled] = useState(false);
  const [platform, setPlatform] = useState<"ios" | "other">("other");

  useEffect(() => {
    const updateInstalledState = () => {
      const standalone = window.matchMedia("(display-mode: standalone)").matches ||
        (navigator as Navigator & { standalone?: boolean }).standalone === true;
      setInstalled(standalone);
      setPlatform(/iphone|ipad|ipod/i.test(navigator.userAgent) ||
        (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ? "ios" : "other");
    };
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as InstallPromptEvent);
    };
    const onInstalled = () => { setInstalled(true); setPromptEvent(null); };
    updateInstalledState();
    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  async function install() {
    if (!promptEvent) { setShowHelp(true); return; }
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice.outcome === "accepted") setInstalled(true);
    setPromptEvent(null);
  }

  const area = path.split("/").filter(Boolean)[0];
  const space = area === "admin" ? "administration" : area === "enseignant" ? "enseignant" : "étudiant";

  return <>
    {!installed && <button className="pwa-install-button" type="button" onClick={() => void install()} aria-label={`Installer l’espace ${space} sur cet appareil`}>
      <Download size={16} /> Installer l’espace
    </button>}
    {showHelp && <Modal title="Installer IRGIB Academia" onClose={() => setShowHelp(false)}>
      {platform === "ios" ? <p>Dans Safari, touchez <strong>Partager</strong>, puis <strong>Sur l’écran d’accueil</strong> et <strong>Ajouter</strong>.</p>
        : <p>Dans Chrome ou Edge, ouvrez le menu du navigateur puis choisissez <strong>Installer l’application</strong> ou <strong>Installer IRGIB Academia</strong>. Sur iPhone et iPad, utilisez Safari puis <strong>Partager → Sur l’écran d’accueil</strong>.</p>}
      <p className="pwa-help-note">L’icône installée ouvre directement cet espace. La connexion internet reste nécessaire pour consulter les données institutionnelles.</p>
      <div className="modal-actions"><button className="btn btn-primary" type="button" onClick={() => setShowHelp(false)}>Compris</button></div>
    </Modal>}
  </>;
}
