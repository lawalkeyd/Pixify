// app/routes/admin/products.tsx (loader)
import { json } from "@remix-run/node";
import { requireAdmin } from "../shopify.server";

export const loader = async ({ request }) => {
  const { shop, accessToken } = await requireAdmin(request);

  const q = `{
    products(first: 50) {
      edges {
        node {
          id
          title
          images(first:1){ edges { node { src } } }
        }
      }
    }
  }`;

  const res = await fetch(`https://${shop}/admin/api/2025-07/graphql.json`, {
    method: "POST",
    headers: {
      "X-Shopify-Access-Token": accessToken,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ query: q }),
  });

  const jsonRes = await res.json();
  const products = jsonRes.data.products.edges.map((e) => ({
    id: e.node.id, // gid format
    title: e.node.title,
    images: e.node.images.edges.map((img) => ({ src: img.node.src })),
  }));

  return json({ products });
};
