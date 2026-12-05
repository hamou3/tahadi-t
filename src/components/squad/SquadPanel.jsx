import { useEffect, useState } from "react";
import { useRouter } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, Loader2, LogOut, Plus, Users } from "lucide-react";
import {
  createSquad,
  getTeamStatus,
  inviteSquadmate,
  joinSquad,
  leaveSquad,
  renameSquad,
  respondToInvite,
  setInvitesEnabled,
} from "@/lib/squad-fns";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import TeamMembersList from "@/components/squad/TeamMembersList";
import InviteInbox from "@/components/squad/InviteInbox";
import InvitesToggle from "@/components/squad/InvitesToggle";

const STATUS_POLL_MS = 25000;

export default function SquadPanel({ squad, meUserId }) {
  const isOwner = !!squad && squad.ownerUserId === meUserId;
  const router = useRouter();
  const create = useServerFn(createSquad);
  const join = useServerFn(joinSquad);
  const rename = useServerFn(renameSquad);
  const leave = useServerFn(leaveSquad);
  const invite = useServerFn(inviteSquadmate);
  const fetchStatus = useServerFn(getTeamStatus);
  const respond = useServerFn(respondToInvite);
  const toggleInvites = useServerFn(setInvitesEnabled);
  const [status, setStatus] = useState(null);
  const [inviteMsg, setInviteMsg] = useState("");
  const [inviting, setInviting] = useState("");
  const [responding, setResponding] = useState(false);

  // حالة التيم: من متصل الآن وحالة الدعوات، تتحدث تلقائياً.
  const squadId = squad?.id || "";
  useEffect(() => {
    if (!squadId) return undefined;
    let stopped = false;
    const run = async () => {
      try {
        const result = await fetchStatus({ data: {} });
        if (!stopped && result?.ok) setStatus(result);
      } catch {
        // الحضور يُحدَّث في النبضة التالية.
      }
    };
    run();
    const id = setInterval(run, STATUS_POLL_MS);
    return () => {
      stopped = true;
      clearInterval(id);
    };
  }, [squadId, fetchStatus]);

  const [name, setName] = useState("");
  const [code, setCode] = useState("");
  const [newName, setNewName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied, setCopied] = useState(false);

  async function run(fn, payload) {
    setBusy(true);
    setError("");
    try {
      const result = await fn({ data: payload });
      if (!result?.ok) setError(result?.error || "تعذّر تنفيذ الطلب.");
      else {
        setName("");
        setCode("");
        setNewName("");
        await router.invalidate();
      }
    } catch {
      setError("تعذّر الاتصال بالخادم. حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(squad.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      setError("انسخ الكود يدوياً.");
    }
  }

  async function refreshStatus() {
    const result = await fetchStatus({ data: {} }).catch(() => null);
    if (result?.ok) setStatus(result);
  }

  async function inviteMember(member) {
    if (inviting) return;
    setInviting(member.userId);
    setInviteMsg("");
    try {
      const result = await invite({ data: { memberId: member.userId } });
      setInviteMsg(
        result?.ok
          ? `وصلت الدعوة على بريد ${result.name}، ومش هتقدر تدعوه تاني قبل ربع ساعة.`
          : result?.error || "تعذّر إرسال الدعوة.",
      );
      await refreshStatus();
    } catch {
      setInviteMsg("تعذّر الاتصال بالخادم. حاول مرة أخرى.");
    } finally {
      setInviting("");
    }
  }

  async function respondTo(row, accept) {
    setResponding(true);
    setError("");
    try {
      const result = await respond({ data: { inviteId: row.id, accept } });
      if (!result?.ok) setError(result?.error || "تعذّر الرد على الدعوة.");
      else
        setStatus((prev) =>
          prev ? { ...prev, incoming: prev.incoming.filter((invite) => invite.id !== row.id) } : prev,
        );
    } catch {
      setError("تعذّر الاتصال بالخادم. حاول مرة أخرى.");
    } finally {
      setResponding(false);
    }
  }

  async function changeInvites(enabled) {
    setStatus((prev) => (prev ? { ...prev, invitesEnabled: enabled } : prev));
    try {
      const result = await toggleInvites({ data: { enabled } });
      if (!result?.ok) setStatus((prev) => (prev ? { ...prev, invitesEnabled: !enabled } : prev));
    } catch {
      setStatus((prev) => (prev ? { ...prev, invitesEnabled: !enabled } : prev));
      setError("تعذّر حفظ الإعداد. حاول مرة أخرى.");
    }
  }

  if (!squad) {
    return (
      <div className="space-y-4">
        <div className="surface rounded-3xl p-5">
          <p className="flex items-center gap-2 text-sm font-extrabold">
            <Plus className="h-4 w-4 text-primary" />
            أنشئ تيم باسم ثابت
          </p>
          <p className="mt-1 text-[11px] font-semibold leading-relaxed text-muted-foreground">
            سمّي تيمك، وشارك الكود مع صاحبك أو صاحبيك لينضموا. اسم التيم يظهر في الغرف ولوحة النتائج.
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Input
              value={name}
              onChange={(event) => setName(event.target.value.slice(0, 20))}
              placeholder="اسم التيم"
              maxLength={20}
              className="h-10 rounded-2xl border-white/10 bg-black/30 text-xs font-semibold"
            />
            <Button
              className="h-10 shrink-0 rounded-2xl text-xs font-extrabold"
              disabled={busy || name.trim().length < 2}
              onClick={() => run(create, { name: name.trim() })}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              إنشاء
            </Button>
          </div>
        </div>

        <div className="surface rounded-3xl p-5">
          <p className="flex items-center gap-2 text-sm font-extrabold">
            <Users className="h-4 w-4 text-secondary" />
            انضم لتيم بالكود
          </p>
          <div className="mt-3 flex items-center gap-2">
            <Input
              value={code}
              onChange={(event) => setCode(event.target.value.slice(0, 6))}
              placeholder="كود التيم"
              inputMode="numeric"
              maxLength={6}
              className="h-10 rounded-2xl border-white/10 bg-black/30 text-center text-sm font-black tracking-[0.3em]"
            />
            <Button
              variant="secondary"
              className="h-10 shrink-0 rounded-2xl text-xs font-extrabold"
              disabled={busy || code.replace(/\D/g, "").length !== 6}
              onClick={() => run(join, { code })}
            >
              انضمام
            </Button>
          </div>
        </div>

        {error ? <p className="text-center text-[11px] font-bold text-rose-300">{error}</p> : null}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <InviteInbox invites={status?.incoming ?? []} busy={responding} onRespond={respondTo} />

      <div className="surface rounded-3xl p-5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="text-[11px] font-bold text-muted-foreground">تيمك</p>
            <h2 className="text-xl font-black">{squad.name}</h2>
          </div>
          <Button
            variant="ghost"
            size="sm"
            className="rounded-full text-[11px] font-extrabold text-muted-foreground"
            disabled={busy}
            onClick={() => run(leave, {})}
          >
            <LogOut className="h-4 w-4" />
            مغادرة
          </Button>
        </div>

        <div className="mt-3 flex items-center gap-2 rounded-2xl border border-white/10 bg-black/30 px-4 py-3">
          <span className="text-[11px] font-bold text-muted-foreground">كود الانضمام</span>
          <span className="ms-auto text-lg font-black tracking-[0.3em]">{squad.code}</span>
          <Button variant="ghost" size="icon" className="h-8 w-8 rounded-lg" onClick={copyCode} aria-label="نسخ الكود">
            {copied ? <Check className="h-4 w-4 text-emerald-300" /> : <Copy className="h-4 w-4" />}
          </Button>
        </div>

        <TeamMembersList
          squad={squad}
          meUserId={meUserId}
          status={status}
          inviting={inviting}
          onInvite={inviteMember}
        />

        <InvitesToggle
          enabled={status?.invitesEnabled !== false}
          busy={responding}
          onChange={changeInvites}
        />

        {isOwner ? (
          <div className="mt-4 flex items-center gap-2">
            <Input
              value={newName}
              onChange={(event) => setNewName(event.target.value.slice(0, 20))}
              placeholder="اسم تيم جديد"
              maxLength={20}
              className="h-10 rounded-2xl border-white/10 bg-black/30 text-xs font-semibold"
            />
            <Button
              variant="outline"
              className="h-10 shrink-0 rounded-2xl text-xs font-extrabold"
              disabled={busy || newName.trim().length < 2}
              onClick={() => run(rename, { name: newName.trim() })}
            >
              تغيير الاسم
            </Button>
          </div>
        ) : null}

        {inviteMsg ? <p className="mt-3 text-center text-[11px] font-bold text-foreground/70">{inviteMsg}</p> : null}

        {error ? <p className="mt-3 text-center text-[11px] font-bold text-rose-300">{error}</p> : null}
      </div>
    </div>
  );
}