import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Lock, Mail, MailCheck, User } from "lucide-react";
import { backend } from "../../services";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Field";
import { InlineNotice } from "../../components/ui/States";
import { AuthLayout, EMAIL_RE, PasswordToggle, passwordProblem } from "./AuthLayout";

export default function Signup() {
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [agree, setAgree] = useState(false);
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const errs = {
    name: name.trim().length < 2 ? "Please enter your name." : null,
    email: !EMAIL_RE.test(email.trim()) ? "Enter a valid email address." : null,
    password: passwordProblem(password),
    agree: !agree ? "Please accept to continue." : null,
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (Object.values(errs).some(Boolean)) return;
    setBusy(true);
    setError(null);
    try {
      const { needsConfirmation } = await backend.auth.signUp(email.trim(), password, name.trim());
      if (needsConfirmation) setSentTo(email.trim());
      else navigate("/home", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign up failed");
    } finally {
      setBusy(false);
    }
  };

  if (sentTo) {
    return (
      <AuthLayout title="Check your email" subtitle={`We sent a confirmation link to ${sentTo}. Open it on this phone, then sign in.`}>
        <div className="flex flex-col items-center gap-6">
          <span className="flex size-24 items-center justify-center rounded-full bg-secondary-soft text-secondary"><MailCheck className="size-12" strokeWidth={1.5} /></span>
          <Button size="lg" full onClick={() => navigate("/auth/login", { replace: true })}>Go to sign in</Button>
        </div>
      </AuthLayout>
    );
  }

  const show_ = (k: keyof typeof errs) => (touched ? errs[k] : null);
  return (
    <AuthLayout title="Create your account" subtitle="Start protecting yourself and the people you love." back="/auth/login"
      footer={<>Already have an account? <Link to="/auth/login" className="font-semibold text-primary">Sign in</Link></>}>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        {error && <InlineNotice tone="error">{error}</InlineNotice>}
        <Input label="Full name" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} icon={<User className="size-5" strokeWidth={1.75} />} error={show_("name")} placeholder="e.g. Anita Sharma" />
        <Input label="Email" type="email" inputMode="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} icon={<Mail className="size-5" strokeWidth={1.75} />} error={show_("email")} placeholder="you@example.com" />
        <Input label="Password" type={show ? "text" : "password"} autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)}
          icon={<Lock className="size-5" strokeWidth={1.75} />} trailing={<PasswordToggle shown={show} onToggle={() => setShow(!show)} />}
          error={show_("password")} hint="At least 8 characters with a letter and a number." />
        <label className="flex items-start gap-3 py-1">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} className="mt-1 size-5 accent-[#1E40AF]" />
          <span className="text-body text-on-surface-variant">I understand FamilyShield gives AI-assisted guidance, not guarantees, and does not connect to my bank.</span>
        </label>
        {show_("agree") && <p className="-mt-2 text-body text-error">{errs.agree}</p>}
        <Button type="submit" size="lg" full loading={busy}>Create account</Button>
      </form>
    </AuthLayout>
  );
}
