"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export function PauseToggle({ initialPaused }: { initialPaused: boolean }) {
  const router = useRouter();
  const [paused, setPaused] = useState(initialPaused);
  const [isSaving, setIsSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleToggle() {
    setIsSaving(true);
    setMessage(null);

    const response = await fetch("/api/founder-policy/pause", {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ paused: !paused }),
    });

    if (!response.ok) {
      setMessage("BigBoss could not update pause mode. Try again.");
      setIsSaving(false);
      return;
    }

    setPaused((current) => !current);
    setMessage(!paused ? "Pause mode is now active." : "Pause mode is now off.");
    setIsSaving(false);
    router.refresh();
  }

  return (
    <div className="bb-settings-stack">
      <div className="bb-settings-status" role="status">
        <span className="bb-micro-label">Current mode</span>
        <span className="bb-badge" data-tone={paused ? "warning" : "success"}>
          {paused ? "Paused" : "Live"}
        </span>
      </div>
      <p className="bb-copy">
        Pause mode persists after refresh and blocks future automated work until you resume.
      </p>
      <div className="bb-action-row">
        <button className="bb-button" disabled={isSaving} onClick={handleToggle} type="button">
          {isSaving ? "Saving…" : paused ? "Resume BigBoss" : "Pause BigBoss"}
        </button>
      </div>
      {message ? <div className="bb-success-banner">{message}</div> : null}
    </div>
  );
}
