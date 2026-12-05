// حضور أعضاء التيم وحالة دعوات اللعب، كله محسوب في الخادم.
const asList = (value) => (Array.isArray(value) ? value : value?.items ?? []);
export const ONLINE_WINDOW_MS = 120 * 1000;
// لا نكتب نبضة جديدة قبل هذه المدة حتى لا يستهلك الحضور كتابات بلا داعي.
const WRITE_EVERY_MS = 20 * 1000;

const iso = () => new Date().toISOString();

/** ملف اللاعب، ويُنشأ عند أول نبضة حضور. */
export async function profileOf(database, userId, { create = false } = {}) {
  const rows = asList(await database.entities.PlayerProfile.filter({ user_id: userId }));
  if (rows.length) return rows[0];
  if (!create) return null;
  return database.entities.PlayerProfile.create({
    user_id: userId,
    invites_enabled: true,
    last_seen_at: iso(),
  });
}

/**
 * نبضة الحضور: تحدّث آخر ظهور لي، وتعلّم دعوات الآخرين لي بأنني دخلت الموقع،
 * فيرى صاحب الدعوة أن المدعو وصل.
 */
export async function markPresence(database, userId) {
  const now = iso();
  const profile = await profileOf(database, userId, { create: true });
  const last = profile?.last_seen_at ? new Date(profile.last_seen_at).getTime() : 0;
  if (Date.now() - last > WRITE_EVERY_MS) {
    await database.entities.PlayerProfile.update(profile.id, { last_seen_at: now }).catch(() => null);
  }

  const invites = asList(await database.entities.SquadInvite.filter({ to_user_id: userId, active: true }));
  const unseen = invites.filter((invite) => !invite.seen_at);
  await Promise.all(
    unseen.map((invite) =>
      database.entities.SquadInvite.update(invite.id, { seen_at: now }).catch(() => null),
    ),
  );
  return { seen: unseen.length };
}

/** حالة الدعوة كما تظهر لصاحبها. */
export function inviteStatus(invite) {
  if (invite?.accepted_at) return "accepted";
  if (invite?.declined_at) return "declined";
  if (invite?.seen_at) return "seen";
  return "pending";
}

/** من متصل الآن ومن قافل استقبال الدعوات، لعدة لاعبين مرة واحدة. */
export async function presenceMap(database, userIds) {
  const ids = [...new Set((userIds || []).filter(Boolean))];
  const map = {};
  if (!ids.length) return map;
  const rows = asList(await database.entities.PlayerProfile.filter({ user_id: { $in: ids } }));
  const now = Date.now();
  for (const id of ids) {
    const row = rows.find((entry) => entry.user_id === id);
    const seen = row?.last_seen_at ? new Date(row.last_seen_at).getTime() : 0;
    map[id] = {
      online: !!seen && now - seen < ONLINE_WINDOW_MS,
      lastSeen: row?.last_seen_at || "",
      invitesEnabled: row?.invites_enabled !== false,
    };
  }
  return map;
}