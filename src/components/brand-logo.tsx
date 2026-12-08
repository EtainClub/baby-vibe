import Link from "next/link";

export function BrandMark({ small = false }: { small?: boolean }) {
  return (
    <svg
      className={small ? "house-mark small" : "house-mark"}
      width="34"
      height="38"
      viewBox="0 0 34 38"
      fill="none"
      aria-hidden="true"
    >
      <path d="M2 13 17 3l15 10v21H2z" fill="#244e3e" />
      <path d="M8 16h6v6H8zm12 0h6v6h-6z" fill="#f7edd4" />
      <path d="M14 34v-7a3 3 0 0 1 6 0v7" fill="#e9b36e" />
      <path d="M24 5v5" stroke="#244e3e" strokeWidth="4" />
    </svg>
  );
}

export function BrandLogo({ compact = false }: { compact?: boolean }) {
  return (
    <Link className="brand-logo" href="/" aria-label="Baby Vibe House">
      <BrandMark small={compact} />
      <span>
        Baby Vibe <em>House</em>
      </span>
    </Link>
  );
}
