import { useState, type FormEvent } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Lock, Mail } from "lucide-react";
import { backend } from "../../services";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Field";
import { InlineNotice } from "../../components/ui/States";
import { AuthLayout, EMAIL_RE, PasswordToggle } from "./AuthLayout";

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [touched, setTouched] = useState(false);
  const emailErr = touched && !EMAIL_RE.test(email.trim()) ? "Enter a valid email address." : null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (!EMAIL_RE.test(email.trim()) || !password) return;
    setBusy(true);
    setError(null);
    try {
      await backend.auth.signIn(email.trim(), password);
      navigate("/home", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Sign in failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Welcome back" subtitle="Sign in to keep your family protected."
      footer={<>New to FamilyShield? <Link to="/auth/signup" className="font-semibold text-primary">Create account</Link></>}>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
        {error && <InlineNotice tone="error">{error}</InlineNotice>}
        <Input label="Email" type="email" autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)}
          icon={<Mail className="size-5" strokeWidth={1.75} />} error={emailErr} placeholder="you@example.com" />
        <Input label="Password" type={show ? "text" : "password"} autoComplete="current-password" value={password}
          onChange={(e) => setPassword(e.target.value)} icon={<Lock className="size-5" strokeWidth={1.75} />}
          trailing={<PasswordToggle shown={show} onToggle={() => setShow(!show)} />}
          error={touched && !password ? "Enter your password." : null} />
        <Link to="/auth/forgot" className="self-end py-1 text-label-lg text-primary">Forgot password?</Link>
        <Button type="submit" size="lg" full loading={busy}>Sign in</Button>
      </form>
    </AuthLayout>
  );
}
