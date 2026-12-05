const TILES = [
  { key: "matches", label: "مباريات", tone: "text-foreground" },
  { key: "wins", label: "انتصارات", tone: "text-emerald-300" },
  { key: "losses", label: "خسائر", tone: "text-rose-300" },
  { key: "draws", label: "تعادل", tone: "text-amber-300" },
  { key: "correct", label: "ألغاز صحيحة", tone: "text-sky-300" },
  { key: "rate", label: "نسبة الفوز", tone: "text-primary" },
];

export default function StatsGrid({ profile }) {
  const matches = Number(profile?.matches || 0);
  const wins = Number(profile?.wins || 0);
  const values = {
    matches,
    wins,
    losses: Number(profile?.losses || 0),
    draws: Number(profile?.draws || 0),
    correct: Number(profile?.correct_answers || 0),
    rate: matches ? Math.round((wins / matches) * 100) : 0,
  };

  return (
    <div className="surface rounded-3xl p-5">
      <h2 className="text-sm font-extrabold">إحصاءاتي</h2>
      <p className="mt-0.5 text-[11px] text-muted-foreground">كل الأرقام تُحسب في الخادم بعد كل مباراة</p>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {TILES.map((tile) => (
          <div key={tile.key} className="rounded-2xl bg-black/30 px-2 py-3 text-center">
            <p className={`text-xl font-black ${tile.tone}`}>
              {values[tile.key]}
              {tile.key === "rate" ? "%" : ""}
            </p>
            <p className="mt-0.5 text-[10px] font-bold text-muted-foreground">{tile.label}</p>
          </div>
        ))}
      </div>
    </div>
  );
}