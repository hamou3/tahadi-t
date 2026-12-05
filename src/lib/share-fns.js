import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

const asList = (value) => (Array.isArray(value) ? value : value?.items ?? []);

/**
 * بطاقة نتيجة مباراة منتهية، متاحة لأي شخص يملك كود الغرفة.
 * تُرجع بيانات العرض فقط: أسماء الفرق واللاعبين والنتيجة، دون أي معرّفات حسابات.
 */
export const getMatchShare = createServerFn({ method: "GET" })
  .validator(z.object({ code: z.string().trim().max(12) }))
  .handler(async ({ data, context }) => {
    const code = String(data.code || "").replace(/[^0-9]/g, "");
    if (code.length !== 6) return { ok: false, error: "كود الغرفة يتكوّن من ٦ أرقام." };

    const database = context.getBase44().asServiceRole;
    const rows = asList(await database.entities.MatchResult.filter({ room_code: code }));
    if (!rows.length) return { ok: false, error: "لا توجد نتيجة محفوظة لهذا الكود." };

    const latest = [...rows].sort(
      (a, b) => new Date(b.finished_at || 0).getTime() - new Date(a.finished_at || 0).getTime(),
    )[0];
    const sameMatch = rows.filter((row) => row.finished_at === latest.finished_at);

    return {
      ok: true,
      card: {
        code,
        rounds: Number(latest.rounds_total || 0),
        teams: sameMatch
          .map((row) => ({
            team: row.team,
            label: row.team_label || (row.team === "B" ? "الفريق الأزرق" : "الفريق البنفسجي"),
            players: row.player_names || "",
            correct: Number(row.correct_count || 0),
            wrong: Number(row.wrong_count || 0),
            time: Number(row.total_time_sec || 0),
            isWinner: !!row.is_winner,
          }))
          .sort((a, b) => Number(b.isWinner) - Number(a.isWinner)),
      },
    };
  });