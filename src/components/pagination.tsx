import Link from "next/link";

export function pageNumber(value: string | undefined) {
  if (!value || !/^\d+$/.test(value)) return 1;
  return Math.max(1, Math.min(1_000_000, Number(value)));
}

export function Pagination({ page, total, size, path, query = {} }: {
  page: number; total: number; size: number; path: string; query?: Record<string, string>;
}) {
  const pages = Math.max(1, Math.ceil(total / size));
  const href = (number: number) => {
    const params = new URLSearchParams(query);
    params.set("page", String(number));
    return `${path}?${params}`;
  };
  return <nav className="pagination" aria-label="Pagination">
    <span className="muted">{total} résultat(s) · Page {page} sur {pages}</span>
    {page > 1 && <Link className="btn" href={href(page - 1)}>Précédente</Link>}
    {page < pages && <Link className="btn" href={href(page + 1)}>Suivante</Link>}
  </nav>;
}
