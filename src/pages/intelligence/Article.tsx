import { Link, useParams } from "react-router-dom";
import { BookX, Phone } from "lucide-react";
import { ARTICLES } from "../../content/safety";
import { Page, PageHeader } from "../../components/layout/PageHeader";
import { Button } from "../../components/ui/Button";
import { Card } from "../../components/ui/Card";
import { EmptyState } from "../../components/ui/States";
import { ARTICLE_ICON, CATEGORY_TONE } from "./icons";
import { cn } from "../../lib/cn";
import { RegionalTools } from "../../components/VoiceControls";
import type { ARTICLES as A } from "../../content/safety";

const plain = (a: (typeof A)[number]) =>
  [a.title, a.summary, ...a.sections.flatMap((s) => [s.heading, s.body ?? "", ...(s.bullets ?? []), ...(s.steps ?? [])])].filter(Boolean).join("\n");

export default function Article() {
  const { slug } = useParams();
  const a = ARTICLES.find((x) => x.slug === slug);
  if (!a) return <Page><PageHeader title="Guide" back="/learn" /><EmptyState icon={<BookX className="size-7" />} title="Guide not found" body="It may have moved." /></Page>;
  const I = ARTICLE_ICON[a.icon];
  const idx = ARTICLES.indexOf(a);
  const next = ARTICLES[(idx + 1) % ARTICLES.length];
  return (
    <Page>
      <PageHeader title={a.title} subtitle={a.summary} back="/learn"
        eyebrow={<span className={cn("inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-label", CATEGORY_TONE[a.category])}><I className="size-3.5" /> {a.category} · {a.minutes} min read</span>} />
      <RegionalTools text={plain(a)} className="mb-4" />
      <article className="flex flex-col gap-4">
        {a.sections.map((s) => (
          <Card key={s.heading}>
            <h2 className="text-title-lg">{s.heading}</h2>
            {s.body && <p className="mt-2 text-body-lg text-on-surface-variant">{s.body}</p>}
            {s.bullets && <ul className="mt-2 list-disc space-y-1.5 ps-5 text-body-lg text-on-surface-variant">{s.bullets.map((b) => <li key={b}>{b}</li>)}</ul>}
            {s.steps && (
              <ol className="mt-3 flex flex-col gap-3">
                {s.steps.map((b, i) => (
                  <li key={b} className="flex gap-3 text-body-lg text-on-surface-variant">
                    <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-primary-soft text-label-lg text-primary">{i + 1}</span>
                    <span className="pt-0.5">{b}</span>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        ))}
      </article>
      <a href="tel:1930" className="mt-5 block"><Button variant="danger" full size="lg" icon={<Phone className="size-5" />}>Lost money? Call 1930</Button></a>
      <Link to={`/learn/${next.slug}`} className="pressable mt-4 block rounded-lg bg-surface-bright p-4 shadow-card">
        <p className="text-label text-on-surface-variant">Next guide</p>
        <p className="text-title text-primary">{next.title} →</p>
      </Link>
    </Page>
  );
}
