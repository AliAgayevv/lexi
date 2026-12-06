import { Router } from 'express';
import { IdParamSchema } from '@lexi/shared';
import { parse } from '../lib/validate.js';
import { completeReading, generateReading, getTodayReading } from '../services/readingService.js';

export const readingRouter = Router();

readingRouter.get('/today', async (_req, res) => {
  res.json(await getTodayReading());
});

/** First passage of the day, or "New text". */
readingRouter.post('/today', async (_req, res) => {
  res.status(201).json(await generateReading());
});

readingRouter.post('/:id/complete', async (req, res) => {
  const { id } = parse(IdParamSchema, req.params);
  res.json(await completeReading(id));
});
