/// <reference lib="webworker" />
import { defaultCache } from "@serwist/next/worker";
import {
  CacheFirst,
  ExpirationPlugin,
  StaleWhileRevalidate,
  type PrecacheEntry,
  type RuntimeCaching,
  Serwist,
} from "serwist";

declare const self: ServiceWorkerGlobalScope & {
  __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
};

const splineRuntimeCaching: RuntimeCaching[] = [
  {
    matcher:
      /^https:\/\/cdn\.spline\.design\/.*\/build\/spline-viewer\.webgl\.js$/i,
    handler: new CacheFirst({
      cacheName: "spline-viewer-script",
      plugins: [
        new ExpirationPlugin({
          maxEntries: 4,
          maxAgeSeconds: 60 * 60 * 24 * 30,
          maxAgeFrom: "last-used",
        }),
      ],
    }),
  },
  {
    matcher: /^https:\/\/prod\.spline\.design\/.+\/scene\.splinecode$/i,
    handler: new StaleWhileRevalidate({
      cacheName: "spline-scenes",
      plugins: [
        new ExpirationPlugin({
          maxEntries: 8,
          maxAgeSeconds: 60 * 60 * 24 * 30,
          maxAgeFrom: "last-used",
        }),
      ],
    }),
  },
];

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: true,
  clientsClaim: true,
  navigationPreload: true,
  runtimeCaching: [...splineRuntimeCaching, ...defaultCache],
});

serwist.addEventListeners();

interface PushPayload {
  title?: string;
  body?: string;
  url?: string;
  tag?: string;
}

self.addEventListener("push", (event) => {
  const raw = event.data?.text();
  let data: PushPayload = { title: "IN NET Calendar Reminder", url: "/today" };
  if (raw) {
    try {
      data = { ...data, ...(JSON.parse(raw) as PushPayload) };
    } catch {
      data.body = raw;
    }
  }

  event.waitUntil(
    self.registration.showNotification(data.title ?? "IN NET Calendar Reminder", {
      body: data.body ?? "You have an upcoming item in your schedule.",
      icon: "/icon.svg",
      badge: "/icon.svg",
      tag: data.tag ?? "innet-reminder",
      data: { url: data.url ?? "/today" },
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification.data as { url?: string } | undefined)?.url ?? "/today";

  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((clients) => {
      for (const client of clients) {
        if ("focus" in client) {
          void client.focus();
          if ("navigate" in client) {
            return client.navigate(targetUrl);
          }
          return client;
        }
      }
      return self.clients.openWindow(targetUrl);
    })
  );
});
