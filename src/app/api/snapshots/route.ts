import { database, databasePath } from "../../../server/db";
import { createSnapshot } from "../../../server/durability/snapshots";
import { body, endpoint, InputError, json } from "../../../server/http";

export const runtime = "nodejs";
let inProgress = false;

export const POST = endpoint(async (request) => {
  if (Object.keys(await body(request, 32)).length)
    throw new InputError("Параметры снимка задаёт сервер.");
  if (inProgress) throw new InputError("Снимок уже создаётся.", 409);
  inProgress = true;
  try {
    database();
    const { name, createdAt, schemaVersion, bytes } =
      await createSnapshot(databasePath());
    return json({ name, createdAt, schemaVersion, bytes }, 201);
  } finally {
    inProgress = false;
  }
});
