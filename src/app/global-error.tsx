"use client";

export default function GlobalError({ reset }: { reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", padding: "15vh 8vw", color: "#2b0a14" }}>
        <title>Marl is unavailable</title>
        <h1>The store didn’t load</h1>
        <p>Something failed on our side. Try again in a minute.</p>
        <button type="button" onClick={reset} style={{ padding: "12px 24px", borderRadius: 99, border: 0, background: "#6b1228", color: "#fff", fontWeight: 600 }}>Try again</button>
      </body>
    </html>
  );
}
