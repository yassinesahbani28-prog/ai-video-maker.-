
async function agnesRequest(url, options, apiKey) {
  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      ...(options?.headers || {})
    }
  });

  const raw = await response.text();
  let data;

  try {
    data = JSON.parse(raw);
  } catch {
    data = { error: raw.slice(0, 500) };
  }

  if (!response.ok) {
    throw new Error(
      data.error?.message ||
      data.error ||
      data.message ||
      `Agnes API error: ${response.status}`
    );
  }

  return data;
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json",
      "Cache-Control": "no-store"
    }
  });
}

// CREATE REAL AI VIDEO
export async function onRequestPost({ request, env }) {
  try {
    if (!env.AGNES_API_KEY) {
      return json({ error: "AGNES_API_KEY is missing" }, 500);
    }

    const body = await request.json();

    if (!body.prompt || typeof body.prompt !== "string") {
      return json({ error: "Video prompt is required" }, 400);
    }

    const seconds = Number(body.seconds || 5);

    if (!Number.isInteger(seconds) || seconds < 4 || seconds > 12) {
      return json({
        error: "Video duration must be between 4 and 12 seconds"
      }, 400);
    }

    const images = Array.isArray(body.images)
      ? body.images.filter(x => typeof x === "string" && x.length > 0)
      : [];

    if (images.length > 5) {
      return json({ error: "Maximum 5 reference images allowed" }, 400);
    }

    let mode = "text";
    let prompt = body.prompt.trim();

    const payload = {
      model: "agnes-video-2.5-flash",
      prompt,
      mode,
      seconds: String(seconds),
      size: "720P",
      aspect_ratio: body.aspect_ratio || "16:9",
      n: 1
    };

    if (images.length > 0) {
      mode = "reference";

      const references = images
        .map((_, i) => `<Picture ${i + 1}>`)
        .join(", ");

      payload.mode = mode;
      payload.images = images;
      payload.prompt =
        `${prompt}\n\n` +
        `Use ${references} as visual references. ` +
        `Maintain consistent character identity, face, clothing, ` +
        `colors and proportions. Create natural realistic movement.`;
    } else if (body.first_frame) {
      payload.mode = "img2video";
      payload.first_frame = body.first_frame;
    }

    const result = await agnesRequest(
      "https://apihub.agnes-ai.com/v1/videos",
      {
        method: "POST",
        body: JSON.stringify(payload)
      },
      env.AGNES_API_KEY
    );

    return json(result);

  } catch (error) {
    return json({
      error: error.message || "Video creation failed"
    }, 500);
  }
}

// CHECK VIDEO GENERATION STATUS
export async function onRequestGet({ request, env }) {
  try {
    if (!env.AGNES_API_KEY) {
      return json({ error: "AGNES_API_KEY is missing" }, 500);
    }

    const url = new URL(request.url);
    const videoId = url.searchParams.get("video_id");

    if (!videoId) {
      return json({ error: "video_id is required" }, 400);
    }

    const result = await agnesRequest(
      "https://apihub.agnes-ai.com/agnesapi?video_id=" +
      encodeURIComponent(videoId) +
      "&model_name=agnes-video-2.5-flash",
      { method: "GET" },
      env.AGNES_API_KEY
    );

    return json(result);

  } catch (error) {
    return json({
      error: error.message || "Video status check failed"
    }, 500);
  }
}
