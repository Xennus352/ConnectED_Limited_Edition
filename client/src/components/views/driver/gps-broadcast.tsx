import React from "react";
import { useTranslation } from "react-i18next";
import { useDriverSettings } from "@/hooks/useDriverSettings";
import { useFleetService } from "@/services/fleet";
import { useDriverService } from "@/services/transport";
import { useToast } from "@/hooks/use-toast";
import { Button } from "@/components/ui/button";

/** Mounted once in the layout so navigating does not interrupt GPS sharing. */
export const DriverGpsBroadcast: React.FC = () => {
  const { settings, update } = useDriverSettings();
  const { sendLocation } = useFleetService();
  const { getMyBus } = useDriverService();
  const busId = getMyBus.data?.id as string | undefined;
  const { t } = useTranslation();
  const { toast } = useToast();
  const [state, setState] = React.useState<"waiting" | "live" | "error">("waiting");
  // Service callbacks may change on renders; they must not restart the watch.
  const callbacks = React.useRef({ sendLocation, update, toast, t });
  React.useEffect(() => {
    callbacks.current = { sendLocation, update, toast, t };
  });

  React.useEffect(() => {
    if (!settings.autoBroadcast || !busId) return;
    setState("waiting");
    const fail = (key: string) => {
      callbacks.current.toast({ variant: "destructive", title: callbacks.current.t(key) });
      callbacks.current.update({ autoBroadcast: false });
    };
    if (!window.isSecureContext) {
      fail("driver_location.https_required");
      return;
    }
    if (!navigator.geolocation) {
      fail("driver_location.gps_unavailable");
      return;
    }

    let disposed = false;
    let latest: GeolocationPosition | null = null;
    let sending = false;
    let lastAttempt = 0;
    let sentTimestamp = 0;
    let lastSuccess = 0;
    const flush = async () => {
      if (disposed || sending || !latest) return;
      const now = Date.now();
      if (now - latest.timestamp > 15000) {
        setState("waiting");
        return;
      }
      if (now - lastAttempt < 5000 || latest.timestamp <= sentTimestamp) return;
      const position = latest;
      sending = true;
      lastAttempt = now;
      try {
        await callbacks.current.sendLocation(busId, {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          // Browser speed is metres/second; the fleet API stores km/h.
          speed: position.coords.speed != null && Number.isFinite(position.coords.speed)
            ? Math.max(0, position.coords.speed * 3.6) : undefined,
          heading: position.coords.heading != null && Number.isFinite(position.coords.heading)
            ? position.coords.heading : undefined,
          accuracy: position.coords.accuracy,
          recordedAt: new Date(position.timestamp).toISOString(),
        });
        sentTimestamp = position.timestamp;
        lastSuccess = Date.now();
        if (!disposed) setState("live");
      } catch {
        // Keep the latest point and retry; do not queue old locations offline.
        if (!disposed) setState("error");
      } finally {
        sending = false;
      }
    };
    const watch = navigator.geolocation.watchPosition(
      (position) => {
        if (disposed) return;
        latest = position;
        void flush();
      },
      (error) => {
        if (disposed) return;
        latest = null;
        if (error.code === 1) fail("driver_location.permission_denied");
        else setState("waiting");
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
    );
    const timer = window.setInterval(() => {
      if (lastSuccess > 0 && Date.now() - lastSuccess > 15000) setState("waiting");
      void flush();
    }, 1000);
    return () => {
      disposed = true;
      navigator.geolocation.clearWatch(watch);
      window.clearInterval(timer);
    };
  }, [settings.autoBroadcast, busId]);

  if (!settings.autoBroadcast) return null;
  return (
    <div className='flex flex-wrap items-center justify-between gap-2 border-b bg-muted px-5 py-2 text-sm' role='status'>
      <div>
        <p className='font-medium'>
          {t(!busId ? "driver_location.no_bus" : `driver_location.sharing_${state}`)}
        </p>
        <p className='text-xs text-muted-foreground'>{t("driver_location.keep_open")}</p>
      </div>
      <Button size='sm' variant='outline' onClick={() => update({ autoBroadcast: false })}>
        {t("driver_location.stop_sharing")}
      </Button>
    </div>
  );
};
