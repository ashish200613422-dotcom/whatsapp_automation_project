import { retryPendingNotificationEmails } from "../services/notifications.js";

let workerStarted = false;
let draining = false;

export const startNotificationWorker = () => {
  if (workerStarted) return;
  workerStarted = true;
  console.log("Notification email worker started");

  const drain = async () => {
    if (draining) return;
    draining = true;
    try { await retryPendingNotificationEmails(); }
    catch (error) { console.error(JSON.stringify({ level: "error", event: "notification_worker_failed", message: error.message })); }
    finally { draining = false; }
  };

  void drain();
  setInterval(() => void drain(), 30000);
};
