import { Router } from 'express';
import {
  BulkCreateBodySchema,
  BulkDuplicateCheckBodySchema,
  CreateEncounterBodySchema,
  CreateWordBodySchema,
  DuplicateCheckQuerySchema,
  IdParamSchema,
  UpdateWordBodySchema,
  WordListQuerySchema,
  type WordListResponse,
  type WordResponse,
} from '@lexi/shared';
import { parse } from '../lib/validate.js';
import { listEncounters, logWildEncounter } from '../services/encounterService.js';
import * as words from '../services/wordService.js';

export const wordsRouter = Router();

wordsRouter.get('/', async (req, res) => {
  const query = parse(WordListQuerySchema, req.query);
  const body: WordListResponse = {
    words: await words.listWords(query),
    counts: await words.getCounts(),
  };
  res.json(body);
});

wordsRouter.get('/check', async (req, res) => {
  const { term } = parse(DuplicateCheckQuerySchema, req.query);
  res.json(await words.findDuplicates(term));
});

wordsRouter.get('/source-titles', async (_req, res) => {
  res.json(await words.sourceTitles());
});

wordsRouter.post('/check-bulk', async (req, res) => {
  const { terms } = parse(BulkDuplicateCheckBodySchema, req.body);
  res.json(await words.findDuplicatesBulk(terms));
});

wordsRouter.post('/', async (req, res) => {
  const { allowDuplicate, ...input } = parse(CreateWordBodySchema, req.body);
  const body: WordResponse = {
    word: words.toWordDto(await words.createWord(input, allowDuplicate)),
  };
  res.status(201).json(body);
});

wordsRouter.post('/bulk', async (req, res) => {
  const input = parse(BulkCreateBodySchema, req.body);
  res.status(201).json(await words.bulkCreate(input.words, input.allowDuplicates));
});

wordsRouter.get('/:id', async (req, res) => {
  const { id } = parse(IdParamSchema, req.params);
  const body: WordResponse = { word: words.toWordDto(await words.getWord(id)) };
  res.json(body);
});

wordsRouter.patch('/:id', async (req, res) => {
  const { id } = parse(IdParamSchema, req.params);
  const patch = parse(UpdateWordBodySchema, req.body);
  const body: WordResponse = { word: words.toWordDto(await words.updateWord(id, patch)) };
  res.json(body);
});

wordsRouter.get('/:id/encounters', async (req, res) => {
  const { id } = parse(IdParamSchema, req.params);
  res.json(await listEncounters(id));
});

wordsRouter.post('/:id/encounters', async (req, res) => {
  const { id } = parse(IdParamSchema, req.params);
  res.status(201).json(await logWildEncounter(id, parse(CreateEncounterBodySchema, req.body)));
});

wordsRouter.post('/:id/leech/snooze', async (req, res) => {
  const { id } = parse(IdParamSchema, req.params);
  const body: WordResponse = { word: words.toWordDto(await words.snoozeLeech(id)) };
  res.json(body);
});

wordsRouter.delete('/:id', async (req, res) => {
  const { id } = parse(IdParamSchema, req.params);
  await words.deleteWord(id);
  res.status(204).end();
});

wordsRouter.post('/:id/requeue', async (req, res) => {
  const { id } = parse(IdParamSchema, req.params);
  const body: WordResponse = { word: words.toWordDto(await words.requeueWord(id)) };
  res.json(body);
});
