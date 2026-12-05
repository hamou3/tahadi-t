// كلام المنافسين الافتراضيين: يكتبون في شات الفريق فقط ما يظهر لهم من معلومات،
// ولا يظهرون في شات الغرفة العامة حتى لا ينكشف أنهم منافسون آليون.
import { visiblePieces } from "@/lib/bot-brain";

const BOT_CLUE_TAG = "🔍 اللي عندي:";
const BOT_ANSWER_TAG = "💡 جوابي:";

const asList = (value) => (Array.isArray(value) ? value : value?.items ?? []);

export async function postBotChat(database, room, players, { solution, round, elapsed, submissions }) {
  const bots = players.filter((player) => player.is_bot && (player.team === "A" || player.team === "B"));
  if (!bots.length) return false;
  const rows = asList(await database.entities.RoomMessage.filter({ room_id: room.id, round_index: round }));
  let changed = false;

  const say = async (bot, text) => {
    await database.entities.RoomMessage.create({
      room_id: room.id,
      scope: "team",
      team: bot.team,
      player_id: bot.id,
      player_name: bot.name,
      avatar_url: bot.bot_avatar || "",
      text: String(text).slice(0, 300),
      round_index: round,
    });
    changed = true;
  };

  for (const bot of bots) {
    const mine = rows.filter((row) => row.player_id === bot.id);
    const shared = mine.some((row) => row.text.startsWith(BOT_CLUE_TAG));
    const teammates = players.filter(
      (player) => player.team === bot.team && player.id !== bot.id && !player.is_referee,
    );
    // المنافس يكتب ما يراه فعلاً حسب مستواه: معلومته ومعلومة زملائه التي وصلت إليه.
    const visible = visiblePieces({
      level: bot.bot_level || "medium",
      pieces: solution?.pieces ?? [],
      mySlot: bot.slot,
      teammateSlots: teammates.map((player) => ({ slot: player.slot, name: player.name })),
    });
    const info = visible
      .map((entry) => String(entry.text || "").trim())
      .filter(Boolean)
      .join(" · ")
      .trim();

    if (!shared && info && !/^https?:\/\//.test(info) && elapsed >= 2) {
      await say(bot, `${BOT_CLUE_TAG} ${info}`);
    }

    const answer = submissions.find(
      (entry) => entry.user_id === bot.user_id && Number(entry.round_index) === round,
    );
    if (!answer) continue;
    if (!mine.some((row) => row.text.startsWith(BOT_ANSWER_TAG))) {
      await say(bot, `${BOT_ANSWER_TAG} ${answer.answer}`);
    }
  }
  return changed;
}