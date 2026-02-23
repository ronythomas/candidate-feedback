import express from 'express';
import { coerceToFivePoints, localSummarize } from './summarizer.js';
import { callHuggingFace } from './hfClient.js';

const app = express();
const PORT = parseInt(process.env.PORT ?? '3001', 10);
const HF_TOKEN = process.env.HF_TOKEN || '';

app.use(express.json({ limit: '100kb' }));

// ── Health check ──────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, hfConfigured: Boolean(HF_TOKEN) });
});

// ── POST /api/summarize ───────────────────────────────────────────────────────
app.post('/api/summarize', async (req, res) => {
  const { jobDescription } = req.body ?? {};

  // Validation
  if (!jobDescription || typeof jobDescription !== 'string' || !jobDescription.trim()) {
    return res.status(400).json({ error: 'jobDescription must be a non-empty string.' });
  }
  if (jobDescription.length > 20_000) {
    return res
      .status(400)
      .json({ error: 'jobDescription exceeds the 20 000-character limit.' });
  }

  console.log(`[summarize] received ${jobDescription.length} chars`);

  let points;
  let fallbackReason = null;

  if (HF_TOKEN) {
    try {
      console.log('[summarize] calling Hugging Face API');
      const summary = await callHuggingFace(jobDescription, HF_TOKEN);
      console.log(`[summarize] HF returned ${summary.length} chars`);
      points = coerceToFivePoints(summary);
    } catch (err) {
      console.error('[summarize] HF API failed, using local fallback:', err.message);
      points = localSummarize(jobDescription);
      fallbackReason = 'api_error';
    }
  } else {
    console.log('[summarize] no HF_TOKEN, using local summarizer');
    points = localSummarize(jobDescription);
    fallbackReason = 'no_token';
  }

  // Sanity-check: always return exactly five strings
  if (!Array.isArray(points) || points.length !== 5) {
    console.error('[summarize] unexpected points length, using defaults');
    points = localSummarize(jobDescription);
    fallbackReason = fallbackReason ?? 'internal_error';
  }

  return res.json({ points, fallbackReason });
});

// ── 404 catch-all ─────────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ error: 'Not found.' });
});

// ── Global error handler ──────────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error('[error]', err);
  res.status(500).json({ error: 'Internal server error.' });
});

app.listen(PORT, () => {
  console.log(`[server] listening on port ${PORT}`);
  console.log(`[server] HF_TOKEN ${HF_TOKEN ? 'configured' : 'NOT set — using local summarizer'}`);
});
