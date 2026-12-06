import { Router } from 'express';
import { IntroduceBodySchema, NewWordSuggestionActionBodySchema } from '@lexi/shared';
import { parse } from '../lib/validate.js';
import { getPracticeWords, getToday, introduceNewWords } from '../services/sessionService.js';
import { actOnNewWordSuggestion } from '../services/statsService.js';

export const sessionRouter = Router();

sessionRouter.get('/today', async (_req, res) => {
  res.json(await getToday());
});

sessionRouter.get('/practice', async (_req, res) => {
  res.json(await getPracticeWords());
});

sessionRouter.post('/introduce', async (req, res) => {
  res.json(await introduceNewWords(parse(IntroduceBodySchema, req.body)));
});

sessionRouter.post('/new-word-suggestion', async (req, res) => {
  res.json(await actOnNewWordSuggestion(parse(NewWordSuggestionActionBodySchema, req.body)));
});
