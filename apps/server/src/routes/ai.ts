import { Router } from 'express';
import { SentenceFeedbackBodySchema, WordSuggestBodySchema } from '@lexi/shared';
import { parse } from '../lib/validate.js';
import { sentenceFeedback } from '../services/sentenceService.js';
import { suggestWords } from '../services/suggestService.js';

export const aiRouter = Router();

aiRouter.post('/sentence-feedback', async (req, res) => {
  res.json(await sentenceFeedback(parse(SentenceFeedbackBodySchema, req.body)));
});

aiRouter.post('/word-suggest', async (req, res) => {
  res.json(await suggestWords(parse(WordSuggestBodySchema, req.body).terms));
});
