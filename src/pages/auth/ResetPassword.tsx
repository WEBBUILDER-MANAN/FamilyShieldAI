import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { Lock } from "lucide-react";
import { backend } from "../../services";
import { useAuth } from "../../hooks/useAuth";
import { useToast } from "../../hooks/useToast";
import { Button } from "../../components/ui/Button";
import { Input } from "../../components/ui/Field";
import { InlineNotice } from "../../components/ui/States";
import { AuthLayout, passwordProblem } from "./AuthLayout";

export default function ResetPassword() {
  const { user, clearRecovery } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const [pw, setPw] = useState("");
  const [pw2, setPw2] = useState("");
  const [busy, setBusy] = useState(false);
  const [touched, setTouched] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const p1 = passwordProblem(pw);
  const p2 = pw2 !== pw ? "Passwords don't match." : null;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setTouched(true);
    if (p1 || p2) return;
    setBusy(true);
    try {
      await backend.auth.updatePassword(pw);
      clearRecovery();
      toast("Password updated");
      navigate("/home", { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update password");
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthLayout title="Choose a new password" subtitle="Make it something only you know." back={user ? "/settings" : "/auth/login"}>
      {!user ? (
        <InlineNotice tone="warning">This reset link has expired or was opened on a different device. Please request a new one.</InlineNotice>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
          {error && <InlineNotice tone="error">{error}</InlineNotice>}
          <Input label="New password" type="password" autoComplete="new-password" value={pw} onChange={(e) => setPw(e.target.value)} icon={<Lock className="size-5" strokeWidth={1.75} />} error={touched ? p1 : null} hint="At least 8 characters with a letter and a number." />
          <Input label="Confirm password" type="password" autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} icon={<Lock className="size-5" strokeWidth={1.75} />} error={touched ? p2 : null} />
          <Button type="submit" size="lg" full loading={busy}>Update password</Button>
        </form>
      )}
    </AuthLayout>
  );
}
