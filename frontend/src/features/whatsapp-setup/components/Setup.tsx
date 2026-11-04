"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import type { Dispatch, SetStateAction } from "react";

type WhatsAppStatus = "Not connected" | "Pending" | "Connected";

interface SetupProps {
  notify: (message: string) => void;
  status: WhatsAppStatus;
  setStatus: Dispatch<SetStateAction<WhatsAppStatus>>;
}

interface SignupDetails {
  wabaId: string;
  phoneNumberId: string;
}

const API_URL = process.env.NEXT_PUBLIC_API_URL;

const APP_ID = process.env.NEXT_PUBLIC_META_APP_ID;
const CONFIG_ID = process.env.NEXT_PUBLIC_META_CONFIG_ID;
const GRAPH_VERSION = process.env.NEXT_PUBLIC_META_GRAPH_VERSION;

export function Setup({ notify, status, setStatus }: SetupProps) {
  const [loading, setLoading] = useState(false);
  const [sdkReady, setSdkReady] = useState(false);

  const authCodeRef = useRef<string | null>(null);
  const signupDetailsRef = useRef<SignupDetails | null>(null);
  const processingRef = useRef(false);

  // 1. Load and initialize Facebook SDK
  useEffect(() => {
    if (!APP_ID || !GRAPH_VERSION) {
      notify("Meta App ID or Graph API version is missing.");
      return;
    }

    const initializeFacebook = () => {
      if (!window.FB) return;

      window.FB.init({
        appId: APP_ID,
        autoLogAppEvents: true,
        xfbml: false,
        version: GRAPH_VERSION,
      });

      setSdkReady(true);
    };

    if (window.FB) {
      initializeFacebook();
      return;
    }

    const existingScript = document.getElementById(
      "facebook-jssdk"
    ) as HTMLScriptElement | null;

    if (existingScript) {
      existingScript.addEventListener("load", initializeFacebook);

      return () => {
        existingScript.removeEventListener(
          "load",
          initializeFacebook
        );
      };
    }

    const script = document.createElement("script");

    script.id = "facebook-jssdk";
    script.src = "https://connect.facebook.net/en_US/sdk.js";
    script.async = true;
    script.defer = true;

    script.onload = initializeFacebook;

    script.onerror = () => {
      notify("Failed to load Facebook SDK.");
    };

    document.body.appendChild(script);

    return () => {
      script.onload = null;
      script.onerror = null;
    };
  }, [notify]);

  // 2. Send signup data to backend
  const completeSignup = useCallback(async () => {
    if (
      processingRef.current ||
      !authCodeRef.current ||
      !signupDetailsRef.current
    ) {
      return;
    }

    if (!API_URL) {
      notify("NEXT_PUBLIC_API_URL is missing.");
      setLoading(false);
      return;
    }

    processingRef.current = true;
    setLoading(true);
    setStatus("Pending");

    try {
      const response = await fetch(
        `${API_URL.replace(/\/$/, "")}/api/whatsapp/onboard`,
        {
          method: "POST",
          credentials: "include",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            code: authCodeRef.current,
            wabaId: signupDetailsRef.current.wabaId,
            phoneNumberId: signupDetailsRef.current.phoneNumberId,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok || !data.success) {
        throw new Error(
          data.message || "WhatsApp connection failed."
        );
      }

      setStatus("Connected");
      notify("WhatsApp Business connected successfully.");

      authCodeRef.current = null;
      signupDetailsRef.current = null;
    } catch (error) {
      setStatus("Not connected");

      notify(
        error instanceof Error
          ? error.message
          : "Unable to connect WhatsApp."
      );

      authCodeRef.current = null;
      signupDetailsRef.current = null;
    } finally {
      processingRef.current = false;
      setLoading(false);
    }
  }, [notify, setStatus]);

  // 3. Listen for Meta Embedded Signup events
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const allowedOrigins = [
        "https://www.facebook.com",
        "https://web.facebook.com",
      ];

      if (!allowedOrigins.includes(event.origin)) {
        return;
      }

      if (typeof event.data !== "string") {
        return;
      }

      let message: {
        type?: string;
        event?: string;
        data?: {
          waba_id?: string;
          phone_number_id?: string;
        };
      };

      try {
        message = JSON.parse(event.data);
      } catch {
        return;
      }

      if (message.type !== "WA_EMBEDDED_SIGNUP") {
        return;
      }

      // Signup cancelled
      if (message.event === "CANCEL") {
        setLoading(false);
        setStatus("Not connected");
        notify("WhatsApp signup was cancelled.");
        return;
      }

      // Signup error
      if (message.event === "ERROR") {
        setLoading(false);
        setStatus("Not connected");
        notify("Meta reported an error during WhatsApp signup.");
        return;
      }

      // Signup completed
      if (message.event === "FINISH") {
        const wabaId = message.data?.waba_id;
        const phoneNumberId = message.data?.phone_number_id;

        if (!wabaId || !phoneNumberId) {
          setLoading(false);
          notify("WhatsApp account details were not received from Meta.");
          return;
        }

        signupDetailsRef.current = {
          wabaId,
          phoneNumberId,
        };

        void completeSignup();
      }
    };

    window.addEventListener("message", handleMessage);

    return () => {
      window.removeEventListener("message", handleMessage);
    };
  }, [completeSignup, notify, setStatus]);

  // 4. Start Meta Embedded Signup
  const connectWhatsApp = () => {
    if (!APP_ID || !CONFIG_ID || !GRAPH_VERSION) {
      notify("Please configure your Meta environment variables.");
      return;
    }

    if (!window.FB || !sdkReady) {
      notify("Facebook SDK is still loading. Please try again.");
      return;
    }

    authCodeRef.current = null;
    signupDetailsRef.current = null;
    processingRef.current = false;

    setLoading(true);

    window.FB.login(
      (response: {
        authResponse?: {
          code?: string;
        };
        status?: string;
      }) => {
        const code = response.authResponse?.code;

        if (!code) {
          setLoading(false);
          setStatus("Not connected");
          notify("Meta authorization was not completed.");
          return;
        }

        authCodeRef.current = code;

        void completeSignup();
      },
      {
        config_id: CONFIG_ID,
        response_type: "code",
        override_default_response_type: true,
        extras: {
          setup: {},
        },
      }
    );
  };

  // 5. UI
  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold">
          WhatsApp Business Setup
        </h2>

        <p className="mt-2 text-sm text-gray-500">
          Connect your WhatsApp Business account using Meta Embedded Signup.
        </p>
      </div>

      <div className="rounded-xl border p-5">
        <div className="flex items-center justify-between">
          <span className="font-medium">
            Connection status
          </span>

          <span
            className={`rounded-full px-3 py-1 text-sm ${
              status === "Connected"
                ? "bg-green-100 text-green-700"
                : status === "Pending"
                  ? "bg-yellow-100 text-yellow-700"
                  : "bg-gray-100 text-gray-600"
            }`}
          >
            {status}
          </span>
        </div>

        <p className="mt-3 text-sm text-gray-500">
          {status === "Connected"
            ? "Your WhatsApp Business account is connected."
            : status === "Pending"
              ? "Your WhatsApp connection is being processed."
              : "Connect your business WhatsApp account to get started."}
        </p>

        <button
          type="button"
          onClick={connectWhatsApp}
          disabled={
            !sdkReady ||
            loading ||
            status === "Connected"
          }
          className="mt-5 rounded-lg bg-green-600 px-5 py-3 text-white disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading
            ? "Connecting..."
            : status === "Connected"
              ? "WhatsApp Connected"
              : "Connect WhatsApp"}
        </button>
      </div>
    </div>
  );
}