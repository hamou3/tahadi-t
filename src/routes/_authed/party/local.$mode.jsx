import { Link, createFileRoute } from "@tanstack/react-router";
import { useState } from "react";
import { ArrowLeft, Smartphone } from "lucide-react";
import { Button } from "@/components/ui/button";
import LocalGame from "@/components/party/local/LocalGame";
import LocalSetup from "@/components/party/local/LocalSetup";
import { PARTY_MODES } from "@/components/party/mode-meta";

export const Route = createFileRoute("/_authed/party/local/$mode")({
  ssr: false,
  head: () => ({ meta: [{ title: "لعب على جهاز واحد | تحدي التفاهم" }] }),
  component: LocalPartyPage,
});

/** جلسة القعدة: تُعاد من الأول مع كل نمط جديد عشان الأسماء ما تتكررش. */
function LocalSession({ mode }) {
  const [setup, setSetup] = useState(null);
  return setup ? (
    <LocalGame
      mode={mode}
      players={setup.players}
      rounds={setup.rounds}
      contentSet={setup.contentSet}
      onExit={() => setSetup(null)}
    />
  ) : (
    <LocalSetup mode={mode} onStart={setSetup} />
  );
}

function LocalPartyPage() {
  const { mode } = Route.useParams();
  const meta = PARTY_MODES[mode];

  if (!meta) {
    return (
      <main className="mx-auto max-w-2xl px-5 pb-24 pt-10 text-center">
        <p className="text-sm font-extrabold">اللعبة دي مش موجودة.</p>
        <Button asChild variant="outline" className="mt-4 rounded-2xl">
          <Link to="/party">كل الألعاب</Link>
        </Button>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-2xl px-5 pb-24 pt-8">
      <Button asChild variant="ghost" size="sm" className="rounded-full text-[11px] font-bold text-muted-foreground">
        <Link to="/party">
          <ArrowLeft className="h-3.5 w-3.5" />
          كل الألعاب
        </Link>
      </Button>

      <div className="mt-4 flex items-start gap-3">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-primary/15 text-primary">
          <Smartphone className="h-6 w-6" />
        </span>
        <div>
          <h1 className="text-2xl font-black">{meta.title} — على جهاز واحد</h1>
          <p className="mt-1 text-[13px] leading-relaxed text-muted-foreground">
            موبايل واحد يلف على الكل في القعدة: كل لاعب بياخد الجهاز في دوره، والنقاط بتتحسب لوحدها.
          </p>
        </div>
      </div>

      <div className="mt-6">
        <LocalSession key={mode} mode={mode} />
      </div>
    </main>
  );
}