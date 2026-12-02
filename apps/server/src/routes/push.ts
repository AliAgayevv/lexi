import { Router } from 'express';
import { ERROR_CODES, PushSubscribeBodySchema, PushUnsubscribeBodySchema } from '@lexi/shared';
import { AppError } from '../lib/errors.js';
import { parse } from '../lib/validate.js';
import { pushConfigured, subscribe, unsubscribe } from '../services/pushService.js';

export const pushRouter = Router();

pushRouter.post('/subscribe', async (req, res) => {
  if (!pushConfigured) {
    throw new AppError(
      503,
      ERROR_CODES.PUSH_NOT_CONFIGURED,
      'Push notifications are not configured on the server',
    );
  }
  await subscribe(parse(PushSubscribeBodySchema, req.body));
  res.status(204).end();
});

pushRouter.post('/unsubscribe', async (req, res) => {
  await unsubscribe(parse(PushUnsubscribeBodySchema, req.body).endpoint);
  res.status(204).end();
});
