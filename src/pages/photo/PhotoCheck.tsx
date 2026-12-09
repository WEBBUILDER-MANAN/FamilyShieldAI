import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { BadgeIndianRupee, FileWarning, Info, ScanFace, ScrollText, UserRoundSearch } from "lucide-react";
import { Page, PageHeader } from "../../components/layout/PageHeader";
import { MediaAnalyzer } from "../../components/MediaAnalyzer";
import { Card } from "../../components/ui/Card";
import { Segmented } from "../../components/ui/Toggle";
import { t as tr } from "../../i18n";
import { takeSharedFile } from "../../lib/shareInbox";

type Mode = "photo" | "screenshot" | "document";
const MODES: Mode[] = ["photo", "screenshot", "document"];

const HINTS: Record<Mode, string[]> = {
  photo: [
    "Looking at faces, hands, hair and jewellery…",
    "Checking lighting, shadows and reflections…",
    "Looking for blending at face edges (face swap)…",
    "Reading any text, badges or logos in the picture…",
  ],
  screenshot: [
    "Reading the text in the screenshot…",
    "Checking fonts, amounts and alignment…",
    "Comparing with how real apps lay out payments…",
    "Looking for scam tactics in the conversation…",
  ],
  document: [
    "Reading the document…",
    "Checking names of agencies, emblems and seals…",
    "Looking for payment demands and threats…",
    "Checking contact details and case numbers…",
  ],
};

function Point({ icon, children }: { icon: React.ReactNode; children: React.ReactNode }) {
  return <div className="flex gap-3">{icon}<p className="text-body text-on-surface-variant">{children}</p></div>;
}

const INTRO: Record<Mode, React.ReactNode> = {
  photo: (
    <Card className="flex flex-col gap-4">
      <Point icon={<UserRoundSearch className="mt-0.5 size-5 shrink-0 text-primary" strokeWidth={1.75} />}>
        <strong className="text-on-surface">Check a profile photo, an “officer” in uniform, or a picture of a relative in trouble.</strong> We look for signs of AI generation, face swaps and editing.
      </Point>
      <Point icon={<ScanFace className="mt-0.5 size-5 shrink-0 text-secondary" strokeWidth={1.75} />}>
        Each sign is explained — warped backgrounds, odd hands, blending at face edges — so you can see it yourself.
      </Point>
      <Point icon={<Info className="mt-0.5 size-5 shrink-0 text-warning" strokeWidth={1.75} />}>
        The result is a likelihood, never proof. Filters and WhatsApp compression change genuine photos too. When signs are weak we say “Uncertain”.
      </Point>
    </Card>
  ),
  screenshot: (
    <Card className="flex flex-col gap-4">
      <Point icon={<BadgeIndianRupee className="mt-0.5 size-5 shrink-0 text-primary" strokeWidth={1.75} />}>
        <strong className="text-on-surface">Got a payment screenshot as “proof”?</strong> Edited payment screenshots are a common trick. A payment is only real when it shows in <em>your own</em> bank or UPI app.
      </Point>
      <Point icon={<ScrollText className="mt-0.5 size-5 shrink-0 text-secondary" strokeWidth={1.75} />}>
        Works for WhatsApp chats, SMS, job offers, ads and social media posts too. The text is read and checked for scam tactics.
      </Point>
    </Card>
  ),
  document: (
    <Card className="flex flex-col gap-4">
      <Point icon={<FileWarning className="mt-0.5 size-5 shrink-0 text-primary" strokeWidth={1.75} />}>
        <strong className="text-on-surface">Arrest warrants, police or CBI notices, court orders, job offer letters, loan or prize letters.</strong> Real agencies do not send warrants on WhatsApp or ask for money to close a case.
      </Point>
      <Point icon={<Info className="mt-0.5 size-5 shrink-0 text-warning" strokeWidth={1.75} />}>
        We can't confirm stamps, signatures or case numbers with any authority. Always confirm with the office using a number you find yourself.
      </Point>
    </Card>
  ),
};

export default function PhotoCheck() {
  const [params, setParams] = useSearchParams();
  const fromUrl = params.get("mode") as Mode | null;
  const [mode, setMode] = useState<Mode>(fromUrl && MODES.includes(fromUrl) ? fromUrl : "photo");
  const [shared] = useState(() => takeSharedFile());

  return (
    <Page>
      <PageHeader title={tr("photo.title")} subtitle={tr("photo.subtitle")} back />
      <div className="mb-4">
        <Segmented label="What are you checking?" value={mode} onChange={(m) => { setMode(m); setParams({ mode: m }, { replace: true }); }} options={[
          { value: "photo", label: tr("photo.photo") }, { value: "screenshot", label: tr("photo.screenshot") }, { value: "document", label: tr("photo.document") },
        ]} />
      </div>
      <MediaAnalyzer key={mode} kind={mode} analysingHints={HINTS[mode]} intro={INTRO[mode]} initialFile={mode === (fromUrl ?? "photo") ? shared : null} />
    </Page>
  );
}
