import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import { displayName } from "@/lib/user-name";
import { ensureProfile, levelProgress } from "@/lib/progression";

const asList = (value) => (Array.isArray(value) ? value : value?.items ?? []);
const now = () => new Date().toISOString();

/**
 * تعديل بيانات اللاعب نفسه فقط: الاسم الظاهر والصورة الشخصية.
 * لا يقبل معرّف مستخدم ولا دوراً من الطالب، ويحدّث مقاعد الانتظار
 * حتى يظهر الاسم والصورة الجديدة لبقية اللاعبين فوراً.
 */
export const updateMyProfile = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(
    z.object({
      displayName: z.string().trim().min(2).max(20).optional(),
      avatarUrl: z.string().max(600).optional(),
    }),
  )
  .handler(async ({ data, context }) => {
    const database = context.getBase44().asServiceRole;
    const patch = {};

    if (typeof data.displayName === "string") {
      const clean = data.displayName.replace(/\s+/g, " ").trim().slice(0, 20);
      if (clean.length < 2) return { ok: false, error: "الاسم يجب أن يكون حرفين على الأقل." };
      patch.display_name = clean;
    }
    if (typeof data.avatarUrl === "string") patch.avatar_url = data.avatarUrl.trim();
    if (!Object.keys(patch).length) return { ok: false, error: "لا يوجد تغيير لحفظه." };

    await database.entities.User.update(context.user.id, patch);

    const seats = asList(await database.entities.RoomPlayer.filter({ user_id: context.user.id }));
    const waiting = [];
    for (const seat of seats) {
      const room = await database.entities.Room.get(seat.room_id).catch(() => null);
      if (room?.status === "waiting") waiting.push(seat);
    }

    if (waiting.length) {
      await database.entities.RoomPlayer.bulkUpdate(
        waiting.map((seat) => ({
          id: seat.id,
          ...(patch.display_name ? { name: patch.display_name } : {}),
          ...(patch.avatar_url !== undefined ? { avatar_url: patch.avatar_url } : {}),
        })),
      );
      for (const seat of waiting) {
        const room = await database.entities.Room.get(seat.room_id).catch(() => null);
        if (!room) continue;
        await database.entities.Room.update(room.id, {
          sync_tick: Number(room.sync_tick || 0) + 1,
          last_activity: now(),
        });
      }
    }

    return { ok: true };
  });

/**
 * ملف اللاعب: المستوى والخبرة والإحصاءات وسجل آخر المباريات.
 * كل الأرقام مخزّنة في الخادم، ولا يستطيع اللاعب تعديلها بنفسه.
 */
export const getMyProfile = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const database = context.getBase44().asServiceRole;
    const user = context.user;
    const name = displayName(user);
    const avatar = user.avatar_url || "";

    let profile = await ensureProfile(database, user.id, name, avatar);

    const patch = {};
    if (name && profile.display_name !== name) patch.display_name = name;
    if (avatar !== (profile.avatar_url || "")) patch.avatar_url = avatar;
    if (Object.keys(patch).length) {
      const updated = await database.entities.PlayerProfile.update(profile.id, patch).catch(() => null);
      profile = updated || { ...profile, ...patch };
    }

    const history = asList(
      await database.entities.PlayerMatch.filter({ user_id: user.id }, { sort: "-played_at", limit: 8 }),
    );

    return {
      ok: true,
      profile: { ...profile, achievements: profile.achievements || [] },
      progress: levelProgress(profile.xp),
      history,
    };
  });