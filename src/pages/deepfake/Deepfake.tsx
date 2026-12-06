import { Eye, Info, ScanFace } from "lucide-react";
import { Page, PageHeader } from "../../components/layout/PageHeader";
import { MediaAnalyzer } from "../../components/MediaAnalyzer";
import { Card } from "../../components/ui/Card";

const HINTS = [
  "Transcribing speech in the video…",
  "Comparing lip movement with the audio…",
  "Looking at face edges, lighting and blinking…",
  "Checking backdrops, uniforms and documents shown…",
];

export default function Deepfake() {
  return (
    <Page>
      <PageHeader title="Deepfake Detector" subtitle="Look for visible signs of manipulation in a video you received." back />
      <MediaAnalyzer kind="video" analysingHints={HINTS} intro={
        <Card className="flex flex-col gap-4">
          <div className="flex gap-3">
            <ScanFace className="mt-0.5 size-5 shrink-0 text-primary" strokeWidth={1.75} />
            <p className="text-body text-on-surface-variant"><strong className="text-on-surface">Video calls from “officers” in uniform are a hallmark of digital arrest scams.</strong> Screen-recorded clips and forwarded videos can be checked here.</p>
          </div>
          <div className="flex gap-3">
            <Eye className="mt-0.5 size-5 shrink-0 text-secondary" strokeWidth={1.75} />
            <p className="text-body text-on-surface-variant">We explain each observation — lip-sync drift, blending at face edges, odd lighting — so you can judge for yourself.</p>
          </div>
          <div className="flex gap-3">
            <Info className="mt-0.5 size-5 shrink-0 text-warning" strokeWidth={1.75} />
            <p className="text-body text-on-surface-variant">No tool can guarantee deepfake detection. When evidence is weak, we say “Uncertain” rather than guess.</p>
          </div>
        </Card>
      } />
    </Page>
  );
}
