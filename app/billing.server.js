import prisma from "./db.server";
import { PLAN_LIMITS } from "./shopify.server";

/**
 * Get the current month in YYYY-MM format
 */
function getCurrentMonth() {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, "0");
  return `${year}-${month}`;
}

/**
 * Get or create usage record for the current month
 */
export async function getOrCreateUsage(shop) {
  const month = getCurrentMonth();

  const usage = await prisma.usage.upsert({
    where: {
      shop_month: {
        shop,
        month,
      },
    },
    create: {
      shop,
      month,
      imagesUsed: 0,
    },
    update: {},
  });

  return usage;
}

/**
 * Increment usage count for a shop
 */
export async function incrementUsage(shop, count = 1) {
  const month = getCurrentMonth();

  const usage = await prisma.usage.upsert({
    where: {
      shop_month: {
        shop,
        month,
      },
    },
    create: {
      shop,
      month,
      imagesUsed: count,
    },
    update: {
      imagesUsed: {
        increment: count,
      },
    },
  });

  return usage;
}

/**
 * Check if shop has reached their plan limit
 */
export async function checkUsageLimit(shop, plan) {
  if (!plan || !PLAN_LIMITS[plan]) {
    return { allowed: false, usage: null, limit: 0, remaining: 0 };
  }

  const usage = await getOrCreateUsage(shop);
  const limit = PLAN_LIMITS[plan].images;
  const remaining = Math.max(0, limit - usage.imagesUsed);

  return {
    allowed: usage.imagesUsed < limit,
    usage: usage.imagesUsed,
    limit,
    remaining,
  };
}

/**
 * Get usage statistics for a shop
 */
export async function getUsageStats(shop) {
  // Get current month usage
  const currentUsage = await getOrCreateUsage(shop);

  // Get previous months usage (last 6 months)
  const sixMonthsAgo = new Date();
  sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);

  const historicalUsage = await prisma.usage.findMany({
    where: {
      shop,
      createdAt: {
        gte: sixMonthsAgo,
      },
    },
    orderBy: {
      month: "desc",
    },
  });

  return {
    current: currentUsage,
    history: historicalUsage,
  };
}

/**
 * Reset usage for a new billing cycle (if needed)
 */
export async function resetMonthlyUsage(shop) {
  // Check if we need to create a new month's record
  const usage = await getOrCreateUsage(shop);

  // The upsert in getOrCreateUsage handles the reset automatically
  // by creating a new record for the new month
  return usage;
}
