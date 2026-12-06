import { useState, type FormEvent } from "react";
import { Mail, MailCheck } from "lucide-react";
import { backend } from "../../services";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Field";
import { InlineNotice } from "../../components/ui/States";
import { AuthLayout, EMAIL_RE } from "./AuthLayout";

export default function Forgot() {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!EMAIL_RE.test(email.trim())) return;
    setBusy(true);
    setError(null);
    try {
      await backend.auth.sendPasswordReset(email.trim());
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not send reset email");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout back="/auth/login" title={sent ? "Check your inbox" : "Reset your password"}
      subtitle={sent ? "If an account exists for that email, a reset link is on its way. Open it on this phone." : "Enter the email you signed up with and we'll send a secure reset link."}>
      {sent ? (
        <div className="flex justify-center"><span className="flex size-24 items-center justify-center rounded-full bg-secondary-soft text-secondary"><MailCheck className="size-12" strokeWidth={1.5} /></span></div>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          {error && <InlineNotice tone="error">{error}</InlineNotice>}
          <Input label="Email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)}
            icon={<Mail className="size-5" strokeWidth={1.75} />} error={touched && !EMAIL_RE.test(email.trim()) ? "Enter a valid email address." : null} />
          <Button type="submit" size="lg" full loading={busy}>Send reset link</Button>
        </form>
      )}
    </AuthLayout>
  );
}
