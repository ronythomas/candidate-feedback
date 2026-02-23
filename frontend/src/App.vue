<template>
  <div class="page">
    <header class="header">
      <h1 class="title">Job Description Summarizer</h1>
      <p class="subtitle">Paste any job description and get five key points instantly.</p>
    </header>

    <main class="main">
      <!-- Input section -->
      <section class="section">
        <label class="label" for="jd-input">Job Description</label>
        <textarea
          id="jd-input"
          v-model="jobDescription"
          class="textarea"
          placeholder="Paste the full job description here…"
          spellcheck="true"
          :disabled="loading"
        ></textarea>
        <div class="char-count" :class="{ warn: jobDescription.length > 18000 }">
          {{ jobDescription.length.toLocaleString() }} / 20,000
        </div>

        <div class="actions">
          <button
            class="btn btn-primary"
            :disabled="loading || !jobDescription.trim()"
            @click="summarize"
          >
            <span v-if="loading" class="spinner" aria-hidden="true"></span>
            <span>{{ loading ? 'Summarizing…' : 'Summarize' }}</span>
          </button>
          <button
            class="btn btn-secondary"
            :disabled="loading"
            @click="clear"
          >
            Clear
          </button>
        </div>
      </section>

      <!-- Error message -->
      <div v-if="error" class="error-banner" role="alert">
        <span class="error-icon">&#9888;</span>
        {{ error }}
      </div>

      <!-- Output section -->
      <section v-if="points.length" class="section output-section">
        <div class="output-header">
          <h2 class="output-title">Summary</h2>
          <div v-if="fallbackReason" class="fallback-notice" role="status">
            <span class="notice-icon">&#8505;</span>
            <span v-if="fallbackReason === 'no_token'">
              Local mode active &mdash; no AI token configured. Points are extracted
              heuristically from the text.
            </span>
            <span v-else-if="fallbackReason === 'api_error'">
              AI API unavailable &mdash; using local heuristic summarization.
            </span>
          </div>
        </div>

        <div class="points">
          <div
            v-for="(point, i) in points"
            :key="i"
            class="point"
          >
            <span class="point-bullet">{{ i + 1 }}</span>
            <span class="point-text">{{ point }}</span>
          </div>
        </div>
      </section>
    </main>
  </div>
</template>

<script setup>
import { ref } from 'vue';

const jobDescription = ref('');
const loading = ref(false);
const error = ref('');
const points = ref([]);
const fallbackReason = ref(null);

async function summarize() {
  if (!jobDescription.value.trim()) return;

  error.value = '';
  points.value = [];
  fallbackReason.value = null;
  loading.value = true;

  try {
    const res = await fetch('/api/summarize', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ jobDescription: jobDescription.value }),
    });

    const data = await res.json();

    if (!res.ok) {
      error.value = data.error ?? 'Something went wrong. Please try again.';
      return;
    }

    points.value = data.points;
    fallbackReason.value = data.fallbackReason ?? null;
  } catch {
    error.value = 'Network error — could not reach the server. Please try again.';
  } finally {
    loading.value = false;
  }
}

function clear() {
  jobDescription.value = '';
  points.value = [];
  error.value = '';
  fallbackReason.value = null;
}
</script>
