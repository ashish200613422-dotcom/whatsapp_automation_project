"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { TemplateStudio } from "./TemplateStudio";

export function TemplateCreatePage() {
  const router = useRouter();
  const [remaining, setRemaining] = useState(3);
  const [toast, setToast] = useState("");

  function notify(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(""), 3600);
  }

  return <>
    {toast && <div className="toast" role="status">{toast}</div>}
    <TemplateStudio
      onBack={() => router.push("/templates")}
      onPlans={() => router.push("/pricing")}
      notify={notify}
      remaining={remaining}
      setRemaining={setRemaining}
    />
  </>;
}
