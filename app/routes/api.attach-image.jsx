import { json } from "@remix-run/node";
import prisma from "../db.server";
import { authenticate } from "../shopify.server";

export const action = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  const { shop, accessToken } = session;
  
  const data = await request.json();
  const { attachments } = data; // [{productId, base64}, ...]

  if (!Array.isArray(attachments) || attachments.length === 0) {
    return json({ error: "attachments required" }, { status: 400 });
  }

  const results = [];
  
  for (const att of attachments) {
    try {
      const productId = att.productId;
      const b64 = att.base64;

      // Upload to Shopify REST API
      const res = await fetch(
        `https://${shop}/admin/api/2025-07/products/${productId}/images.json`,
        {
          method: "POST",
          headers: {
            "X-Shopify-Access-Token": accessToken,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({ image: { attachment: b64 } }),
        },
      );

      const jsonRes = await res.json();
      
      if (!res.ok) {
        console.error("Shopify upload failed", jsonRes);
        results.push({ productId, success: false, details: jsonRes });
        continue;
      }
      
      // Record uploaded image in DB
      const img = jsonRes.image;
      await prisma.generatedImage.create({
        data: {
          shop,
          productId,
          base64: b64,
          uploaded: true,
          shopifyImageId: img?.id?.toString() ?? null,
          prompt: "", // Add if needed
        }
      });

      results.push({ productId, success: true, shopifyImage: img });
    } catch (err) {
      console.error(err);
      results.push({
        productId: att.productId,
        success: false,
        error: err.message,
      });
    }
  }

  return json({ success: true, results });
};