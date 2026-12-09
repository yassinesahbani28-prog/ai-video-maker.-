
export default async (req) => {
  const headers = {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type"
  };

  const reply = (data, status = 200) =>
    Response.json(data, { status, headers });

  if (req.method === "OPTIONS") {
    return new Response(null, { status: 204, headers });
  }

  if (req.method !== "POST") {
    return reply({ error: "POST required" }, 405);
  }

  try {
    const body = await req.json();
    const action = body.action || "image";

    // 1. Keep the existing Cloudflare image generator
    if (action === "image") {
      const { prompt, duration = 60 } = body;

      if (!prompt || prompt.trim().length > 2048) {
        return reply({
          error: "Enter a prompt (max 2048 characters)."
        }, 400);
      }

      const token = process.env.CLOUDFLARE_API_TOKEN;
      const account = process.env.CLOUDFLARE_ACCOUNT_ID;

      if (!token || !account) {
        throw new Error("Cloudflare settings are missing.");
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

      return reply({
        success: true,
        message: "Image generated successfully!",
        image: `data:image/jpeg;base64,${data.result.image}`,
        duration
      });
    }

    // Magic Hour API key
    const magicKey = process.env.MAGIC_HOUR_API_KEY;

    if (!magicKey) {
      throw new Error("Magic Hour API key is missing.");
    }

    // 2. Start image-to-video generation
    if (action === "animate") {
      const { image, prompt } = body;

      if (!image || !prompt) {
        return reply({
          error: "Image and motion prompt are required."
        }, 400);
      }

      const match = image.match(
        /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/
      );

      if (!match) {
        return reply({
          error: "Please provide a PNG, JPEG or WebP image."
        }, 400);
      }

      const mime = match[1];
      const bytes = Buffer.from(match[2], "base64");

      if (bytes.length > 10 * 1024 * 1024) {
        return reply({ error: "Image must be under 10 MB." }, 400);
      }

      const extension = mime === "image/jpeg"
        ? "jpg"
        : mime === "image/webp" ? "webp" : "png";

      // Get a secure upload URL
      const uploadResponse = await fetch(
        "https://api.magichour.ai/v1/files/upload-urls",
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${magicKey}`,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            items: [{
              type: "image",
              extension
            }]
          })
        }
      );

      const uploadData = await uploadResponse.json();

      if (!uploadResponse.ok || !uploadData.items?.[0]) {
        throw new Error(
          uploadData.message || "Could not prepare image upload."
        );
      }

      const upload = uploadData.items[0];

      // Upload the image
      const putResponse = await fetch(upload.upload_url, {
        method: "PUT",
        headers: {
          "Content-Type": mime
        },
        body: bytes
      });

      if (!putResponse.ok) {
        throw new Error("Image upload failed.");
      }

      // Create the actual AI video
      const videoResponse = await fetch(
        "https://api.magichour.ai/v1/image-to-video",
        {
          method: "POST",
          headers: {
            "Authorization": `Bearer ${magicKey}`,
            "Content-Type": "application/json",
            "Idempotency-Key":
              `lion-${Date.now()}-${Math.random().toString(36).slice(2)}`
          },
          body: JSON.stringify({
            name: "AI Video Maker",
            end_seconds: 3,
            model: "ltx-2.5",
            resolution: "480p",
            audio: false,
            assets: {
              image_file_path: upload.file_path
            },
            style: {
              prompt: prompt.trim().slice(0, 2000)
            }
          })
        }
      );

      const videoData = await videoResponse.json();

      if (!videoResponse.ok || !videoData.id) {
        throw new Error(
          videoData.message || "Video generation request failed."
        );
      }

      return reply({
        success: true,
        projectId: videoData.id,
        creditsCharged: videoData.credits_charged,
        status: "queued",
        message: "Your AI video is being generated!"
      });
    }

    // 3. Check video generation progress
    if (action === "status") {
      const { projectId } = body;

      if (!projectId) {
        return reply({ error: "Project ID is required." }, 400);
      }

      const statusResponse = await fetch(
        `https://api.magichour.ai/v1/video-projects/${encodeURIComponent(projectId)}`,
        {
          headers: {
            "Authorization": `Bearer ${magicKey}`
          }
        }
      );

      const statusData = await statusResponse.json();

      if (!statusResponse.ok) {
        throw new Error(
          statusData.message || "Could not check video status."
        );
      }

      return reply({
        success: true,
        status: statusData.status,
        videoUrl: statusData.downloads?.[0]?.url || null,
        error: statusData.error || null,
        creditsCharged: statusData.credits_charged
      });
    }

    return reply({ error: "Unknown action." }, 400);

  } catch (error) {
    return reply({
      success: false,
      error: error.message || "An unexpected error occurred."
    }, 500);
  }
};
