export async function onRequestPost(context) {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  };

  const reply = (data, status = 200) =>
    Response.json(data, { status, headers });

  try {
    const body = await context.request.json();
    const prompt = body.prompt;

    if (
      typeof prompt !== "string" ||
      !prompt.trim() ||
      prompt.trim().length > 2048
    ) {
      return reply({
        error: "Enter a prompt (max 2048 characters)."
      }, 400);
    }

    const token = context.env.CLOUDFLARE_API_TOKEN;
    const account = context.env.CLOUDFLARE_ACCOUNT_ID;

    if (!token || !account) {
      return reply({
        error: "Cloudflare settings are missing."
      }, 500);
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
      return reply({
        error:
          data.errors?.[0]?.message ||
          "Image generation failed."
      }, 502);
    }

    return reply({
      success: true,
      message: "Image generated successfully!",
      image: `data:image/jpeg;base64,${data.result.image}`,
      duration: body.duration || 60
    });

  } catch (error) {
    return reply({
      success: false,
      error: error.message || "Unexpected error."
    }, 500);
  }
}

export function onRequestOptions() {
  return new Response(null, {
    status: 204,
    headers: {
      "Access-Control-Allow-Origin": "*",
      "Access-Control-Allow-Methods": "POST, OPTIONS",
      "Access-Control-Allow-Headers": "Content-Type"
    }
  });
}
