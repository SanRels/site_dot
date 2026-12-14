import { database } from "./db";

export function mentorEnabled() {
  const override = process.env.ACADEMY_OLLAMA;
  if (override === "0") return false;
  const saved = database()
    .prepare("SELECT value FROM settings WHERE key='localMentorEnabled'")
    .get()?.value;
  return saved === "true" || (saved !== "false" && override === "1");
}
