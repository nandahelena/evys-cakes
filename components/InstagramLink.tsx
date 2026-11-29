export const INSTAGRAM_HANDLE = 'evyscake.confeitariaart';
export const INSTAGRAM_URL = `https://www.instagram.com/${INSTAGRAM_HANDLE}/`;

/** Link para o Instagram da Evy, com ícone. A cor vem do texto em volta (currentColor). */
export function InstagramLink({ className = '' }: { className?: string }) {
  return (
    <a className={`ig-link ${className}`} href={INSTAGRAM_URL} target="_blank" rel="noopener noreferrer">
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
        <rect x="3" y="3" width="18" height="18" rx="5" />
        <circle cx="12" cy="12" r="4" />
        <circle cx="17.5" cy="6.5" r="1" className="dot" />
      </svg>
      @{INSTAGRAM_HANDLE}
      <span className="sr-only"> no Instagram (abre em nova aba)</span>
    </a>
  );
}
