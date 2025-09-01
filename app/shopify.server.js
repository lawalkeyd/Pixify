import "@shopify/shopify-app-remix/adapters/node";
import {
  ApiVersion,
  AppDistribution,
  shopifyApp,
} from "@shopify/shopify-app-remix/server";
import { PrismaSessionStorage } from "@shopify/shopify-app-session-storage-prisma";
import prisma from "./db.server";

export const STARTER_PLAN = "Starter";
export const GROWTH_PLAN = "Growth";
export const SCALE_PLAN = "Scale";

export const PLAN_LIMITS = {
  [STARTER_PLAN]: { images: 100, price: 19 },
  [GROWTH_PLAN]: { images: 500, price: 49 },
  [SCALE_PLAN]: { images: 2000, price: 99 },
};

const shopify = shopifyApp({
  apiKey: process.env.SHOPIFY_API_KEY,
  apiSecretKey: process.env.SHOPIFY_API_SECRET || "",
  apiVersion: ApiVersion.January25,
  scopes: process.env.SCOPES?.split(","),
  appUrl: process.env.SHOPIFY_APP_URL || "",
  authPathPrefix: "/auth",
  sessionStorage: new PrismaSessionStorage(prisma),
  distribution: AppDistribution.AppStore,
  future: {
    unstable_newEmbeddedAuthStrategy: true,
    removeRest: true,
  },
  ...(process.env.SHOP_CUSTOM_DOMAIN
    ? { customShopDomains: [process.env.SHOP_CUSTOM_DOMAIN] }
    : {}),
});

export default shopify;
export const apiVersion = ApiVersion.January25;
export const addDocumentResponseHeaders = shopify.addDocumentResponseHeaders;
export const authenticate = shopify.authenticate;
export const unauthenticated = shopify.unauthenticated;
export const login = shopify.login;
export const registerWebhooks = shopify.registerWebhooks;
export const sessionStorage = shopify.sessionStorage;

/**
 * A helper function that authenticates an admin request.
 * It returns the shop and a valid access token.
 * Throws a Response object if the request is not authenticated.
 * @param {Request} request - The request object from Remix.
 * @returns {Promise<{shop: string, accessToken: string}>} - The shop domain and access token.
 */
export async function requireAdmin(request) {
  const { session } = await shopify.authenticate.admin(request);
  const { shop, accessToken } = session;

  if (!accessToken) {
    throw new Response("Unauthorized: Missing access token", { status: 401 });
  }

  return { shop, accessToken };
}
