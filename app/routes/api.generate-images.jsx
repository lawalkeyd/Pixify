import { json } from "@remix-run/node";
import { authenticate } from "../shopify.server";
import { GoogleGenAI } from "@google/genai";

export async function action({ request }) {
  await authenticate.admin(request);

  const data = await request.json();
  const { prompt, base64Image, productIds } = data;
  
  // Use default prompt if none provided
  const finalPrompt = prompt || "come up with a professional ecommerce picture that would make this product double sales";

  // Parse productIds if it's a string
  const parsedProductIds =
    typeof productIds === "string" ? JSON.parse(productIds) : productIds;

  if (!Array.isArray(parsedProductIds) || parsedProductIds.length === 0) {
    return json({ error: "No products selected" }, { status: 400 });
  }

  if (!process.env.GOOGLE_API_KEY) {
    return json({ error: "Google API key not configured" }, { status: 500 });
  }

  const ai = new GoogleGenAI({ apiKey: process.env.GOOGLE_API_KEY });
  const results = [];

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

  return json({ success: true, results });
}
