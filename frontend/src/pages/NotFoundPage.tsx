import ButtonLink from "../components/ButtonLink";
import EmptyState from "../components/EmptyState";

export default function NotFoundPage() {
  return (
    <EmptyState title="Page not found" message="This address doesn't exist. It may have been mistyped.">
      <ButtonLink to="/">Back to the rooms</ButtonLink>
    </EmptyState>
  );
}
