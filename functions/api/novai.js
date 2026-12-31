const BASE = "https://aiapi-pro.com/v1/video/generations";
const MODEL = "cogvideox-flash";

const json = (data, status = 200) =>
  Response.json(data, { status, headers: { "Cache-Control": "no-store" } });

async function call(url, env, options = {}) {
  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${env.NOVAI_API_KEY}`,
      "Content-Type": "application/json"
    }
  });
  const raw = await response.text();
  let data;
  try {
    data = JSON.parse(raw);
  } catch {
    data = { error: raw.slice(0, 300) };
  }
  if (!response.ok) {
    const message =
      data.error?.message || data.error || data.message || data.detail || "request failed";
    return json({ error: `NovAI ${response.status}: ${typeof message === "string" ? message : JSON.stringify(message)}` }, response.status);
  }
  return json(data);
}

export async function onRequestPost({ request, env }) {
  try {
    if (!env.NOVAI_API_KEY) return json({ error: "NOVAI_API_KEY is missing" }, 500);
    const { prompt, image } = await request.json();
    if (typeof prompt !== "string" || !prompt.trim()) {
      return json({ error: "Video prompt is required" }, 400);
    }
    const payload = { model: MODEL, prompt: prompt.trim().slice(0, 512) };
    if (typeof image === "string" && image) payload.image = image;
    return await call(BASE, env, { method: "POST", body: JSON.stringify(payload) });
  } catch (error) {
    return json({ error: error.message || "Video creation failed" }, 500);
  }
}

export async function onRequestGet({ request, env }) {
  try {
    if (!env.NOVAI_API_KEY) return json({ error: "NOVAI_API_KEY is missing" }, 500);
    const id = new URL(request.url).searchParams.get("id");
    if (!id) return json({ error: "id is required" }, 400);
    return await call(`${BASE}/${encodeURIComponent(id)}?model=${MODEL}`, env);
  } catch (error) {
    return json({ error: error.message || "Status check failed" }, 500);
  }
}
