import { database } from "../../../server/db";
import { body, endpoint, InputError, json } from "../../../server/http";

const pageSize = 20;
export const GET = endpoint((request) => {
  const before = new URL(request.url).searchParams.get("before");
  if (
    before !== null &&
    (!/^[1-9]\d*$/.test(before) || !Number.isSafeInteger(Number(before)))
  ) {
    throw new InputError("Некорректная граница истории");
  }
  const rows = database()
    .prepare(
      "SELECT id,role,content,model,status,createdAt FROM mentor_messages WHERE id NOT IN (SELECT messageId FROM mentor_membership) AND id < ? ORDER BY id DESC LIMIT ?",
    )
    .all(
      before === null ? Number.MAX_SAFE_INTEGER : Number(before),
      pageSize + 1,
    );
  return json({
    messages: rows.slice(0, pageSize).reverse(),
    more: rows.length > pageSize,
  });
});

export const DELETE = endpoint(async (request) => {
  if ((await body(request, 1024)).confirm !== true)
    throw new InputError("Подтверди очистку истории");
  const result = database().prepare("DELETE FROM mentor_messages WHERE id NOT IN (SELECT messageId FROM mentor_membership)").run();
  return json({ deleted: result.changes });
});
