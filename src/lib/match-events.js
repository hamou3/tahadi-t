const asList = (value) => (Array.isArray(value) ? value : value?.items ?? []);

// تسجيل حدث في سجل المباراة لا يوقف اللعب إذا تعذّر الحفظ.
export async function logEvent(
  database,
  { roomId, roundIndex = 0, kind = "answer", message = "", actorUserId = "", actorName = "", team = "none" },
) {
  await database.entities.MatchEvent.create({
    room_id: roomId,
    round_index: Number(roundIndex || 0),
    kind,
    message: String(message).slice(0, 240),
    actor_user_id: actorUserId || "",
    actor_name: actorName || "",
    team: team || "none",
  }).catch(() => null);
}

export async function listEvents(database, roomId, limit = 40) {
  const rows = asList(
    await database.entities.MatchEvent.filter({ room_id: roomId }, { sort: "-created_date", limit }),
  );
  return [...rows].reverse().map((row) => ({
    id: row.id,
    round: Number(row.round_index || 0),
    kind: row.kind || "answer",
    message: row.message || "",
    actor: row.actor_name || "",
    team: row.team || "none",
    at: row.created_date || "",
  }));
}