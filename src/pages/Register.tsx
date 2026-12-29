import { useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";
import { ArrowRight, CheckCircle2, FolderKanban, Loader2, ShieldCheck, Upload } from "lucide-react";
import { AuthIllustration } from "@/components/auth/AuthIllustration";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const HIGHLIGHTS = [
  { icon: FolderKanban, text: "Project rooms with clear membership" },
  { icon: Upload, text: "Every file fingerprinted with SHA-256" },
  { icon: ShieldCheck, text: "Private links that expire in a minute" },
];

type FieldErrors = { name?: string; email?: string; password?: string };

function validate(name: string, email: string, password: string): FieldErrors {
  const errors: FieldErrors = {};
  if (!name.trim()) errors.name = "Enter your name.";
  if (!EMAIL_PATTERN.test(email.trim())) errors.email = "Enter a valid email address.";
  if (password.length < 8) errors.password = "Password must be at least 8 characters.";
  return errors;
}

export default function Register() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    const errors = validate(name, email, password);
    setFieldErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ name: name.trim(), email: email.trim(), password }),
      });
      const body = (await res.json().catch(() => null)) as { message?: string; statusMessage?: string } | null;
      if (!res.ok) {
        setError(body?.message ?? body?.statusMessage ?? "Something went wrong. Please try again.");
        return;
      }
      setMessage(body?.message ?? "Your account is awaiting approval.");
    } catch {
      setError("Could not reach the server. Check your connection and try again.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid min-h-svh bg-background lg:grid-cols-[1.1fr_1fr]">
      <aside className="brand-panel relative hidden overflow-hidden text-primary-foreground lg:flex">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-24 -top-24 size-96 rounded-full bg-white/10 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-16 size-96 rounded-full bg-white/10 blur-3xl"
        />
        <motion.div
          className="relative flex flex-col justify-between gap-12 p-12"
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="flex items-center gap-3">
            <div className="flex size-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur">
              <ShieldCheck className="size-5" aria-hidden="true" />
            </div>
            <span className="text-lg font-semibold">Team File Drop</span>
          </div>
          <div className="space-y-6">
            <h2 className="text-4xl font-semibold leading-tight tracking-tight">
              Share project files with the people who need them.
            </h2>
            <AuthIllustration className="text-white" />
            <ul className="space-y-3">
              {HIGHLIGHTS.map((item, index) => (
                <motion.li
                  key={item.text}
                  className="flex items-center gap-3 text-sm text-primary-foreground/90"
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: 0.15 + index * 0.08, duration: 0.35 }}
                >
                  <span className="flex size-8 items-center justify-center rounded-lg bg-white/15">
                    <item.icon className="size-4" aria-hidden="true" />
                  </span>
                  {item.text}
                </motion.li>
              ))}
            </ul>
          </div>
          <p className="text-xs text-primary-foreground/70">Access is limited to approved members of each room.</p>
        </motion.div>
      </aside>

      <main className="flex items-center justify-center p-4 sm:p-8">
        <motion.div
          className="w-full max-w-sm space-y-6"
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
        >
          <div className="flex flex-col items-center gap-3 text-center lg:hidden">
            <div className="brand-edge flex size-12 items-center justify-center rounded-xl text-white shadow-sm">
              <ShieldCheck className="size-6" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-2xl font-semibold tracking-tight">Team File Drop</h1>
              <p className="text-sm text-muted-foreground">Request access to your project rooms</p>
            </div>
          </div>

          <Card className="relative overflow-hidden border-border/80 shadow-lg shadow-primary/5">
            <div className="brand-edge absolute inset-x-0 top-0 h-1" aria-hidden="true" />
            {message ? (
              <>
                <CardHeader className="space-y-1.5">
                  <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-primary">
                    <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <CardTitle className="text-2xl">Account awaiting approval</CardTitle>
                  <CardDescription role="status">{message}</CardDescription>
                </CardHeader>
                <CardContent>
                  <Button asChild variant="outline" size="lg" className="w-full">
                    <Link to="/sign-in">Back to sign in</Link>
                  </Button>
                </CardContent>
              </>
            ) : (
              <>
                <CardHeader className="space-y-1.5">
                  <CardTitle className="text-2xl">Create an account</CardTitle>
                  <CardDescription>A Super Admin will approve your account before you can sign in.</CardDescription>
                </CardHeader>
                <CardContent>
                  <form onSubmit={handleSubmit} className="space-y-5" noValidate>
                    <div className="space-y-2">
                      <Label htmlFor="name">Full name</Label>
                      <Input
                        id="name"
                        autoComplete="name"
                        placeholder="Alex Morgan"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="field-focus"
                        disabled={submitting}
                        aria-invalid={Boolean(fieldErrors.name)}
                        aria-describedby={fieldErrors.name ? "name-error" : undefined}
                      />
                      {fieldErrors.name && (
                        <p id="name-error" className="text-sm text-destructive">
                          {fieldErrors.name}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="email">Email</Label>
                      <Input
                        id="email"
                        type="email"
                        autoComplete="email"
                        placeholder="you@company.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="field-focus"
                        disabled={submitting}
                        aria-invalid={Boolean(fieldErrors.email)}
                        aria-describedby={fieldErrors.email ? "email-error" : undefined}
                      />
                      {fieldErrors.email && (
                        <p id="email-error" className="text-sm text-destructive">
                          {fieldErrors.email}
                        </p>
                      )}
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor="password">Password</Label>
                      <Input
                        id="password"
                        type="password"
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="field-focus"
                        disabled={submitting}
                        aria-invalid={Boolean(fieldErrors.password)}
                        aria-describedby={fieldErrors.password ? "password-error" : "password-hint"}
                      />
                      {fieldErrors.password ? (
                        <p id="password-error" className="text-sm text-destructive">
                          {fieldErrors.password}
                        </p>
                      ) : (
                        <p id="password-hint" className="text-xs text-muted-foreground">
                          At least 8 characters.
                        </p>
                      )}
                    </div>
                    {error ? (
                      <motion.p
                        role="alert"
                        className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                      >
                        {error}
                      </motion.p>
                    ) : null}
                    <Button type="submit" size="lg" className="btn-press w-full" disabled={submitting}>
                      {submitting ? (
                        <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                      ) : (
                        <ArrowRight className="size-4" aria-hidden="true" />
                      )}
                      {submitting ? "Creating account…" : "Create account"}
                    </Button>
                  </form>
                  <p className="mt-6 text-center text-sm text-muted-foreground">
                    Already have an account?{" "}
                    <Link to="/sign-in" className="font-medium text-primary underline-offset-4 hover:underline">
                      Sign in
                    </Link>
                  </p>
                </CardContent>
              </>
            )}
          </Card>
        </motion.div>
      </main>
    </div>
  );
}
