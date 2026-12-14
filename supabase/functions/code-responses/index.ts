// Codes all table answers with Claude and saves the result for the public screen.
// Needs the secret ANTHROPIC_API_KEY (Supabase > Edge Functions > Secrets).
// Called from the moderator page with the moderator password; the database checks it.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const MODEL = Deno.env.get("ANTHROPIC_MODEL") ?? "claude-sonnet-5-5";
const FIELDS = ["real_problem", "hidden_value", "resources", "bold_move", "value_prop", "outcome", "first_action"];

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const { pass } = await req.json();
    const key = Deno.env.get("ANTHROPIC_API_KEY");
    if (!key) return json({ error: "no_api_key" });

    const sb = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_ANON_KEY")!);
    const { data: exp, error } = await sb.rpc("mod_export", { p: pass });
    if (error) return json({ error: "not_authorized" }, 401);

    const byCase: Record<string, unknown[]> = {};
    for (const t of exp.tables ?? []) {
      const r = t.r ?? {};
      (byCase[t.case] ??= []).push({
        table: t.t,
        real_problem: r.real_problem ?? "",
        hidden_value: [r.hidden_value_1, r.hidden_value_2].filter(Boolean),
        resources: [...(r.resources ?? []), r.resources_other].filter(Boolean),
        bold_move: r.bold_move ?? "",
        value_prop: r.value_prop ?? "",
        outcome: r.outcome ?? "",
        first_action: r.first_action ?? "",
      });
    }
    const cases = (exp.cases ?? []).filter((c: { id: string }) => byCase[c.id]);
    if (!cases.length) return json({ error: "no_answers" });

    const input = cases.map((c: { id: string; title: string; problem: string }) => ({ id: c.id, title: c.title, situation: c.problem, tables: byCase[c.id] }));
    const prompt = `You are coding the answers of a live sales workshop at a publisher (Sage). Each table of sales people read a real customer case and wrote a strategy in seven fields.

For EACH case, and for EACH of the seven fields (${FIELDS.join(", ")}), write:
- "summary": one or two short sentences (max 35 words) in plain English that synthesize what the tables proposed. Mention where tables agree and any striking outlier. Do not invent ideas that are not in the answers. Do not reveal or guess what really happened.
- "themes": 2 to 4 short theme labels (2 to 4 words each) with "count" = number of tables whose answer fits that theme.
Also write a "headline" per case: one sentence (max 14 words) with the main pattern across tables.

Answers may be in English, Spanish or Portuguese; always write in English. Return ONLY valid JSON with this shape:
{"cases":{"<case id>":{"headline":"...","fields":{"real_problem":{"summary":"...","themes":[{"label":"...","count":2}]}, ...}}}}

DATA:
${JSON.stringify(input)}`;

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: MODEL, max_tokens: 6000, messages: [{ role: "user", content: prompt }] }),
    });
    if (!res.ok) return json({ error: "ai_error", detail: (await res.text()).slice(0, 400) }, 502);
    const out = await res.json();
    const text = (out.content ?? []).map((b: { text?: string }) => b.text ?? "").join("");
    const parsed = JSON.parse(text.slice(text.indexOf("{"), text.lastIndexOf("}") + 1));
    const coded = { generated_by: "ai", model: MODEL, cases: parsed.cases ?? {} };

    const { error: e2 } = await sb.rpc("mod_save_coded", { p: pass, data: coded });
    if (e2) return json({ error: "save_failed" }, 500);
    return json({ ok: true, cases: Object.keys(coded.cases).length });
  } catch (e) {
    return json({ error: "exception", detail: String(e).slice(0, 300) }, 500);
  }
});
