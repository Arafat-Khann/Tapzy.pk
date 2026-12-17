"use client";

import { useEffect, useState } from "react";

export function CopyProductLink({ path }: { path: string }) {
  const [copied, setCopied] = useState(false);
  const [fallback, setFallback] = useState("");

  useEffect(() => {
    if (!copied) return;
    const timeout = setTimeout(() => setCopied(false), 2400);
    return () => clearTimeout(timeout);
  }, [copied]);

  async function copy() {
    // Share just this pack, without campaign parameters or a previous page fragment.
    const url = new URL(path, window.location.origin).href;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setFallback(url);
    }
  }

  return fallback ? (
    <input aria-label="Product link" readOnly value={fallback} ref={input => input?.select()}
      onFocus={event => event.target.select()} onBlur={() => setFallback("")} />
  ) : (
    <button type="button" onClick={copy} aria-live="polite">
      <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
        <path d="m10 13 4-4m-6 1-3 3a4.25 4.25 0 0 0 6 6l3-3m2-2 3-3a4.25 4.25 0 0 0-6-6l-3 3" />
      </svg>
      {copied ? "Copied" : "Copy link"}
    </button>
  );
}
