// دعوة اللعب لزميل التيم: رسالة واحدة تُرسل عند الضغط، ولنفس الزميل دعوة واحدة كل ربع ساعة.
const APP_LINK = "https://tahadi-elteam.base44.app";
export const INVITE_COOLDOWN_MS = 15 * 60 * 1000;

export function inviteEmailBody(invite) {
  return [
    `أهلاً ${invite.to_name || "صاحبنا"}،`,
    "",
    `${invite.from_name || "صاحبك"} من تيم «${invite.squad_name || "تيمك"}» يدعوك للعب الآن.`,
    "افتح التطبيق وأنشئ غرفة، أو انضم لغرفة صاحبك بالكود:",
    APP_LINK,
    "",
    "نراك في الملعب!",
  ].join("\n");
}

export async function sendInviteEmail(database, invite) {
  await database.integrations.Core.SendEmail({
    to: invite.to_email,
    subject: `${invite.from_name || "صاحبك"} يدعوك للعب تحدي التفاهم`,
    body: inviteEmailBody(invite),
  });
}