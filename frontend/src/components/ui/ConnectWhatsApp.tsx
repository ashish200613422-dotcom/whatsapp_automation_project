"use client";

import { useEffect, useRef, useState } from "react";
import { isMetaEmbeddedSignupOrigin } from "../../lib/metaMessageOrigin.mjs";
import { META_GRAPH_API_VERSION } from "../../lib/metaGraphApiVersion";
import { API_BASE_URL, apiFetch } from "../../lib/apiUrl";

const APP_ID = process.env.NEXT_PUBLIC_META_APP_ID!;

const CONFIG_ID = process.env.NEXT_PUBLIC_META_CONFIG_ID!;

const API_URL = API_BASE_URL;

interface SignupDetails {
  wabaId: string;
  phoneNumberId: string;
  businessId: string;
}

export function Setup() {

  const [loading, setLoading] = useState(false);

  const [connected, setConnected] = useState(false);

  const [message, setMessage] = useState("");

  const signupDetails = useRef<SignupDetails | null>(null);

  const authCode = useRef<string | null>(null);

  const submitting = useRef(false);

  // Load Facebook SDK

  useEffect(() => {

    if (!APP_ID || !CONFIG_ID || !API_URL) {
      setMessage("Meta or API environment variables are missing.");
      return;
    }

    if (document.getElementById("facebook-jssdk")) {
      return;
    }

    window.fbAsyncInit = function () {
      window.FB.init({
        appId: APP_ID,
        autoLogAppEvents: true,
        xfbml: false,
        version: META_GRAPH_API_VERSION,
      });
    };

    const script = document.createElement("script");

    script.id = "facebook-jssdk";

    script.src = "https://connect.facebook.net/en_US/sdk.js";

    script.async = true;

    script.defer = true;

    document.body.appendChild(script);

  }, []);

  // Send onboarding information to backend

  const sendToBackend = async () => {

    if (
      !authCode.current ||
      !signupDetails.current ||
      submitting.current
    ) {
      return;
    }

    submitting.current = true;

    setLoading(true);

    setMessage("Connecting your WhatsApp Business account...");

    try {

      const response = await apiFetch("/api/whatsapp/onboard", {
          method: "POST",


          headers: {
            "Content-Type": "application/json",
          },

          body: JSON.stringify({

            code: authCode.current,

            wabaId: signupDetails.current.wabaId,

            phoneNumberId:
              signupDetails.current.phoneNumberId,

            businessId:
              signupDetails.current.businessId,

          }),

      });

      const result = await response.json();

      if (!response.ok) {

        throw new Error(
          result.message || "WhatsApp onboarding failed."
        );

      }

      setConnected(true);

      setMessage(
        result.message || "WhatsApp connected successfully!"
      );

    } catch (error) {

      console.error("WhatsApp onboarding error:", error);

      setMessage(
        error instanceof Error
          ? error.message
          : "Something went wrong."
      );

    } finally {

      setLoading(false);

      submitting.current = false;

    }

  };

  // Listen for Embedded Signup events

  useEffect(() => {

    const handleMessage = (event: MessageEvent) => {

      if (!isMetaEmbeddedSignupOrigin(event.origin)) {
        return;
      }

      let data = event.data;

      if (typeof data === "string") {

        try {
          data = JSON.parse(data);
        } catch {
          return;
        }

      }

      if (data?.type !== "WA_EMBEDDED_SIGNUP") {
        return;
      }

      if (data.event === "FINISH") {

        const details = data.data || {};

        const wabaId =
          details.waba_id || details.wabaId;

        const phoneNumberId =
          details.phone_number_id || details.phoneNumberId;

        const businessId =
          details.business_id || details.businessId;

        if (!wabaId || !phoneNumberId || !businessId) {

          setMessage(
            "Meta did not return all required WhatsApp account details."
          );

          return;

        }

        signupDetails.current = {
          wabaId,
          phoneNumberId,
          businessId,
        };

        sendToBackend();

      }

      if (data.event === "CANCEL") {

        setLoading(false);

        setMessage("WhatsApp onboarding was cancelled.");

      }

      if (data.event === "ERROR") {

        setLoading(false);

        setMessage("Meta Embedded Signup encountered an error.");

      }

    };

    window.addEventListener("message", handleMessage);

    return () => {
      window.removeEventListener("message", handleMessage);
    };

  }, []);

  // Start WhatsApp onboarding

  const connectWhatsApp = () => {

    if (!window.FB) {

      setMessage("Facebook SDK is still loading. Please wait.");

      return;

    }

    signupDetails.current = null;

    authCode.current = null;

    submitting.current = false;

    setLoading(true);

    setMessage("Opening Meta WhatsApp onboarding...");

    window.FB.login(

      (response) => {

        const code = response.authResponse?.code;

        if (!code) {

          setLoading(false);

          setMessage(
            "Meta authorization failed. Please try again."
          );

          return;

        }

        authCode.current = code;

        // The FINISH event supplies the account details.
        // Wait until that event arrives before submitting.

        if (signupDetails.current) {
          sendToBackend();
        }

      },

      {
        config_id: CONFIG_ID,

        response_type: "code",

        override_default_response_type: true,

        extras: {},

      }

    );

  };

  return (

    <div className="rounded-xl border p-6 space-y-4">

      <h2 className="text-xl font-semibold">
        WhatsApp Business Integration
      </h2>

      <p className="text-gray-500">
        Connect your WhatsApp Business account to Loopline
        and start managing customer conversations.
      </p>

      <button

        onClick={connectWhatsApp}

        disabled={loading || connected}

        className="rounded-lg bg-green-600 px-5 py-3 text-white disabled:opacity-50"

      >

        {loading
          ? "Connecting..."
          : connected
          ? "WhatsApp Connected"
          : "Connect WhatsApp"}

      </button>

      {message && (

        <p className="text-sm">
          {message}
        </p>

      )}

    </div>

  );

}

export default Setup;
