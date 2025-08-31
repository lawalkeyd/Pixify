import { json } from "@remix-run/node";
import { useLoaderData } from "@remix-run/react";
import { authenticate } from "../shopify.server";
import AIImageForm from "../components/AiImageForm";

export const loader = async ({ request }) => {
  const { admin, session } = await authenticate.admin(request);
  const { shop } = session;

  // GraphQL query to fetch products (first 50)
  const query = `
    {
      products(first: 50) {
        edges {
          node {
            id
            title
            handle
            images(first: 1) {
              edges { node { src } }
            }
            variants(first: 1) { edges { node { id } } }
          }
        }
      }
    }
  `;

  const response = await admin.graphql(query);

  const jsonRes = await response.json();
  const products = jsonRes.data.products.edges.map((e) => ({
    gid: e.node.id, // e.g., gid://shopify/Product/1234567890
    id: (() => {
      // Extract numeric id from gid for REST calls
      const gid = e.node.id;
      const parts = gid.split("/");
      return parts[parts.length - 1]; // "1234567890"
    })(),
    title: e.node.title,
    handle: e.node.handle,
    images: e.node.images.edges.map((i) => ({ src: i.node.src })),
  }));

  return json({ products, shop });
};

export default function AdminAIImagesPage() {
  const { products } = useLoaderData();

  return <AIImageForm products={products} />;
}
