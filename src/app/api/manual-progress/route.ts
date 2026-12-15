import { database } from "../../../server/db";
import { endpoint, json } from "../../../server/http";
import { manualProgress } from "../../../server/manual-progress";
export const dynamic = "force-dynamic";
export const GET = endpoint(() => json(manualProgress(database())));
