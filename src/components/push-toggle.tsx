"use client";

import { BellRing } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui";
import { deletePushSubscriptionAction, savePushSubscriptionAction, sendTestPushAction } from "@/lib/actions/notifications";

type Status = "loading" | "unsupported" | "ios-needs-home-screen" | "blocked" | "off" | "on";

function base64UrlToBytes(base64Url: string): Uint8Array<ArrayBuffer> {
  const padded = (base64Url + "=".repeat((4 - (base64Url.length % 4)) % 4)).replace(/-/g, "+").replace(/_/g, "/");
  const raw = atob(padded);
  const out = new Uint8Array(new ArrayBuffer(raw.length));
  for (let i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
  return out;
}

async function detect(): Promise<{ status: Status; sub: PushSubscription | null }> {
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent);
  const standalone = window.matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
  if (!("serviceWorker" in navigator) || !("PushManager" in window) || !("Notification" in window)) {
    return { status: ios && !standalone ? "ios-needs-home-screen" : "unsupported", sub: null };
  }
  if (Notification.permission === "denied") return { status: "blocked", sub: null };
  const reg = await navigator.serviceWorker.getRegistration("/");
  const sub = reg ? await reg.pushManager.getSubscription() : null;
  return { status: sub ? "on" : "off", sub };
}

/** Lets a member turn phone/browser push notifications on or off for this device. */
export function PushToggle({ publicKey }: { publicKey: string | null }) {
  const [status, setStatus] = useState<Status>("loading");
  const [pending, start] = useTransition();

  useEffect(() => {
    if (!publicKey) return;
    let alive = true;
    detect()
      .then((r) => alive && setStatus(r.status))
      .catch(() => alive && setStatus("unsupported"));
    return () => {
      alive = false;
    };
  }, [publicKey]);

  if (!publicKey) {
    return <p className="text-sm text-muted">Phone notifications aren&apos;t set up on this site yet.</p>;
  }

  const enable = () =>
    start(async () => {
      try {
        const permission = await Notification.requestPermission();
        if (permission !== "granted") {
          setStatus(permission === "denied" ? "blocked" : "off");
          return;
        }
        const reg = await navigator.serviceWorker.register("/sw.js", { scope: "/" });
        await navigator.serviceWorker.ready;
        const sub =
          (await reg.pushManager.getSubscription()) ??
          (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: base64UrlToBytes(publicKey) }));
        const res = await savePushSubscriptionAction(sub.toJSON());
        if ("error" in res && res.error) throw new Error(res.error);
        setStatus("on");
        toast.success("Notifications are on for this device.");
      } catch (err) {
        console.error(err);
        toast.error("Couldn't turn on notifications on this device.");
      }
    });

  const disable = () =>
    start(async () => {
      try {
        const { sub } = await detect();
        if (sub) {
          await deletePushSubscriptionAction(sub.endpoint);
          await sub.unsubscribe();
        }
        setStatus("off");
        toast.success("Notifications are off for this device.");
      } catch {
        toast.error("Something went wrong. Please try again.");
      }
    });

  const test = () =>
    start(async () => {
      const res = await sendTestPushAction();
      if ("error" in res && res.error) toast.error(res.error);
      else toast.success("Test sent — it should pop up in a few seconds.");
    });

  return (
    <div className="flex flex-wrap items-center gap-3">
      <BellRing className="size-5 shrink-0 text-brand" aria-hidden />
      <div className="min-w-0 flex-1 text-sm">
        <div className="font-medium text-fg">Phone notifications</div>
        <div className="text-muted">
          {status === "loading" && "Checking this device…"}
          {status === "on" && "On for this device. You'll get a pop-up for new messages, replies and questions for you."}
          {status === "off" && "Get a pop-up on this device for new messages, replies and questions for you."}
          {status === "blocked" && "Notifications are blocked for this site. Allow them in your browser or phone settings, then come back."}
          {status === "ios-needs-home-screen" &&
            "On iPhone, add GradConnect to your Home Screen first (Share → Add to Home Screen), then open it from there and turn this on."}
          {status === "unsupported" && "This browser doesn't support notifications. Try Chrome, Edge, Firefox or Safari."}
        </div>
      </div>
      {status === "off" && (
        <Button size="sm" onClick={enable} disabled={pending}>
          Turn on
        </Button>
      )}
      {status === "on" && (
        <div className="flex gap-2">
          <Button size="sm" variant="secondary" onClick={test} disabled={pending}>
            Send test
          </Button>
          <Button size="sm" variant="ghost" onClick={disable} disabled={pending}>
            Turn off
          </Button>
        </div>
      )}
    </div>
  );
}
