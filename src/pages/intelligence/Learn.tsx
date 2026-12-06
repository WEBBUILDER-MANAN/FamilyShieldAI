import { Link } from "react-router-dom";
import { ExternalLink, Phone, WifiOff } from "lucide-react";
import { ARTICLES, HELPLINES } from "../../content/safety";
import { Page, PageHeader } from "../../components/layout/PageHeader";
import { Card, SectionHeader } from "../../components/ui/Card";
import { ListGroup, ListRow } from "../../components/ui/ListRow";
import { ARTICLE_ICON, CATEGORY_TONE } from "./icons";
import { cn } from "../../lib/cn";

export default function Learn() {
  const [featured, ...rest] = ARTICLES;
  const FIcon = ARTICLE_ICON[featured.icon];
  return (
    <Page>
      <PageHeader title="Safety Intelligence" subtitle="Know the tricks. Protect your family." />
      <p className="-mt-1 mb-4 flex items-center gap-1.5 text-label text-secondary"><WifiOff className="size-3.5" /> All guides work without internet</p>

      <Link to={`/learn/${featured.slug}`} className="pressable block overflow-hidden rounded-xl bg-[linear-gradient(140deg,#1E40AF,#00288E)] p-6 text-white shadow-raised">
        <span className="flex size-12 items-center justify-center rounded-[16px] bg-white/15"><FIcon className="size-6" strokeWidth={1.6} /></span>
        <p className="mt-4 text-label uppercase tracking-wider text-white/70">Must read · {featured.minutes} min</p>
        <h2 className="mt-1 text-headline-md">{featured.title}</h2>
        <p className="mt-1.5 text-body text-white/80">{featured.summary}</p>
      </Link>

      <SectionHeader title="Guides" />
      <div className="flex flex-col gap-3">
        {rest.map((a) => {
          const I = ARTICLE_ICON[a.icon];
          return (
            <Link key={a.slug} to={`/learn/${a.slug}`} className="pressable flex gap-4 rounded-lg bg-surface-bright p-4 shadow-card">
              <span className={cn("flex size-12 shrink-0 items-center justify-center rounded-[16px]", CATEGORY_TONE[a.category])}><I className="size-6" strokeWidth={1.6} /></span>
              <div className="min-w-0">
                <p className="text-label text-on-surface-variant">{a.category} · {a.minutes} min</p>
                <p className="text-title">{a.title}</p>
                <p className="mt-0.5 line-clamp-2 text-body text-on-surface-variant">{a.summary}</p>
              </div>
            </Link>
          );
        })}
      </div>

      <SectionHeader title="Report cybercrime in India" />
      <ListGroup>
        {HELPLINES.map((h) => (
          <ListRow key={h.label} title={h.value} subtitle={h.label} chevron={false}
            leading={<span className="flex size-11 items-center justify-center rounded-[14px] bg-error-container text-error">{h.href.startsWith("tel") ? <Phone className="size-5" /> : <ExternalLink className="size-5" />}</span>}
            trailing={<a href={h.href} target={h.href.startsWith("http") ? "_blank" : undefined} rel="noreferrer" className="rounded-full bg-primary-soft px-4 py-2 text-label-lg text-primary">{h.href.startsWith("tel") ? "Call" : "Open"}</a>} />
        ))}
      </ListGroup>
      <Card className="mt-4 bg-surface-low shadow-none">
        <p className="text-body text-on-surface-variant">FamilyShield AI is an independent safety tool and is not affiliated with any government agency. Always use official numbers and websites.</p>
      </Card>
    </Page>
  );
}
