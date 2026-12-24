export const supportPolicy = {
  accept: ".pdf,.png,.jpg,.jpeg,.mp4,.webm",
  types: ["application/pdf", "image/png", "image/jpeg", "video/mp4", "video/webm"],
  maxBytes: 20 * 1024 * 1024,
  label: "PDF, PNG, JPEG, vidéo MP4 ou WebM · 20 Mo maximum",
};
export const photoPolicy = {
  accept: ".png,.jpg,.jpeg",
  types: ["image/png", "image/jpeg"],
  maxBytes: 5 * 1024 * 1024,
  label: "PNG ou JPEG · 5 Mo maximum",
};
// Limites de démonstration à confirmer lors de l’intégration institutionnelle.
export const submissionPolicy = {
  accept: ".pdf,.png,.jpg,.jpeg,.doc,.docx,.ppt,.pptx",
  types: ["application/pdf", "image/png", "image/jpeg", "application/msword",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/vnd.ms-powerpoint", "application/vnd.openxmlformats-officedocument.presentationml.presentation"],
  maxBytes: 10 * 1024 * 1024,
  maxFiles: 5,
  label: "PDF, images, Word ou PowerPoint · 10 Mo par fichier · 5 fichiers maximum",
};
export function fileError(file: File, policy: { types: string[]; maxBytes: number }) {
  if (!policy.types.includes(file.type)) return file.name + " · Format de fichier non accepté.";
  if (!file.size) return file.name + " · Le fichier est vide.";
  if (file.size > policy.maxBytes) return file.name + " · Taille maximale de " + fileSize(policy.maxBytes) + " dépassée.";
  return "";
}
export const fileSize = (size: number) => size >= 1024 * 1024
  ? (size / (1024 * 1024)).toFixed(1) + " Mo" : Math.max(1, Math.ceil(size / 1024)) + " Ko";
