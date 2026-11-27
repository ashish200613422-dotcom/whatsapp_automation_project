"use client";

import { useCallback, useEffect, useState } from "react";
import { Setup } from "../../../features/whatsapp-setup/components/Setup";
import { apiRequest } from "../../../lib/api";

type WhatsAppStatus = "Not connected" | "Pending" | "Connected";

export default function WhatsAppSettings() {
  const [status, setStatus] = useState<WhatsAppStatus>("Pending");
  const [notice, setNotice] = useState("");

  const notify = useCallback((message: string) => setNotice(message), []);

  useEffect(() => {
    let active = true;
    apiRequest("/api/whatsapp/accounts")
      .then((result) => {
        if (active) setStatus(result.accounts?.length ? "Connected" : "Not connected");
      })
      .catch((error) => {
        if (!active) return;
        setStatus("Not connected");
        setNotice(error instanceof Error ? error.message : "Unable to load WhatsApp account status.");
      });
    return () => { active = false; };
  }, []);

  return (
    <div className="space-y-6 p-8">
      <div>
        <h1 className="text-2xl font-bold">WhatsApp Settings</h1>
        <p className="mt-2 text-sm text-gray-500">Connect and manage your workspace WhatsApp Business account.</p>
      </div>
      {notice && <p role="status" className="rounded-lg border p-3 text-sm">{notice}</p>}
      <Setup notify={notify} status={status} setStatus={setStatus} />
    </div>
  );
}
