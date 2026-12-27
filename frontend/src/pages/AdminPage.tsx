import AdminRooms from "../components/AdminRooms";
import styles from "./AdminPage.module.css";

// Only admins get here: main.tsx wraps the page in RequireAuth (BR-U03)
export default function AdminPage() {
  return (
    <div className={styles.page}>
      <h1>Admin</h1>
      <AdminRooms />
    </div>
  );
}
