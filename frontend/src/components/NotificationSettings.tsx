import { useState } from "react";
import { askForNotifications, getNotificationState } from "../notifications";
import Button from "./Button";
import styles from "./NotificationSettings.module.css";

// Asks for permission only after a click, and explains first what the notifications are for
export default function NotificationSettings() {
  const [state, setState] = useState(getNotificationState);

  if (state === "unsupported") {
    return (
      <p className={styles.text}>
        This browser can't show notifications. Keep the website open to see when to check in.
      </p>
    );
  }
  if (state === "denied") {
    return (
      <p className={styles.text}>
        Notifications are blocked. You can allow them for this website in your browser's settings.
      </p>
    );
  }
  if (state === "granted") {
    return (
      <p className={styles.text}>
        Notifications are on. Keep the website open in a tab to get them.
      </p>
    );
  }
  return (
    <div className={styles.ask}>
      <p className={styles.text}>Get a notification when it's time to check in.</p>
      <Button variant="secondary" onClick={async () => setState(await askForNotifications())}>
        Turn on notifications
      </Button>
    </div>
  );
}
