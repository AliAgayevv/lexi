import { Router } from 'express';
import { SentenceFeedbackBodySchema } from '@lexi/shared';
import { parse } from '../lib/validate.js';
import { sentenceFeedback } from '../services/sentenceService.js';

export const aiRouter = Router();

aiRouter.post('/sentence-feedback', async (req, res) => {
  res.json(await sentenceFeedback(parse(SentenceFeedbackBodySchema, req.body)));
});
