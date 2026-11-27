"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogIn, UserPlus } from "lucide-react";
import { apiRequest } from "@/lib/api";
import { apiUrl } from "@/lib/apiUrl";
import styles from "./AuthForm.module.css";
import { GoogleAuthButton } from "./GoogleAuthButton";

type AuthFormProps = {
  mode: "login" | "register";
};

export function AuthForm({ mode }: AuthFormProps) {
  const router = useRouter();
  const isRegister = mode === "register";

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [googleNotice, setGoogleNotice] = useState("");
  const [linkAfterLogin, setLinkAfterLogin] = useState(false);

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");
  const [loginEmail, setLoginEmail] = useState("");
  const [password, setPassword] = useState("");

  useEffect(() => {
    const query = new URLSearchParams(window.location.search);
    const conflict = query.get("googleConflict") === "1";
    setLinkAfterLogin(conflict && !isRegister);
    const status = query.get("googleError");
    if (conflict) {
      setGoogleNotice("A Loopline account already uses this email. Sign in with that account below; Google will then ask you to confirm the link.");
    } else if (status) {
      const messages: Record<string, string> = {
        unverified: "Google could not confirm this email address. Verify it with Google and try again.",
        invalid_state: "This Google sign-in attempt expired or was already used. Please try again.",
        already_linked: "This Google account is already linked to another Loopline account, or your account has a different Google account linked.",
        email_mismatch: "The verified Google email must match the email on your Loopline account.",
        sign_in_required: "Sign in to your active Loopline account before linking Google.",
        failed: "Google sign-in could not be completed. Please try again.",
      };
      setGoogleNotice(messages[status] || "Google sign-in could not be completed. Please try again.");
    }
    const linked = query.get("googleLinked") === "1";
    if (linked) setGoogleNotice("Google was linked to your Loopline account successfully.");
  }, [isRegister]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");

    // Validate email confirmation before starting submission.
    if (
      isRegister &&
      email.trim().toLowerCase() !==
        confirmEmail.trim().toLowerCase()
    ) {
      setError("Email addresses do not match.");
      return;
    }

    setSubmitting(true);

    try {
      const endpoint = isRegister
        ? "/api/auth/register"
        : "/api/auth/login";

      const body = isRegister
        ? {
            name: name.trim(),
            username: username.trim(),
            email: email.trim().toLowerCase(),
            password,
          }
        : {
            email: loginEmail.trim().toLowerCase(),
            password,
          };

      await apiRequest(endpoint, {
        method: "POST",
        body: JSON.stringify(body),
      });

      if (linkAfterLogin) {
        window.location.assign(apiUrl("/api/auth/google/link"));
        return;
      }

      // Redirect only after successful registration or login.
      router.push("/dashboard");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section className="auth-form-side">
      <span className="eyebrow">
        {isRegister ? "WELCOME ABOARD" : "WELCOME BACK"}
      </span>

      <h2>
        {isRegister
          ? "Create your account"
          : "Sign in to your workspace"}
      </h2>

      <p>
        {isRegister
          ? "Start with a free trial. No credit card needed."
          : "Enter your email and password to access your workspace."}
      </p>

      {googleNotice && (
        <p role="status" aria-live="polite" className={styles.googleNotice}>
          {googleNotice}
        </p>
      )}

      <form className="form" onSubmit={handleSubmit}>
        {isRegister && (
          <label>
            Your name
            <input
              required
              autoComplete="name"
              placeholder="Your full name"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
        )}

        {isRegister && (
          <label>
            Username
            <input
              required
              autoComplete="username"
              placeholder="yourusername"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          </label>
        )}

        <label>
          Email address
          <input
            required
            type="email"
            autoComplete="email"
            placeholder="you@company.com"
            value={isRegister ? email : loginEmail}
            onChange={(e) => {
              if (isRegister) {
                setEmail(e.target.value);
              } else {
                setLoginEmail(e.target.value);
              }
            }}
          />
        </label>

        {isRegister && (
          <label>
            Confirm email address
            <input
              required
              type="email"
              autoComplete="off"
              placeholder="Confirm your email"
              value={confirmEmail}
              onChange={(e) => setConfirmEmail(e.target.value)}
            />
          </label>
        )}

        <label>
          Password
          <input
            required
            minLength={8}
            autoComplete={
              isRegister ? "new-password" : "current-password"
            }
            type="password"
            placeholder="At least 8 characters"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
        </label>

        {error && (
          <p role="alert" aria-live="polite">
            {error}
          </p>
        )}

        <button
          className={styles.submitButton}
          type="submit"
          disabled={submitting}
          style={{
            display: "flex",
            width: "100%",
            minHeight: "46px",
            alignItems: "center",
            justifyContent: "center",
            gap: "9px",
            padding: "0 20px",
            color: "#fff",
            backgroundColor: "#2563eb",
            border: "1px solid #2563eb",
            borderRadius: "8px",
            boxShadow: "0 2px 5px rgb(37 99 235 / 25%)",
            cursor: submitting ? "wait" : "pointer",
            font: "inherit",
            fontSize: "14px",
            fontWeight: 600,
          }}
        >
          {isRegister ? (
            <UserPlus size={17} aria-hidden="true" />
          ) : (
            <LogIn size={17} aria-hidden="true" />
          )}
          <span>
            {submitting
              ? "Please wait..."
              : isRegister
                ? "Create account"
                : linkAfterLogin ? "Sign in and link Google" : "Sign in"}
          </span>
        </button>
      </form>

      {!isRegister && (
        <>
          <div className="or-line">
            <span />
            Continue with
            <span />
          </div>

          <GoogleAuthButton onError={setGoogleNotice} />
        </>
      )}

      <p className="auth-switch">
        {isRegister
          ? "Already have an account?"
          : "New to Loopline?"}{" "}
        <Link href={isRegister ? "/login" : "/register"}>
          {isRegister ? "Sign in" : "Create an account"}
        </Link>
      </p>

      <small className="auth-note">
        Secure authentication powered by your backend.
      </small>
    </section>
  );
}
