import { useEffect, useState } from "react";
import { ChevronDown, Trash2, Users } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";

const STATUS = {
  waiting: { label: "انتظار", className: "border-amber-400/30 text-amber-300" },
  playing: { label: "جارية", className: "border-sky-400/30 text-sky-300" },
  finished: { label: "منتهية", className: "border-emerald-400/30 text-emerald-300" },
};

export default function RoomsTab() {
  const [rooms, setRooms] = useState([]);
  const [playersByRoom, setPlayersByRoom] = useState({});
  const [expanded, setExpanded] = useState(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    try {
      const result = await base44.entities.Room.list({ sort: "-created_date", limit: 50 });
      setRooms(Array.isArray(result) ? result : result.items || []);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function toggle(roomId) {
    if (expanded === roomId) {
      setExpanded(null);
      return;
    }
    setExpanded(roomId);
    if (!playersByRoom[roomId]) {
      const players = await base44.entities.RoomPlayer.filter({ room_id: roomId });
      setPlayersByRoom((prev) => ({ ...prev, [roomId]: Array.isArray(players) ? players : players.items || [] }));
    }
  }

  async function removeRoom(roomId) {
    await base44.entities.RoomPlayer.deleteMany({ room_id: roomId }).catch(() => null);
    await base44.entities.Room.delete(roomId).catch(() => null);
    setRooms((prev) => prev.filter((room) => room.id !== roomId));
  }

  if (loading) {
    return (
      <div className="space-y-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-2xl bg-white/5" />
        ))}
      </div>
    );
  }

  if (!rooms.length) {
    return <div className="surface rounded-3xl p-10 text-center text-sm text-muted-foreground">لا توجد غرف بعد.</div>;
  }

  return (
    <ul className="space-y-2">
      {rooms.map((room) => {
        const status = STATUS[room.status] || STATUS.waiting;
        const players = playersByRoom[room.id] || [];
        return (
          <li key={room.id} className="surface rounded-2xl">
            <div className="flex items-center gap-3 p-4">
              <button type="button" onClick={() => toggle(room.id)} className="flex min-w-0 flex-1 items-center gap-3 text-start">
                <span className="grid h-10 w-14 shrink-0 place-items-center rounded-xl bg-black/40 font-mono text-sm font-extrabold" dir="ltr">
                  {room.code}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <Badge variant="outline" className={`rounded-full text-[10px] ${status.className}`}>
                      {status.label}
                    </Badge>
                    <span className="flex items-center gap-1 text-[11px] text-muted-foreground">
                      <Users className="h-3 w-3" />
                      {room.players_count || 0} لاعبين
                    </span>
                  </span>
                  <span className="mt-1 block text-[10px] text-muted-foreground">
                    الجولة {(room.current_round || 0) + 1} من {room.total_rounds || 0} · {room.team_size} لكل فريق
                  </span>
                </span>
                <ChevronDown className={`h-4 w-4 shrink-0 text-muted-foreground transition-transform ${expanded === room.id ? "rotate-180" : ""}`} />
              </button>
              <Button variant="ghost" size="icon" onClick={() => removeRoom(room.id)} aria-label="حذف الغرفة" className="text-rose-300">
                <Trash2 className="h-4 w-4" />
              </Button>
            </div>

            {expanded === room.id && (
              <div className="border-t border-white/5 px-4 py-3">
                {players.length === 0 ? (
                  <p className="text-[11px] text-muted-foreground">جارٍ تحميل اللاعبين…</p>
                ) : (
                  <ul className="grid gap-1.5 sm:grid-cols-2">
                    {players.map((player) => (
                      <li key={player.id} className="flex items-center justify-between rounded-lg bg-white/[0.03] px-3 py-1.5 text-[11px]">
                        <span className="font-bold">{player.name}</span>
                        <span className={player.team === "A" ? "text-violet-300" : "text-sky-300"}>
                          {player.team === "A" ? "البنفسجي" : "الأزرق"} · {player.slot}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </li>
        );
      })}
    </ul>
  );
}