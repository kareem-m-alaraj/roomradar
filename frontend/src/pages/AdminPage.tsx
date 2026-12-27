import { useState } from "react";
import AdminRooms from "../components/AdminRooms";
import AdminSchedule from "../components/AdminSchedule";
import Button from "../components/Button";
import styles from "./AdminPage.module.css";

type Section = "rooms" | "schedule";

const SECTION_LABELS: Record<Section, string> = { rooms: "Rooms", schedule: "Schedule" };
const SECTIONS = Object.keys(SECTION_LABELS) as Section[];

// Only admins get here: main.tsx wraps the page in RequireAuth (BR-U03)
export default function AdminPage() {
  const [section, setSection] = useState<Section>("rooms");

  return (
    <div className={styles.page}>
      <h1>Admin</h1>
      <nav className={styles.sections} aria-label="Admin sections">
        {SECTIONS.map((name) => (
          <Button
            key={name}
            variant={name === section ? "primary" : "secondary"}
            aria-current={name === section}
            onClick={() => setSection(name)}
          >
            {SECTION_LABELS[name]}
          </Button>
        ))}
      </nav>
      {/* Only the open section exists, so it always starts with fresh data from the server */}
      {section === "rooms" && <AdminRooms />}
      {section === "schedule" && <AdminSchedule />}
    </div>
  );
}
