import { Router } from 'express';
import { IntroduceBodySchema } from '@lexi/shared';
import { parse } from '../lib/validate.js';
import { getToday, introduceNewWords } from '../services/sessionService.js';

export const sessionRouter = Router();

sessionRouter.get('/today', async (_req, res) => {
  res.json(await getToday());
});

sessionRouter.post('/introduce', async (req, res) => {
  res.json(await introduceNewWords(parse(IntroduceBodySchema, req.body)));
});
