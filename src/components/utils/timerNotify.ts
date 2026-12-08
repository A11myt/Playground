"use client";
import { notifySupport, type NotifySupport } from "@/lib/alarm";

/**
 * Browser notification for a Timer alarm while the tab is in the background.
 * Uses a tiny service worker (public/timer-sw.js) where possible, because
 * Android Chrome only shows notifications through one; desktop browsers
 * fall back to `new Notification`.
 */
const TAG = "playground-timer";
const WORKER = "/timer-sw.js";

let registration: Promise<ServiceWorkerRegistration | null> | null = null;
let pageNotification: Notification | null = null;

export function currentNotifySupport(): NotifySupport {
  const hasApi = typeof Notification !== "undefined";
  return notifySupport({
    secure: window.isSecureContext,
    hasApi,
    permission: hasApi ? Notification.permission : undefined,
  });
}

/** Asks for permission (needs a click) and prepares the service worker. */
export async function enableNotifications(): Promise<NotifySupport> {
  const support = currentNotifySupport();
  if (support === "default") {
    try {
      await Notification.requestPermission();
    } catch {
      // old Safari: callback form only; treat as not answered
    }
  }
  const after = currentNotifySupport();
  if (after === "ok") void notifyWorker();
  return after;
}

function notifyWorker(): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator)) return Promise.resolve(null);
  registration ??= navigator.serviceWorker
    .register(WORKER, { scope: "/" })
    .then(() => navigator.serviceWorker.ready)
    .catch(() => null);
  return registration;
}

export async function showAlarmNotification(text: string): Promise<void> {
  if (currentNotifySupport() !== "ok") return;
  const title = `⏰ ${text}`;
  const options: NotificationOptions & { renotify?: boolean } = {
    body: "Timer · Playground – antippen zum Öffnen",
    tag: TAG,
    renotify: true,
    requireInteraction: true,
    icon: "/icons/icon-192.png",
  };
  try {
    const reg = await notifyWorker();
    if (reg) {
      await reg.showNotification(title, options);
      return;
    }
  } catch {
    // fall back to the page notification below
  }
  try {
    const n = new Notification(title, options);
    pageNotification = n;
    n.onclick = () => {
      window.focus();
      n.close();
    };
  } catch {
    // not allowed from the page here (Android without service worker)
  }
}

/** Removes the notification once the alarm is switched off. */
export async function closeAlarmNotifications(): Promise<void> {
  pageNotification?.close();
  pageNotification = null;
  if (!registration) return;
  try {
    const reg = await registration;
    const open = (await reg?.getNotifications({ tag: TAG })) ?? [];
    open.forEach((n) => n.close());
  } catch {
    // nothing to close
  }
}

/** Screen Wake Lock (keeps the phone screen on); HTTPS/localhost only. */
export const canKeepAwake = () => window.isSecureContext && "wakeLock" in navigator;
