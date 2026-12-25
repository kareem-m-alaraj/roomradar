import { useParams } from "react-router";
import EmptyState from "../components/EmptyState";

export default function BookingPage() {
  const { roomId } = useParams();
  return (
    <EmptyState icon="bookmark" title={`Book room ${roomId}`} message="The booking form will be here." />
  );
}
