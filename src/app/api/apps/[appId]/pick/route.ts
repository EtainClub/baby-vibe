import { assertSameOrigin, jsonError } from "@/lib/api/response";
import { requireSessionUser } from "@/lib/auth/session";
import { updateRoomPick } from "@/lib/repositories/room-pick";
import { AppError } from "@/lib/errors";

async function changePick(
  request: Request,
  context: { params: Promise<{ appId: string }> },
) {
  try {
    assertSameOrigin(request);
    const user = await requireSessionUser();
    const { appId } = await context.params;
    if (!appId || appId.includes("/") || appId.length > 1500)
      throw new AppError("invalid_id", "잘못된 앱 주소예요.");
    await updateRoomPick(user.uid, appId, request.method === "DELETE");
    return Response.json({ ok: true });
  } catch (error) {
    return jsonError(error);
  }
}
export { changePick as PUT, changePick as DELETE };
