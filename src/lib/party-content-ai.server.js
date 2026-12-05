// توليد محتوى جديد لألعاب الحفلة عبر المحرك، حتى لا تتكرر الأسئلة والكلمات
// على اللاعبين. يعمل على الخادم فقط ويُستدعى من مخزن المحتوى.
import { askJson } from "@/lib/llm.server";

const str = (value, max) => String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
const list = (value, max, each) =>
  (Array.isArray(value) ? value : [])
    .map((item) => str(item, each))
    .filter(Boolean)
    .slice(0, max);

const itemsSchema = (properties, required) => ({
  type: "object",
  properties: {
    items: {
      type: "array",
      items: {
        type: "object",
        properties,
        required,
      },
    },
  },
  required: ["items"],
});

const SPECS = {
  draw: {
    intro: "كلمات عربية بسيطة سهلة الرسم بالقلم على لوحة بيضاء، من الحياة اليومية المصرية والعربية (أكل، حيوانات، أدوات، مواقف، أماكن).",
    rules: "كلمة أو كلمتين فقط، بدون أي شرح، وبدون كلمات إنجليزية.",
    schema: itemsSchema({ word: { type: "string" } }, ["word"]),
    clean: (item) => {
      const word = str(item?.word, 30);
      return word ? { word } : null;
    },
  },
  wave: {
    intro: "أسئلة رأي خفيفة ومرحة يجاوب عليها اللاعبون وحدهم ثم يقارنون إجاباتهم (زي: أحلى مشروب بعد الأكل؟ — أحسن حاجة في الشتا؟).",
    rules: "السؤال قصير جداً، ومعه ٤ خيارات قصيرة جداً (كلمة أو كلمتين لكل خيار)، والخيارات مختلفة عن بعضها.",
    schema: itemsSchema(
      {
        question: { type: "string" },
        options: { type: "array", items: { type: "string" } },
      },
      ["question", "options"],
    ),
    clean: (item) => {
      const question = str(item?.question, 90);
      const options = list(item?.options, 4, 24);
      return question && options.length === 4 ? { question, options } : null;
    },
  },
  side: {
    intro: "أسئلة اختيار بين جهتين متساويتين يعرف اللاعب فيها نفسه (زي: تنسى الموبايل ولا تنسى المحفظة؟).",
    rules: "السؤال قصير، ومعه خياران فقط، وكل خيار كلمة أو كلمتين، والجهتان متساويتان في الجاذبية.",
    schema: itemsSchema(
      {
        question: { type: "string" },
        options: { type: "array", items: { type: "string" } },
      },
      ["question", "options"],
    ),
    clean: (item) => {
      const question = str(item?.question, 90);
      const options = list(item?.options, 2, 24);
      return question && options.length === 2 ? { question, options } : null;
    },
  },
  court: {
    intro: "قضايا خفيفة ومضحكة بين فريقين (فريق «مع القضية» وفريق «ضد القضية») من مواقف البيت والشغل والأصحاب.",
    rules: "القضية جملة واحدة قصيرة، والتفاصيل سطر أو سطرين يوضحان الموقف، وبدون إجابة صحيحة.",
    schema: itemsSchema({ claim: { type: "string" }, detail: { type: "string" } }, ["claim", "detail"]),
    clean: (item) => {
      const claim = str(item?.claim, 90);
      const detail = str(item?.detail, 160);
      return claim ? { claim, detail: detail || claim } : null;
    },
  },
  taboo: {
    intro: "كلمات يشرحها اللاعب لفريقه من غير ما ينطق كلمات ممنوعة، من الحياة اليومية المصرية والعربية.",
    rules: "كلمة واحدة سهلة الشرح، ومعها ٤ كلمات ممنوعة مرتبطة بيها ارتباط مباشر (ممنوع تكرار الكلمة نفسها).",
    schema: itemsSchema(
      {
        word: { type: "string" },
        banned: { type: "array", items: { type: "string" } },
      },
      ["word", "banned"],
    ),
    clean: (item) => {
      const word = str(item?.word, 30);
      const banned = list(item?.banned, 4, 20);
      return word && banned.length >= 3 ? { word, banned } : null;
    },
  },
  silent: {
    intro: "عناصر مشهورة يمثّلها اللاعب صامتاً بلا كلام (أفلام مصرية، أغاني، شخصيات، أكل، أماكن) ومعروف إنها من الثقافة المصرية أو العربية.",
    rules: "العنصر اسم قصير مشهور، ومعه تصنيفه في كلمة واحدة (فيلم / أغنية / شخصية / أكل / مكان / مسلسل).",
    schema: itemsSchema({ label: { type: "string" }, category: { type: "string" } }, ["label", "category"]),
    clean: (item) => {
      const label = str(item?.label, 40);
      const category = str(item?.category, 16);
      return label ? { label, category: category || "عنصر" } : null;
    },
  },
};

/**
 * يطلب من المحرك عدداً جديداً من عناصر نمط معيّن.
 * يعيد مصفوفة نظيفة أو فارغة لو فشل التوليد.
 */
export async function generatePartyItems(database, mode, count, variant = "") {
  const spec = SPECS[mode];
  if (!spec || count <= 0) return [];

  const flavour =
    mode === "silent" && variant === "arab"
      ? "المحتوى عربي عام (خليجي وشامي ومصري) مش مصري بس."
      : "المحتوى بالروح المصرية، بكلام بسيط يفهمه أي لاعب عربي.";

  const prompt = [
    "أنت كاتب محتوى لألعاب جماعية عربية بتتلعب بين أصحاب في البيت.",
    `اكتب ${count} عنصر جديد ل نمط «${mode}».`,
    spec.intro,
    spec.rules,
    flavour,
    "ممنوع أي تكرار بين العناصر، وممنوع العناصر تكون عن سياسة أو دين أو أي حاجة حساسة.",
    "رجّع النتيجة JSON بالمخطط المطلوب فقط بدون أي كلام إضافي.",
  ].join("\n");

  const raw = await askJson(database, { prompt, schema: spec.schema }).catch(() => null);
  const items = Array.isArray(raw?.items) ? raw.items : [];

  const seen = new Set();
  const out = [];
  for (const item of items) {
    const clean = spec.clean(item);
    if (!clean) continue;
    const key = JSON.stringify(clean);
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
    if (out.length >= count) break;
  }
  return out;
}