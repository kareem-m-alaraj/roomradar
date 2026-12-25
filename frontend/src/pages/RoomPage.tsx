import { useParams } from "react-router";
import ButtonLink from "../components/ButtonLink";
import EmptyState from "../components/EmptyState";

export default function RoomPage() {
  const { id } = useParams();
  return (
    <EmptyState title={`Room ${id}`} message="The room's details, schedule and reviews will be shown here.">
      <ButtonLink to={`/book/${id}`}>Book this room</ButtonLink>
    </EmptyState>
  );
}
