/**
 * Hugging Face Inference API client.
 *
 * Uses facebook/bart-large-cnn — a reliable, free summarization model.
 * The job description is truncated to ~3 000 chars to stay within
 * BART's token budget; the backend coercion layer handles splitting
 * the summary into exactly five points.
 */

const HF_API_URL =
  'https://api-inference.huggingface.co/models/facebook/bart-large-cnn';

const INPUT_CHAR_LIMIT = 3000;

/**
 * Calls the HF Inference API and returns the raw summary string.
 * Throws on non-OK HTTP status or missing response shape.
 *
 * @param {string} jobDescription
 * @param {string} token  HF bearer token
 * @returns {Promise<string>}
 */
export async function callHuggingFace(jobDescription, token) {
  const input = jobDescription.slice(0, INPUT_CHAR_LIMIT);

  const response = await fetch(HF_API_URL, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      inputs: input,
      parameters: {
        max_length: 512,
        min_length: 80,
        do_sample: false,
      },
      options: {
        wait_for_model: true, // avoid 503 "model loading" errors
      },
    }),
  });

  if (!response.ok) {
    const body = await response.text().catch(() => '');
    throw new Error(`HF API responded ${response.status}: ${body.slice(0, 200)}`);
  }

  const data = await response.json();

  // HF summarization models return [{ summary_text: "..." }]
  if (!Array.isArray(data) || !data[0]?.summary_text) {
    throw new Error(`Unexpected HF response shape: ${JSON.stringify(data).slice(0, 200)}`);
  }

  return data[0].summary_text;
}
