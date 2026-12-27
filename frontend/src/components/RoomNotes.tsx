import { getNotes } from "../api";
import { describeDate } from "../campusTime";
import { useFetch } from "../hooks/useFetch";
import ErrorMessage from "./ErrorMessage";
import styles from "./RoomNotes.module.css";
import Skeleton from "./Skeleton";

type RoomNotesProps = {
  roomId: number;
};

// BR-S04: messages about changed classes, newest first
export default function RoomNotes({ roomId }: RoomNotesProps) {
  const { data: notes, loading, error, reload } = useFetch(() => getNotes(roomId), [roomId]);

  if (error && !loading) return <ErrorMessage message={error} onRetry={reload} />;
  if (!notes) return <Skeleton width="70%" />;
  if (notes.length === 0) return <p className={styles.empty}>No notes for this room.</p>;
  return (
    <ul className={styles.notes}>
      {notes.map((note) => (
        <li key={note.id}>
          <p>{note.text}</p>
          <time className={styles.day} dateTime={note.createdAt}>
            {describeDate(note.createdAt)}
          </time>
        </li>
      ))}
    </ul>
  );
}
