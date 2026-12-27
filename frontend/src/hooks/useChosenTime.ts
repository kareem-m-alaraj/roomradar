import { useSearchParams } from "react-router";
import type { CampusTime } from "../campusTime";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function isRealDate(date: string): boolean {
  return DATE_PATTERN.test(date) && !Number.isNaN(Date.parse(date));
}

// The chosen time is kept in the address (?date=2026-12-28&time=11:00). That way it is still
// there on the next page, after a refresh and in a link you share. null means now.
export function useChosenTime() {
  const [searchParams, setSearchParams] = useSearchParams();
  const date = searchParams.get("date") ?? "";
  const time = searchParams.get("time") ?? "";
  const chosenTime: CampusTime | null =
    isRealDate(date) && TIME_PATTERN.test(time) ? { date, time } : null;

  // `replace` keeps the back button working: it leaves the page instead of undoing each choice
  function setChosenTime(value: CampusTime | null) {
    setSearchParams(value ?? {}, { replace: true });
  }

  // For links to other pages that should show the same time
  const search = chosenTime ? `?${new URLSearchParams(chosenTime)}` : "";

  return { chosenTime, setChosenTime, search };
}
