import { useState } from "react";
import { Plus, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { PARTY_MODES } from "@/components/party/mode-meta";
import { TEAM_LABELS } from "@/lib/local-party";
import { cn } from "@/lib/utils";

/** تجهيز القعدة: أسماء اللاعبين على الموبايل الواحد وتوزيعهم على فريقين. */
export default function LocalSetup({ mode, onStart }) {
  const meta = PARTY_MODES[mode];
  const [names, setNames] = useState([]);
  const [draft, setDraft] = useState("");
  const [rounds, setRounds] = useState(meta.rounds[1]?.value ?? 4);
  const [contentSet, setContentSet] = useState("egyptian");

  const players = names.map((name, index) => ({ id: `${index}-${name}`, name, team: index % 2 === 0 ? "A" : "B" }));
  const countA = players.filter((player) => player.team === "A").length;
  const countB = players.length - countA;
  const ready = countA >= 2 && countB >= 2;

  const add = () => {
    const name = draft.replace(/\s+/g, " ").trim().slice(0, 14);
    if (name.length < 2 || names.length >= 10) return;
    setNames([...names, name]);
    setDraft("");
  };

  return (
    <div className="space-y-4">
      <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-5">
        <p className="flex items-center gap-2 text-sm font-extrabold">
          <Users className="h-4 w-4 text-primary" />
          مين في القعدة؟
        </p>
        <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
          اكتب أسماء اللاعبين، والموبايل هيلف عليهم واحد واحد. من ٤ لـ١٠ لاعبين.
        </p>
        <div className="mt-3 flex gap-2">
          <Input
            value={draft}
            onChange={(event) => setDraft(event.target.value.slice(0, 14))}
            onKeyDown={(event) => event.key === "Enter" && add()}
            placeholder="اسم اللاعب"
            className="h-11 rounded-2xl border-white/10 bg-black/25"
          />
          <Button onClick={add} disabled={names.length >= 10 || draft.trim().length < 2} className="h-11 rounded-2xl px-4 font-extrabold">
            <Plus className="h-4 w-4" />
            ضيف
          </Button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {players.map((player, index) => (
            <span
              key={player.id}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-extrabold",
                player.team === "A" ? "border-violet-400/30 bg-violet-400/10 text-violet-100" : "border-sky-400/30 bg-sky-400/10 text-sky-100",
              )}
            >
              {player.name}
              <button type="button" aria-label={`حذف ${player.name}`} onClick={() => setNames(names.filter((_, i) => i !== index))}>
                <X className="h-3 w-3 opacity-70" />
              </button>
            </span>
          ))}
          {!names.length ? <span className="text-[11px] text-muted-foreground">لسه مفيش حد.</span> : null}
        </div>

        <div className="mt-3 flex items-center justify-between rounded-2xl bg-black/20 px-3 py-2 text-[11px] font-bold">
          <span className="text-violet-200">{TEAM_LABELS.A}: {countA}</span>
          <span className="text-sky-200">{TEAM_LABELS.B}: {countB}</span>
        </div>
      </div>

      <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-5">
        <p className="text-sm font-extrabold">{meta.unitTitle}</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {meta.rounds.map((option) => (
            <Button
              key={option.value}
              variant={rounds === option.value ? "default" : "outline"}
              className="rounded-full px-4 text-[11px] font-extrabold"
              onClick={() => setRounds(option.value)}
            >
              {option.label}
            </Button>
          ))}
        </div>
      </div>

      {meta.contentSets ? (
        <div className="rounded-[28px] border border-white/10 bg-white/[0.03] p-5">
          <p className="text-sm font-extrabold">المحتوى</p>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            {meta.contentSets.map((option) => (
              <Button
                key={option.value}
                variant={contentSet === option.value ? "default" : "outline"}
                className="h-12 rounded-2xl text-[11px] font-extrabold"
                onClick={() => setContentSet(option.value)}
              >
                {option.label}
              </Button>
            ))}
          </div>
        </div>
      ) : null}

      <Button onClick={() => onStart({ players, rounds, contentSet })} disabled={!ready} className="h-14 w-full rounded-2xl text-base font-extrabold glow-primary">
        ابدأوا اللعب
      </Button>
      {!ready ? <p className="text-center text-[11px] font-bold text-amber-200">كل فريق محتاج لاعبين على الأقل.</p> : null}
    </div>
  );
}