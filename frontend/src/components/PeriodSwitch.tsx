import { useState } from "react";
import { updateSettings } from "../api";
import { useToast } from "../hooks/useToast";
import { describeCancelled, PERIOD_LABELS, PERIODS } from "../scheduleForm";
import type { SchedulePeriod } from "../types";
import Button from "./Button";
import Card from "./Card";
import styles from "./PeriodSwitch.module.css";

type PeriodSwitchProps = {
  currentPeriod: SchedulePeriod;
  onSwitched: (period: SchedulePeriod) => void;
};

// BR-S05: chooses which timetable the whole app uses
export default function PeriodSwitch({ currentPeriod, onSwitched }: PeriodSwitchProps) {
  const { showToast } = useToast();
  const [savingPeriod, setSavingPeriod] = useState<SchedulePeriod | null>(null);

  async function handleSwitch(period: SchedulePeriod) {
    const warning = `Switch the whole app to the ${period} schedule? Bookings that clash with its classes or exams are cancelled, and switching back doesn't restore them.`;
    if (!confirm(warning)) return;
    setSavingPeriod(period);
    const result = await updateSettings({ currentPeriod: period });
    setSavingPeriod(null);
    if (result.status === "error") {
      showToast("error", result.message);
      return;
    }
    const cancelled = describeCancelled(result.data.cancelledBookings);
    showToast("success", `The app now uses the ${period} schedule. ${cancelled}`);
    onSwitched(period);
  }

  return (
    <Card className={styles.card}>
      <p>
        The app uses the <strong>{PERIOD_LABELS[currentPeriod].toLowerCase()}</strong> schedule.
      </p>
      <div className={styles.buttons}>
        {PERIODS.filter((period) => period !== currentPeriod).map((period) => (
          <Button
            key={period}
            variant="secondary"
            onClick={() => handleSwitch(period)}
            isLoading={savingPeriod === period}
            disabled={savingPeriod !== null}
          >
            Switch to {period}
          </Button>
        ))}
      </div>
    </Card>
  );
}
