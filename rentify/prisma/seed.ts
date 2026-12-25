
import { prisma } from "../src/lib/prisma";

const plans = [
  {
    name: "Tenant Monthly",
    slug: "tenant-monthly",
    role: "TENANT" as const,
    interval: "MONTHLY" as const,
    amountPaise: 9900,
    durationDays: 30,
    displayOrder: 1,
    features: [
      "Unlimited property browsing",
      "Unlimited property comparisons",
      "Unlimited favorites",
      "Priority property recommendations",
      "Premium tenant support",
      "Exclusive property access",
    ],
  },
  {
    name: "Tenant Quarterly",
    slug: "tenant-quarterly",
    role: "TENANT" as const,
    interval: "QUARTERLY" as const,
    amountPaise: 26700,
    durationDays: 90,
    displayOrder: 2,
    features: [
      "Unlimited property browsing",
      "Unlimited property comparisons",
      "Unlimited favorites",
      "Priority property recommendations",
      "Premium tenant support",
      "Exclusive property access",
    ],
  },
  {
    name: "Tenant Half-Yearly",
    slug: "tenant-half-yearly",
    role: "TENANT" as const,
    interval: "HALF_YEARLY" as const,
    amountPaise: 47500,
    durationDays: 180,
    displayOrder: 3,
    features: [
      "Unlimited property browsing",
      "Unlimited property comparisons",
      "Unlimited favorites",
      "Priority property recommendations",
      "Premium tenant support",
      "Exclusive property access",
    ],
  },
  {
    name: "Tenant Yearly",
    slug: "tenant-yearly",
    role: "TENANT" as const,
    interval: "YEARLY" as const,
    amountPaise: 89900,
    durationDays: 365,
    displayOrder: 4,
    features: [
      "Unlimited property browsing",
      "Unlimited property comparisons",
      "Unlimited favorites",
      "Priority property recommendations",
      "Premium tenant support",
      "Exclusive property access",
    ],
  },
  {
    name: "Owner Monthly",
    slug: "owner-monthly",
    role: "OWNER" as const,
    interval: "MONTHLY" as const,
    amountPaise: 29900,
    durationDays: 30,
    displayOrder: 5,
    features: [
      "Unlimited active property listings",
      "Featured property listings",
      "Priority listing visibility",
      "Advanced property analytics",
      "Premium owner support",
      "Lead management insights",
    ],
  },
  {
    name: "Owner Quarterly",
    slug: "owner-quarterly",
    role: "OWNER" as const,
    interval: "QUARTERLY" as const,
    amountPaise: 80700,
    durationDays: 90,
    displayOrder: 6,
    features: [
      "Unlimited active property listings",
      "Featured property listings",
      "Priority listing visibility",
      "Advanced property analytics",
      "Premium owner support",
      "Lead management insights",
    ],
  },
  {
    name: "Owner Half-Yearly",
    slug: "owner-half-yearly",
    role: "OWNER" as const,
    interval: "HALF_YEARLY" as const,
    amountPaise: 143500,
    durationDays: 180,
    displayOrder: 7,
    features: [
      "Unlimited active property listings",
      "Featured property listings",
      "Priority listing visibility",
      "Advanced property analytics",
      "Premium owner support",
      "Lead management insights",
    ],
  },
  {
    name: "Owner Yearly",
    slug: "owner-yearly",
    role: "OWNER" as const,
    interval: "YEARLY" as const,
    amountPaise: 269900,
    durationDays: 365,
    displayOrder: 8,
    features: [
      "Unlimited active property listings",
      "Featured property listings",
      "Priority listing visibility",
      "Advanced property analytics",
      "Premium owner support",
      "Lead management insights",
    ],
  },
];

async function main() {
  console.log("Starting Rentify Premium Plan seeding...");

  for (const plan of plans) {
    await prisma.subscriptionPlan.upsert({
      where: {
        slug: plan.slug,
      },
      update: {
        name: plan.name,
        role: plan.role,
        interval: plan.interval,
        amountPaise: plan.amountPaise,
        currency: "INR",
        durationDays: plan.durationDays,
        features: plan.features,
        isActive: true,
        displayOrder: plan.displayOrder,
      },
      create: {
        ...plan,
        currency: "INR",
        isActive: true,
      },
    });

    console.log(`Seeded: ${plan.name}`);
  }

  console.log("All 8 Premium Plans seeded successfully!");
}

main()
  .catch((error) => {
    console.error("Premium Plan seeding failed:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
