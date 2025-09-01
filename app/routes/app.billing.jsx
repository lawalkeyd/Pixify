import { json } from "@remix-run/node";
import { useLoaderData } from "@remix-run/react";
import {
  Page,
  Layout,
  Card,
  Text,
  BlockStack,
  InlineGrid,
  Button,
  ProgressBar,
  Badge,
  DataTable,
  EmptyState,
} from "@shopify/polaris";
import {
  authenticate,
  STARTER_PLAN,
  GROWTH_PLAN,
  SCALE_PLAN,
  PLAN_LIMITS,
} from "../shopify.server";
import { getUsageStats } from "../billing.server";

export const loader = async ({ request }) => {
  const { session, billing } = await authenticate.admin(request);
  const { shop } = session;

  // Get current billing status
  const { hasActivePayment, appSubscriptions } = await billing.check();

  // Get usage statistics
  const usageStats = await getUsageStats(shop);

  // Determine current plan from active subscription
  let currentPlan = null;
  let planDetails = null;

  if (hasActivePayment && appSubscriptions.length > 0) {
    const activeSub = appSubscriptions[0];
    // Match the subscription name to our plan names
    if (activeSub.name === STARTER_PLAN) {
      currentPlan = STARTER_PLAN;
      planDetails = PLAN_LIMITS[STARTER_PLAN];
    } else if (activeSub.name === GROWTH_PLAN) {
      currentPlan = GROWTH_PLAN;
      planDetails = PLAN_LIMITS[GROWTH_PLAN];
    } else if (activeSub.name === SCALE_PLAN) {
      currentPlan = SCALE_PLAN;
      planDetails = PLAN_LIMITS[SCALE_PLAN];
    }
  }

  // Calculate usage percentage
  const usagePercentage = planDetails
    ? (usageStats.current.imagesUsed / planDetails.images) * 100
    : 0;

  // Format historical data for table
  const historicalData = usageStats.history.map((record) => [
    record.month,
    record.imagesUsed.toString(),
    new Date(record.createdAt).toLocaleDateString(),
  ]);

  // Generate the pricing plans URL
  const pricingPlansUrl = `shopify:admin/charges/pixify-6/pricing_plans`;

  return json({
    shop,
    currentPlan,
    planDetails,
    hasActivePayment,
    usageStats,
    usagePercentage,
    historicalData,
    pricingPlansUrl,
  });
};

export default function Billing() {
  const {
    currentPlan,
    planDetails,
    hasActivePayment,
    usageStats,
    usagePercentage,
    historicalData,
    pricingPlansUrl,
  } = useLoaderData();

  return (
    <Page
      title="Billing & Usage"
      subtitle="Manage your subscription and monitor usage"
      primaryAction={
        <Button variant="primary" url={pricingPlansUrl}>
          View Plans
        </Button>
      }
    >
      <Layout>
        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <Text variant="headingMd" as="h2">
                Current Plan
              </Text>

              {hasActivePayment && currentPlan ? (
                <BlockStack gap="300">
                  <InlineGrid columns="1fr auto" alignItems="center">
                    <BlockStack gap="100">
                      <Text variant="headingLg" as="h3">
                        {currentPlan}
                      </Text>
                      <Text tone="subdued">
                        ${planDetails.price}/month • {planDetails.images} images
                      </Text>
                    </BlockStack>
                    <Badge tone="success">Active</Badge>
                  </InlineGrid>

                  <BlockStack gap="200">
                    <InlineGrid columns="1fr auto" alignItems="center">
                      <Text>Monthly Image Usage</Text>
                      <Text tone="subdued">
                        {usageStats.current.imagesUsed} / {planDetails.images}
                      </Text>
                    </InlineGrid>
                    <ProgressBar
                      progress={usagePercentage}
                      tone={
                        usagePercentage > 90
                          ? "critical"
                          : usagePercentage > 75
                            ? "warning"
                            : "success"
                      }
                    />
                    {usagePercentage > 90 && (
                      <Badge tone="warning">
                        {100 - Math.round(usagePercentage)}% remaining
                      </Badge>
                    )}
                  </BlockStack>
                </BlockStack>
              ) : (
                <EmptyState
                  heading="No Active Plan"
                  action={{
                    content: "View Available Plans",
                    url: pricingPlansUrl,
                    external: true,
                  }}
                  image="https://cdn.shopify.com/s/files/1/0262/4071/2726/files/emptystate-files.png"
                >
                  <p>
                    Select a plan to start generating AI images for your
                    products.
                  </p>
                </EmptyState>
              )}
            </BlockStack>
          </Card>
        </Layout.Section>

        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <Text variant="headingMd" as="h2">
                Usage History
              </Text>

              {historicalData.length > 0 ? (
                <DataTable
                  columnContentTypes={["text", "numeric", "text"]}
                  headings={["Month", "Images Generated", "Date"]}
                  rows={historicalData}
                />
              ) : (
                <Text tone="subdued">No usage history available yet.</Text>
              )}
            </BlockStack>
          </Card>
        </Layout.Section>

        <Layout.Section>
          <Card>
            <BlockStack gap="400">
              <Text variant="headingMd" as="h2">
                Plan Features
              </Text>

              <BlockStack gap="200">
                <InlineGrid columns="3" gap="400">
                  <BlockStack gap="200">
                    <Text variant="headingSm" fontWeight="semibold">
                      Starter Plan
                    </Text>
                    <Text tone="subdued">$19/month</Text>
                    <Text>• 100 images per month</Text>
                    <Text>• Basic prompts</Text>
                    <Text>• Standard resolution</Text>
                  </BlockStack>

                  <BlockStack gap="200">
                    <Text variant="headingSm" fontWeight="semibold">
                      Growth Plan
                    </Text>
                    <Text tone="subdued">$49/month</Text>
                    <Text>• 500 images per month</Text>
                    <Text>• Advanced prompts</Text>
                    <Text>• High resolution</Text>
                    <Text>• Bulk operations</Text>
                  </BlockStack>

                  <BlockStack gap="200">
                    <Text variant="headingSm" fontWeight="semibold">
                      Scale Plan
                    </Text>
                    <Text tone="subdued">$99/month</Text>
                    <Text>• 2000 images per month</Text>
                    <Text>• Advanced prompts</Text>
                    <Text>• Ultra-high resolution</Text>
                    <Text>• Bulk operations</Text>
                    <Text>• API access</Text>
                  </BlockStack>
                </InlineGrid>
              </BlockStack>

              <Button url={pricingPlansUrl}>Compare All Plans</Button>
            </BlockStack>
          </Card>
        </Layout.Section>
      </Layout>
    </Page>
  );
}
