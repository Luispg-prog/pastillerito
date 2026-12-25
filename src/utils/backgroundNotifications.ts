export interface SystemNotificationOptions {
  body: string;
  tag: string;
  requireInteraction?: boolean;
  data?: Record<string, unknown>;
}

const DEFAULT_VIBRATE_PATTERN = [300, 150, 300, 150, 400];

export function triggerAlarmVibration(): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(DEFAULT_VIBRATE_PATTERN);
    }
  } catch {
    // Ignore vibration errors on unsupported devices
  }
}

export async function showSystemNotification(
  title: string,
  options: SystemNotificationOptions
): Promise<boolean> {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
    return false;
  }

  triggerAlarmVibration();

  const swOptions: NotificationOptions & {
    vibrate?: number[];
    renotify?: boolean;
    silent?: boolean;
  } = {
    body: options.body,
    icon: '/pwa-192x192.png',
    badge: '/pwa-192x192.png',
    tag: options.tag,
    requireInteraction: options.requireInteraction ?? true,
    renotify: true,
    silent: false,
    vibrate: DEFAULT_VIBRATE_PATTERN,
    data: {
      url: '/',
      ...(options.data ?? {}),
    },
  };

  // Prefer Service Worker showNotification so background alerts work on Android/iOS PWAs
  if (typeof navigator !== 'undefined' && 'serviceWorker' in navigator) {
    try {
      const reg =
        (await navigator.serviceWorker.getRegistration()) ??
        (await navigator.serviceWorker.ready);
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, swOptions);
        return true;
      }
    } catch {
      // Fallback to direct Notification constructor below
    }
  }

  try {
    new Notification(title, {
      body: options.body,
      icon: '/pwa-192x192.png',
      tag: options.tag,
      requireInteraction: options.requireInteraction ?? true,
      silent: false,
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Runs a 1-second alarm tick inside a Web Worker so browsers throttle it far less
 * when the tab is hidden or in the background. Falls back to window.setInterval.
 */
export function startAlarmClockWorker(
  onTick: () => void,
  intervalMs = 1000
): () => void {
  if (typeof Worker !== 'undefined' && typeof Blob !== 'undefined') {
    try {
      const code = `
        const id = setInterval(() => postMessage('tick'), ${Math.max(500, intervalMs)});
        self.onmessage = (e) => {
          if (e.data === 'stop') {
            clearInterval(id);
            close();
          }
        };
      `;
      const blob = new Blob([code], {type: 'application/javascript'});
      const url = URL.createObjectURL(blob);
      const worker = new Worker(url);
      worker.onmessage = () => onTick();
      return () => {
        try {
          worker.postMessage('stop');
          worker.terminate();
        } catch {
          // Ignore worker cleanup errors
        }
        URL.revokeObjectURL(url);
      };
    } catch {
      // Fallback to setInterval below
    }
  }

  const intervalId = window.setInterval(onTick, Math.max(500, intervalMs));
  return () => window.clearInterval(intervalId);
}

/**
 * Checks whether a scheduled HH:MM time is due now or passed within the last
 * `catchupMinutes` minutes (handles brief mobile OS suspension at the exact minute).
 */
export function isScheduledTimeDueNow(
  scheduledHHMM: string,
  now: Date,
  catchupMinutes = 15
): boolean {
  const match = scheduledHHMM.match(/^(\d{2}):(\d{2})$/);
  if (!match) return false;
  const schedTotal = Number(match[1]) * 60 + Number(match[2]);
  const nowTotal = now.getHours() * 60 + now.getMinutes();
  const elapsed = nowTotal - schedTotal;
  return elapsed >= 0 && elapsed <= catchupMinutes;
}
