
async function agnesRequest(url, options, apiKey) {
  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
      ...(options?.headers || {})
    }
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    return {
      ok: false,
      status: response.status,
      data
    };
  }

  return { ok: true, status: response.status, data };
}

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" }
  });
}

export async function onRequestPost({ request, env }) {
  try {
    if (!env.AGNES_API_KEY) {
      return json({ error: "AGNES_API_KEY is missing" }, 500);
    }

    const body = await request.json();

    if (!body.prompt || typeof body.prompt !== "string") {
      return json({ error: "Please provide a video prompt" }, 400);
    }

    const seconds = Number(body.seconds || 5);

    if (!Number.isInteger(seconds) || seconds < 4 || seconds > 12) {
      return json({ error: "Duration must be between 4 and 12 seconds" }, 400);
    }

    const mode = body.first_frame ? "img2video" : "text";

    const payload = {
      model: "agnes-video-2.5-flash",
      prompt: body.prompt,
      mode,
      seconds: String(seconds),
      size: "720P",
      aspect_ratio: body.aspect_ratio || "16:9",
      n: 1
    };

    if (mode === "img2video") {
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

    return json(result.data, result.status);
  } catch (error) {
    return json({ error: error.message || "Video creation failed" }, 500);
  }
}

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

    return json(result.data, result.status);
  } catch (error) {
    return json({ error: error.message || "Video status check failed" }, 500);
  }
}
