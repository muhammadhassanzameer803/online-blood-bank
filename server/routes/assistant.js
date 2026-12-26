/** The helper: fills in a request from plain words, and answers questions about donating. */
const express = require('express');
const v = require('../validate');
const { wrap } = require('../auth');
const assistant = require('../assistant');

module.exports = (limits) => {
  const router = express.Router();

  router.post('/assistant/request', limits.assistant, wrap(async ({ body }, res) => {
    res.json(await assistant.understandRequest(v.text(body, 'text', 'Description', { min: 3, max: 1000 })));
  }));

  router.post('/assistant/ask', limits.assistant, wrap(async ({ body }, res) => {
    const question = v.text(body, 'question', 'Question', { max: 500 });
    const history = (Array.isArray(body.history) ? body.history.slice(-6) : [])
      .map((turn) => ({ role: v.oneOf(turn || {}, 'role', 'valid role', ['user', 'assistant']), text: v.text(turn, 'text', 'Message', { max: 2000 }) }));
    while (history[0]?.role === 'assistant') history.shift();
    res.json(await assistant.answer(question, history));
  }));

  return router;
};
