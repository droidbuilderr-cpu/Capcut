"use client";

import { useState } from "react";

export function CopyButton({ value, label = "Copy" }: { value: string; label?: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(value);
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        } catch {
          // some browsers throw without HTTPS — fall back
          const ta = document.createElement("textarea");
          ta.value = value;
          document.body.appendChild(ta);
          ta.select();
          try {
            document.execCommand("copy");
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          } finally {
            document.body.removeChild(ta);
          }
        }
      }}
      className="rounded-md border border-ink-700 bg-ink-800/60 px-2.5 py-1 text-xs font-medium text-ink-100 hover:bg-ink-700/60 hover:text-white transition"
    >
      {copied ? "Copied" : label}
    </button>
  );
}
