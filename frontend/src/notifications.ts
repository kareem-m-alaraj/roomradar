// The browser's own notifications. They only work while the website is open in a tab.

export type NotificationState = NotificationPermission | "unsupported";

// Feature detection: some browsers, for example on iPhones, don't have notifications for websites
export function getNotificationState(): NotificationState {
  return "Notification" in window ? Notification.permission : "unsupported";
}

// Browsers only show their question after a click, so call this from a button
export async function askForNotifications(): Promise<NotificationState> {
  return "Notification" in window ? Notification.requestPermission() : "unsupported";
}

// Returns a function that removes the notification again
export function showNotification(title: string, body: string, tag: string): () => void {
  if (getNotificationState() !== "granted") return () => {};
  try {
    // Two tabs with the same tag show one notification instead of two
    const notification = new Notification(title, { body, tag, icon: "/logo-light.svg" });
    notification.onclick = () => {
      window.focus();
      notification.close();
    };
    return () => notification.close();
  } catch {
    return () => {}; // Chrome on Android has Notification, but refuses this way of using it
  }
}
