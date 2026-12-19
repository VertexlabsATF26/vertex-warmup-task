"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { AlertCircle, CheckCircle2, CheckSquare, Loader2, Lock, Mail } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

type Mode = "login" | "signup" | "reset";
type Provider = "google" | "github";

// Only show social buttons for providers you enabled in Supabase (see README).
const providers = (process.env.NEXT_PUBLIC_OAUTH_PROVIDERS ?? "")
  .split(",")
  .map((p) => p.trim().toLowerCase())
  .filter((p): p is Provider => p === "google" || p === "github");

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white py-2.5 pl-9 pr-3 text-base text-slate-900 placeholder:text-slate-500 focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20 md:py-2 md:text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white dark:placeholder:text-slate-400";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AuthForm({ initialError }: { initialError?: string }) {
  const router = useRouter();
  const supabase = createClient();

  const [mode, setMode] = useState<Mode>("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);
  const [info, setInfo] = useState<string | null>(null);

  function switchMode(next: Mode) {
    setMode(next);
    setError(null);
    setInfo(null);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setInfo(null);

    const trimmedEmail = email.trim().toLowerCase();
    if (!trimmedEmail) {
      setError("Enter your email address.");
      return;
    }
    if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setError("That doesn't look like a valid email address.");
      return;
    }
    if (mode !== "reset") {
      if (!password) {
        setError("Enter your password.");
        return;
      }
      if (mode === "signup" && password.length < 6) {
        setError("Choose a password with at least 6 characters.");
        return;
      }
    }

    setLoading(true);
    try {
      if (mode === "login") {
        const { error: signInErr } = await supabase.auth.signInWithPassword({
          email: trimmedEmail,
          password,
        });
        if (signInErr) {
          setError(
            /invalid login/i.test(signInErr.message)
              ? "Incorrect email or password. Check them and try again."
              : /not confirmed/i.test(signInErr.message)
              ? "Confirm your email first. Open the link we sent you, then sign in."
              : signInErr.message
          );
          return;
        }
        router.push("/");
        router.refresh();
      } else if (mode === "signup") {
        const { data, error: signUpErr } = await supabase.auth.signUp({
          email: trimmedEmail,
          password,
          options: { emailRedirectTo: `${window.location.origin}/auth/callback` },
        });
        if (signUpErr) {
          setError(
            /already/i.test(signUpErr.message)
              ? "An account with this email already exists. Sign in instead."
              : signUpErr.message
          );
          return;
        }
        // Supabase returns an empty identities list when the email is already registered
        if (data.user && data.user.identities && data.user.identities.length === 0) {
          setError("An account with this email already exists. Sign in instead.");
          return;
        }
        if (data.session) {
          router.push("/");
          router.refresh();
        } else {
          setInfo("Account created. Open the confirmation link we emailed you, then sign in.");
          setMode("login");
        }
      } else {
        const { error: resetErr } = await supabase.auth.resetPasswordForEmail(trimmedEmail, {
          redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
        });
        if (resetErr) {
          setError(resetErr.message);
          return;
        }
        setInfo("If an account exists for that email, a reset link is on its way.");
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleOAuth(provider: Provider) {
    setError(null);
    setLoading(true);
    const { error: oauthErr } = await supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
    if (oauthErr) {
      setError(oauthErr.message);
      setLoading(false);
    }
  }

  const tabClass = (active: boolean) =>
    `rounded-md py-2 text-sm font-medium transition ${
      active
        ? "bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white"
        : "text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white"
    }`;

  return (
    <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-6 flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-teal-700 text-white">
          <CheckSquare className="h-5 w-5" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-xl font-bold">Vertex Tasks</h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Your lists, on every device you sign in from.
          </p>
        </div>
      </div>

      {mode !== "reset" ? (
        <div className="mb-6 grid grid-cols-2 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            aria-pressed={mode === "login"}
            onClick={() => switchMode("login")}
            className={tabClass(mode === "login")}
          >
            Sign in
          </button>
          <button
            type="button"
            aria-pressed={mode === "signup"}
            onClick={() => switchMode("signup")}
            className={tabClass(mode === "signup")}
          >
            Create account
          </button>
        </div>
      ) : (
        <p className="mb-6 text-sm text-slate-600 dark:text-slate-400">
          Enter your email and we&apos;ll send you a link to set a new password.
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="mb-4 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900/50 dark:bg-red-950/50 dark:text-red-300"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {info && (
        <div
          role="status"
          className="mb-4 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/50 dark:text-emerald-300"
        >
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{info}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <div>
          <label htmlFor="email" className="mb-1 block text-sm font-medium text-slate-700 dark:text-slate-300">
            Email address
          </label>
          <div className="relative">
            <Mail className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
            <input
              id="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
              className={inputClass}
            />
          </div>
        </div>

        {mode !== "reset" && (
          <div>
            <div className="mb-1 flex items-center justify-between">
              <label htmlFor="password" className="block text-sm font-medium text-slate-700 dark:text-slate-300">
                Password
              </label>
              {mode === "login" && (
                <button
                  type="button"
                  onClick={() => switchMode("reset")}
                  className="text-xs font-medium text-teal-700 hover:underline dark:text-teal-400"
                >
                  Forgot password?
                </button>
              )}
            </div>
            <div className="relative">
              <Lock className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-slate-400" aria-hidden="true" />
              <input
                id="password"
                type="password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={mode === "signup" ? "At least 6 characters" : "Your password"}
                className={inputClass}
              />
            </div>
          </div>
        )}

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-lg bg-teal-700 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-teal-800 disabled:opacity-60"
        >
          {loading && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {mode === "login" && "Sign in"}
          {mode === "signup" && "Create account"}
          {mode === "reset" && "Send reset link"}
        </button>

        {mode === "reset" && (
          <button
            type="button"
            onClick={() => switchMode("login")}
            className="w-full text-center text-xs text-slate-600 hover:underline dark:text-slate-400"
          >
            Back to sign in
          </button>
        )}
      </form>

      {providers.length > 0 && mode !== "reset" && (
        <>
          <div className="my-5 flex items-center gap-3">
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
            <span className="text-xs text-slate-500 dark:text-slate-400">or continue with</span>
            <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
          </div>
          <div className={`grid gap-3 ${providers.length > 1 ? "grid-cols-2" : "grid-cols-1"}`}>
            {providers.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => handleOAuth(p)}
                disabled={loading}
                className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium capitalize text-slate-700 hover:bg-slate-50 disabled:opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
              >
                {p}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
