import styles from "./GoogleAuthButton.module.css";
import { apiUrl } from "@/lib/apiUrl";

function GoogleLogo() {
  return (
    <svg
      aria-hidden="true"
      width="20"
      height="20"
      style={{
        display: "block",
        width: "20px",
        height: "20px",
        maxWidth: "20px",
        maxHeight: "20px",
        flex: "0 0 20px",
      }}
      viewBox="0 0 48 48"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path
        fill="#4285F4"
        d="M43.61 20.08H42V20H24v8h11.3a12 12 0 0 1-4.08 5.57l6.19 5.24C41 35.2 44 30.1 44 24c0-1.34-.14-2.65-.39-3.92Z"
      />
      <path
        fill="#34A853"
        d="M24 44c5.17 0 9.86-1.98 13.41-5.19l-6.19-5.24A11.93 11.93 0 0 1 24 36c-5.2 0-9.62-3.32-11.28-7.95L6.2 33.08C9.5 39.56 16.23 44 24 44Z"
      />
      <path
        fill="#FBBC05"
        d="M12.72 28.05A12.08 12.08 0 0 1 12 24c0-1.41.25-2.77.72-4.05L6.2 14.92A19.93 19.93 0 0 0 4 24c0 3.27.79 6.36 2.2 9.08l6.52-5.03Z"
      />
      <path
        fill="#EA4335"
        d="M24 12c3.06 0 5.84 1.15 7.96 3.04l5.66-5.66C34.05 6.05 29.27 4 24 4 16.23 4 9.5 8.44 6.2 14.92l6.52 5.03C14.38 15.32 18.8 12 24 12Z"
      />
    </svg>
  );
}

export function GoogleAuthButton({ onError }: { onError: (message: string) => void }) {
  return (
    <button
      className={styles.button}
      type="button"
      aria-label="Continue with Google"
      title="Continue with Google"
      style={{
        width: "44px",
        height: "44px",
        minWidth: "44px",
        flex: "0 0 44px",
      }}
      onClick={() => {
        try {
          window.location.assign(apiUrl("/api/auth/google"));
        } catch (error) {
          onError(error instanceof Error ? error.message : "Google sign-in is not configured.");
        }
      }}
    >
      <GoogleLogo />
    </button>
  );
}
