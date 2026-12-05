import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireUser } from "@/lib/auth-middleware";
import {
  inviteStatus,
  markPresence as touchPresence,
  presenceMap,
  profileOf,
} from "@/lib/squad-presence.server";

const db = (context) => context.getBase44().asServiceRole;
const asList = (value) => (Array.isArray(value) ? value : value?.items ?? []);
// ٩ زمايل + القائد = ١٠ أفراد في التيم.
export const SQUAD_MAX = 10;

const cleanName = (value) =>
  String(value ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 20);

async function present(database, squad) {
  if (!squad) return null;
  const ids = Array.isArray(squad.member_ids) ? squad.member_ids : [];
  // حساب محذوف أو معرّف غير صالح في عضو قديم لا يُسقط صفحة التيم.
  const users = ids.length
    ? asList(await database.entities.User.filter({ id: { $in: ids } }).catch(() => []))
    : [];
  return {
    id: squad.id,
    name: squad.name || "",
    code: squad.code || "",
    ownerUserId: squad.owner_user_id || "",
    max: SQUAD_MAX,
    members: ids.map((id) => {
      const user = users.find((row) => row.id === id);
      return {
        userId: id,
        name: user?.full_name || (user?.email ? String(user.email).split("@")[0] : "لاعب"),
        avatarUrl: user?.avatar_url || "",
        isOwner: id === squad.owner_user_id,
      };
    }),
  };
}

/** التيم الذي ينتمي إليه اللاعب، أو null إن لم يكن في تيم. */
export async function findSquadOf(database, userId) {
  if (!userId) return null;
  const rows = asList(await database.entities.Squad.list("-created_date", 100));
  return rows.find((squad) => (squad.member_ids || []).includes(userId)) || null;
}

async function freeCode(database) {
  for (let attempt = 0; attempt < 12; attempt += 1) {
    const candidate = String(Math.floor(100000 + Math.random() * 900000));
    const taken = asList(await database.entities.Squad.filter({ code: candidate }));
    if (!taken.length) return candidate;
  }
  return "";
}

export const getMySquad = createServerFn({ method: "GET" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const database = db(context);
    const squad = await findSquadOf(database, context.user.id);
    return { ok: true, squad: await present(database, squad), me: context.user.id };
  });

export const createSquad = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ name: z.string().trim().min(2).max(20) }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const user = context.user;
    if (await findSquadOf(database, user.id)) {
      return { ok: false, error: "أنت في تيم بالفعل. غادره أولاً لإنشاء تيم جديد." };
    }
    const code = await freeCode(database);
    if (!code) return { ok: false, error: "تعذّر تجهيز كود للتيم الآن. حاول مرة أخرى." };
    const squad = await database.entities.Squad.create({
      name: cleanName(data.name),
      code,
      owner_user_id: user.id,
      member_ids: [user.id],
    });
    return { ok: true, squad: await present(database, squad) };
  });

export const joinSquad = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ code: z.string().trim().min(1).max(12) }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const user = context.user;
    const code = String(data.code || "")
      .replace(/[٠-٩]/g, (digit) => String("٠١٢٣٤٥٦٧٨٩".indexOf(digit)))
      .replace(/[^0-9]/g, "");
    if (code.length !== 6) return { ok: false, error: "كود التيم يتكوّن من ٦ أرقام." };

    const found = asList(await database.entities.Squad.filter({ code }));
    const squad = found[0];
    if (!squad) return { ok: false, error: "لا يوجد تيم بهذا الكود." };
    if ((squad.member_ids || []).includes(user.id)) return { ok: true, squad: await present(database, squad) };

    const current = await findSquadOf(database, user.id);
    if (current) return { ok: false, error: "أنت في تيم آخر بالفعل. غادره أولاً." };
    if ((squad.member_ids || []).length >= SQUAD_MAX) {
      return { ok: false, error: `هذا التيم مكتمل (${SQUAD_MAX} لاعبين).` };
    }

    const updated = await database.entities.Squad.update(squad.id, {
      member_ids: [...(squad.member_ids || []), user.id],
    });
    return { ok: true, squad: await present(database, updated) };
  });

export const renameSquad = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ name: z.string().trim().min(2).max(20) }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const squad = await findSquadOf(database, context.user.id);
    if (!squad) return { ok: false, error: "أنت لست في تيم." };
    if (squad.owner_user_id !== context.user.id) return { ok: false, error: "قائد التيم فقط يغيّر اسمه." };
    const updated = await database.entities.Squad.update(squad.id, { name: cleanName(data.name) });
    return { ok: true, squad: await present(database, updated) };
  });

import { INVITE_COOLDOWN_MS, sendInviteEmail } from "@/lib/squad-invite.server";

/** دعوة زميل في التيم للعب: تصل رسالة على بريده المسجّل في التطبيق. */
export const inviteSquadmate = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ memberId: z.string().min(1).max(64) }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const user = context.user;
    const squad = await findSquadOf(database, user.id);
    if (!squad) return { ok: false, error: "أنت لست في تيم." };
    if (!(squad.member_ids || []).includes(data.memberId)) {
      return { ok: false, error: "هذا اللاعب ليس في تيمك." };
    }
    if (data.memberId === user.id) return { ok: false, error: "لا يمكنك دعوة نفسك." };

    const target = asList(await database.entities.User.filter({ id: data.memberId }))[0];
    if (!target?.email) return { ok: false, error: "لا يوجد بريد مسجّل لهذا اللاعب." };

    const senderName = user.full_name || String(user.email || "").split("@")[0] || "صاحبك";
    const targetName = target.full_name || String(target.email).split("@")[0];

    // المدعو نفسه يقفل استقبال الدعوات أو يفتحها من صفحة تيمه.
    const targetProfile = await profileOf(database, data.memberId);
    if (targetProfile?.invites_enabled === false) {
      return { ok: false, error: `${targetName} قافل استقبال دعوات اللعب حالياً.` };
    }

    // دعوة واحدة فقط لنفس الزميل كل ربع ساعة، فمحدش يزعّجه برسائل متكررة.
    const previous = asList(
      await database.entities.SquadInvite.filter({ from_user_id: user.id, to_user_id: data.memberId }),
    ).sort((a, b) => new Date(b.last_sent_at || 0).getTime() - new Date(a.last_sent_at || 0).getTime())[0];
    const lastSent = previous?.last_sent_at ? new Date(previous.last_sent_at).getTime() : 0;
    if (lastSent) {
      const remaining = INVITE_COOLDOWN_MS - (Date.now() - lastSent);
      if (remaining > 0) {
        const minutes = Math.max(1, Math.ceil(remaining / 60000));
        return { ok: false, error: `دعوته من شوية — تقدر تدعوه تاني بعد ${minutes} دقيقة.` };
      }
    }

    const now = new Date();
    const invite = {
      squad_id: squad.id,
      squad_name: squad.name || "",
      from_user_id: user.id,
      from_name: senderName,
      to_user_id: data.memberId,
      to_email: target.email,
      to_name: targetName,
      active: true,
      last_sent_at: now.toISOString(),
      seen_at: "",
      accepted_at: "",
      declined_at: "",
    };

    try {
      await sendInviteEmail(database, invite);
    } catch {
      return { ok: false, error: "تعذّر إرسال الدعوة الآن. حاول بعد قليل." };
    }

    // الدعوة تُحفظ ليعيد الـ workflow إرسالها كل ربع ساعة لمدة ساعتين.
    const existing = asList(
      await database.entities.SquadInvite.filter({
        from_user_id: user.id,
        to_user_id: data.memberId,
        active: true,
      }),
    )[0];
    if (existing) await database.entities.SquadInvite.update(existing.id, invite);
    else await database.entities.SquadInvite.create(invite);

    return { ok: true, name: targetName };
  });

/** نبضة الحضور: تحدّث آخر ظهور لي وتعلّم دعوات زملائي بأنني دخلت الموقع. */
export const markPresence = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => touchPresence(db(context), context.user.id));

/**
 * حالة التيم كما يراها اللاعب: من متصل الآن، حالة كل دعوة أرسلها،
 * والدعوات الواردة إليه، وهل يستقبل دعوات من عدمها.
 */
export const getTeamStatus = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const database = db(context);
    const me = context.user.id;
    await touchPresence(database, me);

    const squad = await findSquadOf(database, me);
    const memberIds = squad ? squad.member_ids || [] : [me];
    const presence = await presenceMap(database, memberIds);

    // آخر دعوة أرسلتها لكل زميل هي التي تُعرض حالته عليها.
    const sent = asList(await database.entities.SquadInvite.filter({ from_user_id: me })).sort(
      (a, b) => new Date(b.created_date || 0).getTime() - new Date(a.created_date || 0).getTime(),
    );
    const outgoing = {};
    for (const invite of sent) {
      if (outgoing[invite.to_user_id]) continue;
      outgoing[invite.to_user_id] = {
        id: invite.id,
        toUserId: invite.to_user_id,
        toName: invite.to_name || "",
        status: inviteStatus(invite),
        lastSentAt: invite.last_sent_at || "",
      };
    }

    const received = asList(
      await database.entities.SquadInvite.filter({ to_user_id: me, active: true }),
    ).sort((a, b) => new Date(b.last_sent_at || 0).getTime() - new Date(a.last_sent_at || 0).getTime());

    return {
      ok: true,
      invitesEnabled: presence[me]?.invitesEnabled !== false,
      members: memberIds.map((id) => ({ userId: id, ...presence[id] })),
      outgoing,
      incoming: received.map((invite) => ({
        id: invite.id,
        fromUserId: invite.from_user_id,
        fromName: invite.from_name || "زميلك",
        squadName: invite.squad_name || "",
      })),
    };
  });

/** رد المدعو على الدعوة: قبول أو رفض، وكلاهما يوقف تكرار رسائل الدعوة. */
export const respondToInvite = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ inviteId: z.string().min(1).max(64), accept: z.boolean() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const invite = await database.entities.SquadInvite.get(data.inviteId).catch(() => null);
    if (!invite || invite.to_user_id !== context.user.id) {
      return { ok: false, error: "الدعوة غير موجودة." };
    }
    const now = new Date().toISOString();
    await database.entities.SquadInvite.update(invite.id, {
      active: false,
      seen_at: invite.seen_at || now,
      accepted_at: data.accept ? now : "",
      declined_at: data.accept ? "" : now,
    });
    return { ok: true, accepted: data.accept };
  });

/** قفل أو فتح استقبال دعوات اللعب من زملاء التيم. */
export const setInvitesEnabled = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .validator(z.object({ enabled: z.boolean() }))
  .handler(async ({ data, context }) => {
    const database = db(context);
    const profile = await profileOf(database, context.user.id, { create: true });
    await database.entities.PlayerProfile.update(profile.id, { invites_enabled: data.enabled });
    return { ok: true, enabled: data.enabled };
  });

export const leaveSquad = createServerFn({ method: "POST" })
  .middleware([requireUser])
  .handler(async ({ context }) => {
    const database = db(context);
    const user = context.user;
    const squad = await findSquadOf(database, user.id);
    if (!squad) return { ok: true };

    const remaining = (squad.member_ids || []).filter((id) => id !== user.id);
    if (!remaining.length) {
      await database.entities.Squad.delete(squad.id);
      return { ok: true };
    }
    await database.entities.Squad.update(squad.id, {
      member_ids: remaining,
      owner_user_id: squad.owner_user_id === user.id ? remaining[0] : squad.owner_user_id,
    });
    return { ok: true };
  });