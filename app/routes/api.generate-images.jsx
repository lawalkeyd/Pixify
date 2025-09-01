import { json } from "@remix-run/node";
import {
  authenticate,
  STARTER_PLAN,
  GROWTH_PLAN,
  SCALE_PLAN,
} from "../shopify.server";
import { GoogleGenAI } from "@google/genai";
import { checkUsageLimit, incrementUsage } from "../billing.server";

export async function action({ request }) {
  const { session, billing } = await authenticate.admin(request);
  const { shop } = session;

  const data = await request.json();
  const { prompt, base64Image, productIds } = data;

  // Use default prompt if none provided
  const finalPrompt =
    prompt ||
    "come up with a professional ecommerce picture that would make this product double sales";

  // Parse productIds if it's a string
  const parsedProductIds =
    typeof productIds === "string" ? JSON.parse(productIds) : productIds;

  if (!Array.isArray(parsedProductIds) || parsedProductIds.length === 0) {
    return json({ error: "No products selected" }, { status: 400 });
  }

  if (!process.env.GOOGLE_API_KEY) {
    return json({ error: "Google API key not configured" }, { status: 500 });
  }

  // Check current billing subscription
  const { hasActivePayment, appSubscriptions } = await billing.check();

  // Determine current plan
  let currentPlan = null;
  console.log("hasActivePayment", hasActivePayment);
  console.log("appSubscriptions", appSubscriptions);
  if (hasActivePayment && appSubscriptions.length > 0) {
    const activeSub = appSubscriptions[0];
    console.log("activeSub", activeSub);
    if (activeSub.name === STARTER_PLAN) currentPlan = STARTER_PLAN;
    else if (activeSub.name === GROWTH_PLAN) currentPlan = GROWTH_PLAN;
    else if (activeSub.name === SCALE_PLAN) currentPlan = SCALE_PLAN;
  }

  if (!currentPlan) {
    return json(
      {
        error:
          "No active subscription. Please subscribe to a plan to generate images.",
        requiresBilling: true,
      },
      { status: 403 },
    );
  }

  // Check usage limit before generating
  const totalImagesToGenerate = parsedProductIds.length * 3; // 3 variants per product
  const usageCheck = await checkUsageLimit(shop, currentPlan);

  if (!usageCheck.allowed || usageCheck.remaining < totalImagesToGenerate) {
    return json(
      {
        error: `Usage limit reached. You have ${usageCheck.remaining} images remaining out of ${usageCheck.limit} for this month.`,
        usage: usageCheck.usage,
        limit: usageCheck.limit,
        remaining: usageCheck.remaining,
      },
      { status: 429 },
    );
  }

  const ai = new GoogleGenAI({ apiKey: process.env.GOOGLE_API_KEY });
  const results = [];
  let totalGenerated = 0;

  for (const productId of parsedProductIds) {
    try {
      // Generate 3 variants for each product
      const candidates = [];

      for (let i = 0; i < 3; i++) {
        const promptContent = [];

        // Add text prompt with variant
        promptContent.push({
          text: `${finalPrompt} (style variant ${i + 1})`,
        });

        // Add base64 image if provided
        if (base64Image) {
          console.log("Adding base64 image");
          promptContent.push({
            inlineData: {
              mimeType: "image/png",
              data: base64Image,
            },
          });
          console.log("Base64 image added");
        }
        console.log("Prompt content", promptContent);
        const response = await ai.models.generateContent({
          model: "gemini-2.5-flash-image-preview",
          contents: promptContent,
        });

        // Extract generated image from response
        let generatedBase64 = null;

        if (response.candidates?.[0]?.content?.parts) {
          for (const part of response.candidates[0].content.parts) {
            if (part.inlineData?.data) {
              generatedBase64 = part.inlineData.data;
              break;
            }
          }
        }

        // Add the generated image or fallback
        if (generatedBase64) {
          candidates.push(generatedBase64);
          totalGenerated++;
        } else if (base64Image) {
          // Fallback to original image if no generation
          candidates.push(base64Image);
        }
      }

      results.push({
        productId,
        candidates: candidates.length > 0 ? candidates : [base64Image || ""],
      });
    } catch (error) {
      console.error(`Error generating for product ${productId}:`, error);
      results.push({
        productId,
        candidates: [base64Image || ""],
      });
    }
  }

  // Track usage for generated images
  if (totalGenerated > 0) {
    await incrementUsage(shop, totalGenerated);
  }

  return json({ success: true, results, imagesGenerated: totalGenerated });
}
