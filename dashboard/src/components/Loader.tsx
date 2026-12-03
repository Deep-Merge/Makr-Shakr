/** Centred brand loader. Keep the markup in step with #boot in index.html; styles are in loader.css. */
export function Loader() {
  return (
    <div className="ic-load-page" role="status" aria-label="Loading">
      <div className="ic-load">
        <div className="ic-load-orbit">
          <svg className="ic-load-coin" viewBox="69 38 24 24" aria-hidden>
            <circle cx="81" cy="50" r="12" fill="#ecd29a" />
            <circle cx="81" cy="50" r="8.8" fill="none" stroke="#0a0b0e" strokeWidth="1.3" />
            <path d="M81 45.2l1.45 2.95 3.25.47-2.35 2.3.55 3.24L81 52.63l-2.9 1.53.55-3.24-2.35-2.3 3.25-.47z" fill="#0a0b0e" />
          </svg>
        </div>
        <div className="ic-load-i" />
      </div>
    </div>
  );
}
