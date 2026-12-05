import { secrets } from "base44:runtime";

// توليد الألغاز وإجابات المنافسين الافتراضيين: يستخدم مفتاح OpenAI الخاص بمالك الموقع
// إن كان مضبوطاً فلا يستهلك رصيد التكاملات، ويعود إلى محرك Base44 لو لم يوجد المفتاح.
const OPENAI_URL = "https://api.openai.com/v1/chat/completions";
const OPENAI_MODEL = "gpt-4o-mini";

export function usingOwnKey() {
  return !!secrets.get("OPENAI_API_KEY");
}

const fallback = (database, { prompt, schema, images }) =>
  database.integrations.Core.InvokeLLM({
    prompt,
    response_json_schema: schema,
    ...(images.length ? { file_urls: images } : {}),
  });

export async function askJson(database, { prompt, schema, images = [] }) {
  const key = secrets.get("OPENAI_API_KEY");
  if (!key) return fallback(database, { prompt, schema, images });

  // لو رفض OpenAI الطلب (نفاد رصيد أو مفتاح غير صالح) نعود لمحرك Base44 حتى لا تتوقف اللعبة.
  try {
    const content = [{ type: "text", text: prompt }];
    images.forEach((url) => content.push({ type: "image_url", image_url: { url } }));

    const response = await fetch(OPENAI_URL, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${key}`,
      },
      body: JSON.stringify({
        model: OPENAI_MODEL,
        messages: [{ role: "user", content }],
        response_format: { type: "json_object" },
        temperature: 0.9,
      }),
    });
    if (!response.ok) return fallback(database, { prompt, schema, images });

    const payload = await response.json();
    const text = payload?.choices?.[0]?.message?.content ?? "";
    return JSON.parse(text);
  } catch {
    return fallback(database, { prompt, schema, images });
  }
}