
import { prisma } from "@/lib/prisma";

export type PremiumRole = "TENANT" | "OWNER";

export const FREE_LIMITS = {
  TENANT: {
    favorites: 10,
    comparisons: 3,
  },
  OWNER: {
    activeListings: 2,
  },
} as const;

export type PremiumAccess = {
  role: PremiumRole;
  isPremium: boolean;
  subscription: null | {
    id: string;
    status: "ACTIVE";
    source: "ADMIN_APPROVAL" | "RAZORPAY";
    startsAt: Date;
    endsAt: Date;
    plan: {
      id: string;
      name: string;
      slug: string;
      interval: string;
      features: unknown;
    };
  };
  freeLimits: typeof FREE_LIMITS.TENANT | typeof FREE_LIMITS.OWNER;
};

export async function getPremiumAccess(
  userId: string,
  role: PremiumRole
): Promise<PremiumAccess> {
  const now = new Date();

  const subscription = await prisma.subscription.findFirst({
    where: {
      userId,
      status: "ACTIVE",
      startsAt: {
        lte: now,
      },
      endsAt: {
        gt: now,
      },
    },
    orderBy: [
      {
        endsAt: "desc",
      },
      {
        createdAt: "desc",
      },
    ],
    select: {
      id: true,
      status: true,
      source: true,
      startsAt: true,
      endsAt: true,
      plan: {
        select: {
          id: true,
          name: true,
          slug: true,
          interval: true,
          features: true,
        },
      },
    },
  });

  if (!subscription || !subscription.startsAt || !subscription.endsAt) {
    return {
      role,
      isPremium: false,
      subscription: null,
      freeLimits: FREE_LIMITS[role],
    };
  }

  return {
    role,
    isPremium: true,
    subscription: {
      id: subscription.id,
      status: "ACTIVE",
      source: subscription.source,
      startsAt: subscription.startsAt,
      endsAt: subscription.endsAt,
      plan: subscription.plan,
    },
    freeLimits: FREE_LIMITS[role],
  };
}
