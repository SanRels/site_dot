import { setupHandlers } from "../../../../server/mentor-setup";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const { GET, POST } = setupHandlers();
