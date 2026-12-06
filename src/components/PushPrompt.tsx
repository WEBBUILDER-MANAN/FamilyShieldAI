import { useState } from "react";
import { BellRing, X } from "lucide-react";
import { enablePush, usePush } from "../lib/push";
import { Button } from "./ui/Button";

const DISMISS_KEY = "fs.push.prompt.dismissed";

/** One-time invitation on Home to turn on notifications. Android shows its own permission dialog after. */
export function PushPrompt() {
  const push = usePush();
  const [dismissed, setDismissed] = useState(() => localStorage.getItem(DISMISS_KEY) === "1");
  if (push.unavailable || push.enabled || push.permission !== "prompt" || dismissed) return null;
  const dismiss = () => { localStorage.setItem(DISMISS_KEY, "1"); setDismissed(true); };
  return (
    <div className="mt-4 flex gap-3 rounded-lg bg-primary-soft p-4 shadow-card">
      <span className="flex size-11 shrink-0 items-center justify-center rounded-[14px] bg-white/70 text-primary">
        <BellRing className="size-5" />
      </span>
      <div className="flex-1">
        <p className="text-title">Get alerts even when the app is closed</p>
        <p className="text-body text-on-surface-variant">Family emergencies and payment approvals reach you right away.</p>
        <div className="mt-3 flex gap-2">
          <Button size="sm" loading={push.busy} onClick={async () => { if (!(await enablePush())) dismiss(); }}>Turn on</Button>
          <Button size="sm" variant="ghost" onClick={dismiss}>Not now</Button>
        </div>
      </div>
      <button aria-label="Dismiss" onClick={dismiss} className="pressable -m-1 flex size-9 items-center justify-center rounded-full text-on-surface-variant">
        <X className="size-4" />
      </button>
    </div>
  );
}
