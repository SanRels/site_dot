import { databasePath } from "../data-path";
import { snapshotIfDue } from "./snapshots";

const state = globalThis as typeof globalThis & {
  devAcademySnapshotTimer?: NodeJS.Timeout;
};

export async function scheduleSnapshots() {
  if (state.devAcademySnapshotTimer) return;
  let busy = false;
  async function check() {
    if (busy) return;
    busy = true;
    try {
      await snapshotIfDue(databasePath());
    } catch {
      console.error(
        "Dev Academy: не удалось создать автокопию. Проверьте права и место на диске командой node scripts/data-backup.mjs.",
      );
    } finally {
      busy = false;
    }
  }
  // Also cover a fresh installation: the first API call creates its database lazily.
  state.devAcademySnapshotTimer = setInterval(check, 15 * 60 * 1000).unref();
  setTimeout(check, 60_000).unref();
  await check();
}
