"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { LogIn, UserPlus } from "lucide-react";
import { apiRequest } from "@/lib/api";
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

  const [name, setName] = useState("");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [confirmEmail, setConfirmEmail] = useState("");
  const [loginEmail, setLoginEmail] = useState("");
  const [password, setPassword] = useState("");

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
            username: username.trim(),
            email: loginEmail.trim().toLowerCase(),
            password,
          };

      const data = await apiRequest(endpoint, {
        method: "POST",
        body: JSON.stringify(body),
      });

      console.log("Authentication successful:", data);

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
          : "Enter your credentials to access your workspace."}
      </p>

      <form className="form" onSubmit={handleSubmit}>
        {isRegister && (
          <label>
            Your name
            <input
              required
              autoComplete="name"
              placeholder="Aanya Kapoor"
              value={name}
              onChange={(e) => setName(e.target.value)}
            />
          </label>
        )}

        <label>
          Username
          <input
            required
            autoComplete="username"
            placeholder="aanya123"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
          />
        </label>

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
                : "Sign in"}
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

          <GoogleAuthButton />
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
