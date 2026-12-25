import type { Settings } from "../types";
import { db } from "./connection";

export async function getSettings(): Promise<Settings> {
  const settings = db
    .prepare<[], Settings>("SELECT current_period AS currentPeriod FROM settings WHERE id = 1")
    .get();
  if (!settings) throw new Error("The settings row is missing from the database.");
  return settings;
}

export async function updateSettings(changes: Partial<Settings>): Promise<Settings> {
  // COALESCE keeps the old value when this setting isn't part of the change
  db.prepare("UPDATE settings SET current_period = COALESCE(?, current_period) WHERE id = 1").run(
    changes.currentPeriod ?? null,
  );
  return getSettings();
}
