import type { MediaKind } from "../services/backend";
import { useState } from "react";
import { Lock, Trash2, UserCheck } from "lucide-react";
import { Sheet } from "./ui/Sheet";
import { Button } from "./ui/Button";

export function ConsentSheet({ open, onClose, onAccept, kind }: { open: boolean; onClose: () => void; onAccept: () => Promise<void> | void; kind: MediaKind }) {
  const [busy, setBusy] = useState(false);
  const [checked, setChecked] = useState(false);
  const points = [
    { Icon: UserCheck, text: `Only ${kind === "audio" || kind === "video" ? `${kind} files` : `${kind}s`} you choose are analysed. FamilyShield never records calls or monitors other apps.` },
    { Icon: Lock, text: `Your file is uploaded to a private, encrypted folder only you can access, then sent to Google Gemini for analysis.` },
    { Icon: Trash2, text: "The file is deleted right after analysis (unless you turn on “Keep media” in Settings). You can delete results anytime." },
  ];
  return (
    <Sheet open={open} onClose={onClose} title="Before we analyse media"
      footer={
        <Button full size="lg" disabled={!checked} loading={busy} onClick={async () => {
          setBusy(true);
          try { await onAccept(); } finally { setBusy(false); }
        }}>I agree, continue</Button>
      }>
      <ul className="flex flex-col gap-4 py-2">
        {points.map(({ Icon, text }) => (
          <li key={text} className="flex gap-3">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-secondary-soft text-secondary"><Icon className="size-5" strokeWidth={1.75} /></span>
            <p className="text-body-lg text-on-surface-variant">{text}</p>
          </li>
        ))}
      </ul>
      <label className="mt-3 flex cursor-pointer items-start gap-3 rounded-md bg-surface-low p-4">
        <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} className="mt-1 size-5 accent-[#1E40AF]" />
        <span className="text-body-lg">I have the right to share this recording, and I consent to it being processed for scam analysis.</span>
      </label>
    </Sheet>
  );
}
