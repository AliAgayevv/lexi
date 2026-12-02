import { WebPushError, sendNotification, setVapidDetails } from 'web-push';
import type { PushPayload, PushSubscribeBody } from '@lexi/shared';
import { env } from '../config/env.js';
import { logger } from '../lib/logger.js';
import { prisma } from '../lib/prisma.js';

export const pushConfigured = Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY);

if (env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY) {
  setVapidDetails(env.VAPID_SUBJECT, env.VAPID_PUBLIC_KEY, env.VAPID_PRIVATE_KEY);
}

export async function subscribe(body: PushSubscribeBody): Promise<void> {
  await prisma.pushSubscription.upsert({
    where: { endpoint: body.endpoint },
    update: { p256dh: body.keys.p256dh, auth: body.keys.auth },
    create: { endpoint: body.endpoint, p256dh: body.keys.p256dh, auth: body.keys.auth },
  });
}

export async function unsubscribe(endpoint: string): Promise<void> {
  await prisma.pushSubscription.deleteMany({ where: { endpoint } });
}

export function subscriptionCount(): Promise<number> {
  return prisma.pushSubscription.count();
}

/**
 * Sends a payload to every subscription. Subscriptions the push service reports as gone
 * (HTTP 404/410) are deleted. Returns how many deliveries succeeded.
 */
export async function sendToAll(payload: PushPayload): Promise<number> {
  if (!pushConfigured) return 0;
  const subs = await prisma.pushSubscription.findMany();
  const results = await Promise.allSettled(
    subs.map((s) =>
      sendNotification(
        { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
        JSON.stringify(payload),
        {
          TTL: 60 * 60,
          urgency: 'normal',
          topic: 'lexi-quiz',
        },
      ),
    ),
  );
  let delivered = 0;
  await Promise.all(
    results.map(async (result, i) => {
      const sub = subs[i];
      if (!sub) return;
      if (result.status === 'fulfilled') {
        delivered += 1;
        return;
      }
      const err: unknown = result.reason;
      if (err instanceof WebPushError && (err.statusCode === 404 || err.statusCode === 410)) {
        await prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => undefined);
        logger.info({ endpoint: sub.endpoint.slice(0, 60) }, 'Removed expired push subscription');
      } else {
        logger.warn({ err }, 'Push delivery failed');
      }
    }),
  );
  return delivered;
}
