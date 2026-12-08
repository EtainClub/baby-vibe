import "server-only";
import { AppError } from "@/lib/errors";
import { getAdminDb } from "@/lib/firebase/admin";
import type { RoomPick } from "@/types/app";

export async function getRoomPick(uid: string): Promise<RoomPick | null> {
  const db = getAdminDb();
  const pick = await db.collection("roomPicks").doc(uid).get();
  const appId = pick.get("appId");
  if (typeof appId !== "string") return null;
  const app = await db.collection("apps").doc(appId).get();
  if (!app.get("isPublished") || !app.get("ownerId")) return null;
  const owner = await db.collection("users").doc(app.get("ownerId")).get();
  if (!owner.get("username")) return null;
  return {
    appId,
    name: app.get("name"),
    username: owner.get("username"),
    displayName: owner.get("displayName"),
  };
}

export async function updateRoomPick(
  uid: string,
  appId: string,
  remove: boolean,
) {
  const db = getAdminDb();
  const ref = db.collection("roomPicks").doc(uid);
  await db.runTransaction(async (tx) => {
    if (remove) {
      const pick = await tx.get(ref);
      if (pick.get("appId") === appId) tx.delete(ref);
      return;
    }
    const [app, maker] = await tx.getAll(
      db.collection("apps").doc(appId),
      db.collection("users").doc(uid),
    );
    if (!maker.get("username"))
      throw new AppError("profile_required", "먼저 내 방을 열어주세요.", 403);
    if (!app.get("isPublished"))
      throw new AppError("not_found", "공개된 앱을 찾지 못했어요.", 404);
    if (app.get("ownerId") === uid)
      throw new AppError("own_app", "다른 이웃의 앱을 선택해 주세요.");
    tx.set(ref, { appId });
  });
}
