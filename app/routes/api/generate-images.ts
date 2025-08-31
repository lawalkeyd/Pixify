import { json, type ActionFunctionArgs } from "@remix-run/node";
import { authenticate } from "../../shopify.server";
import { GoogleGenAI } from "@google/genai";

interface RequestData {
  productId: string;
  prompt: string;
  base64Image?: string;
}

export async function action({ request }: ActionFunctionArgs) {
  const { admin } = await authenticate.admin(request);
  const { productId, prompt, base64Image } =
    (await request.json()) as RequestData;

  const ai = new GoogleGenAI({ apiKey: process.env.GOOGLE_API_KEY || "" });

  const contents: Array<{
    text?: string;
    inlineData?: { mimeType: string; data: string };
  }> = [{ text: prompt }];

  if (base64Image) {
    contents.push({
      inlineData: {
        mimeType: "image/png",
        data: base64Image,
      },
    });
  }

  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-image-preview",
    contents,
  });

  const imageBase64 =
    response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;

  if (!imageBase64) {
    throw new Error("No image returned from Gemini");
  }

  // Upload to Shopify product using GraphQL
  const uploadResponse = await admin.graphql(
    `#graphql
    mutation productCreateMedia($media: [CreateMediaInput!]!, $productId: ID!) {
      productCreateMedia(media: $media, productId: $productId) {
        media {
          ... on MediaImage {
            id
            image {
              url
              altText
            }
          }
        }
        mediaUserErrors {
          field
          message
        }
      }
    }`,
    {
      variables: {
        productId: `gid://shopify/Product/${productId}`,
        media: [
          {
            originalSource: `data:image/png;base64,${imageBase64}`,
            mediaContentType: "IMAGE",
          },
        ],
      },
    },
  );

  const uploadResult = await uploadResponse.json();
  
  if (uploadResult.data?.productCreateMedia?.mediaUserErrors?.length > 0) {
    throw new Error(
      `Failed to upload image: ${uploadResult.data.productCreateMedia.mediaUserErrors[0].message}`,
    );
  }

  const uploadedImage = uploadResult.data?.productCreateMedia?.media?.[0];

  return json({ success: true, uploadedImage });
}
