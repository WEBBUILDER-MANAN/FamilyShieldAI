import { Info, MicOff, PhoneCall } from "lucide-react";
import { Page, PageHeader } from "../../components/layout/PageHeader";
import { MediaAnalyzer } from "../../components/MediaAnalyzer";
import { Card } from "../../components/ui/Card";

const HINTS = [
  "Transcribing what was said…",
  "Looking for impersonation of officials or relatives…",
  "Checking for pressure, secrecy and payment demands…",
  "Listening for observable audio artefacts…",
];

export default function VoiceShield() {
  return (
    <Page>
      <PageHeader title="VoiceShield" subtitle="Check a voice note or call recording you already have." back />
      <MediaAnalyzer kind="audio" analysingHints={HINTS} intro={
        <Card className="flex flex-col gap-4">
          <div className="flex gap-3">
            <PhoneCall className="mt-0.5 size-5 shrink-0 text-primary" strokeWidth={1.75} />
            <p className="text-body text-on-surface-variant"><strong className="text-on-surface">Got a voice note claiming to be family in trouble, or a “police officer”?</strong> Upload it and we'll transcribe it and point out scam tactics.</p>
          </div>
          <div className="flex gap-3">
            <Info className="mt-0.5 size-5 shrink-0 text-warning" strokeWidth={1.75} />
            <p className="text-body text-on-surface-variant">AI cannot prove a voice is cloned. We report what is <em>said</em> and any audible artefacts, with honest confidence levels. Stress in a voice is never treated as proof.</p>
          </div>
          <div className="flex gap-3">
            <MicOff className="mt-0.5 size-5 shrink-0 text-secondary" strokeWidth={1.75} />
            <p className="text-body text-on-surface-variant">FamilyShield never records your calls or uses the microphone.</p>
          </div>
        </Card>
      } />
    </Page>
  );
}
