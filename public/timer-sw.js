// Service worker only for Timer notifications: Android Chrome can't show a
// notification from the page itself (`new Notification` throws there).
// No fetch handler on purpose: nothing is cached, every request goes to the
// network as without a service worker (see src/app/manifest.ts).
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

// Tapping the notification brings the Playground to the front (the "Alarm
// aus" bar is shown on every tool), or opens it on the Timer.
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      const client = clients.find((c) => new URL(c.url).origin === self.location.origin);
      if (client) return client.focus();
      return self.clients.openWindow("/#timer");
    }),
  );
});
