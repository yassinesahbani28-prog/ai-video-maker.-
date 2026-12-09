
export default async (req) => {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  };

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  if (req.method !== "POST") {
    return Response.json({ error: "POST required" }, {
      status: 405, headers
    });
  }

  try {
    const { prompt, duration = 60 } = await req.json();

    if (!prompt || prompt.trim().length > 2048) {
      return Response.json({
        error: "Enter a prompt (max 2048 characters)."
      }, { status: 400, headers });
    }

    const token = process.env.CLOUDFLARE_API_TOKEN;
    const account = process.env.CLOUDFLARE_ACCOUNT_ID;

    if (!token || !account) {
      throw new Error("Cloudflare settings are missing in Netlify.");
    }

    const response = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/@cf/black-forest-labs/flux-1-schnell`,
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${token}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          prompt: prompt.trim(),
          steps: 4
        })
      }
    );

    const data = await response.json();

    if (!response.ok || !data.success || !data.result?.image) {
      throw new Error(
        data.errors?.[0]?.message || "Image generation failed."
      );
    }

    return Response.json({
      success: true,
      message: "Image generated successfully!",
      image: `data:image/jpeg;base64,${data.result.image}`,
      duration
    }, { headers });

  } catch (error) {
    return Response.json({
      success: false,
      error: error.message
    }, { status: 500, headers });
  }
};

