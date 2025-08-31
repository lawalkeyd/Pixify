// app/routes/api.attach-image.tsx
import { json, type ActionFunctionArgs } from "@remix-run/node";
import prisma from "../../db.server";
import { requireAdmin } from "../../shopify.server";

interface Attachment {
  productId: string;
  base64: string;
}

interface AttachmentData {
  attachments: Attachment[];
}

export const action = async ({ request }: ActionFunctionArgs) => {
  const { shop, accessToken } = await requireAdmin(request);
  const data = (await request.json()) as AttachmentData;
  const { attachments } = data; // [{productId, base64}, ...]

  if (!Array.isArray(attachments) || attachments.length === 0) {
    return json({ error: "attachments required" }, { status: 400 });
  }

  const results: Array<{
    productId: string;
    success: boolean;
    details?: any;
    shopifyImage?: any;
    error?: string;
  }> = [];
  for (const att of attachments) {
    try {
      const productId = att.productId;
      const b64 = att.base64;

      // Upload to Shopify REST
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
      // record uploaded image in DB
      const img = jsonRes.image;
      await prisma.generatedImage.updateMany({
        where: { productId, base64: b64, shop },
        data: { uploaded: true, shopifyImageId: img?.id?.toString() ?? null },
      });

      results.push({ productId, success: true, shopifyImage: img });
    } catch (err) {
      console.error(err);
      results.push({
        productId: att.productId,
        success: false,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return json({ success: true, results });
};
