

export default async (req) => {
  const corsHeaders = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  };

  if (req.method === "OPTIONS") {
    return new Response(null, {
      status: 204,
      headers: corsHeaders
    });
  }

  if (req.method !== "POST") {
    return Response.json(
      { error: "Use POST method" },
      { status: 405, headers: corsHeaders }
    );
  }

  try {
    const body = await req.json();

    const prompt = body.prompt?.trim();
    const duration = Number(body.duration || 60);

    if (!prompt) {
      return Response.json(
        { error: "Please enter a video description." },
        { status: 400, headers: corsHeaders }
      );
    }

    if (!Number.isFinite(duration) || duration < 1 || duration > 300) {
      return Response.json(
        { error: "Duration must be between 1 and 300 seconds." },
        { status: 400, headers: corsHeaders }
      );
    }

    return Response.json({
      success: true,
      status: "ready",
      message: "Your video request was received.",
      prompt,
      duration,
      scenes: Math.ceil(duration / 10),
      nextStep: "AI video generation provider must be connected."
    }, {
      headers: corsHeaders
    });

  } catch (error) {
    return Response.json(
      { error: "Invalid request." },
      { status: 400, headers: corsHeaders }
    );
  }
};
