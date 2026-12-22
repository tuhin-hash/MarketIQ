# MarketIQ — AI Marketing Insights

MarketIQ includes a hybrid recommendation engine in [`backend/app/services/ai_insights_service.py`](../backend/app/services/ai_insights_service.py) designed around **factual grounding** and **zero downtime without an LLM**.

## Architecture

1. **Deterministic Statistical Detection (Always Runs First)**
   Queries live PostgreSQL campaign, channel, and daily metric tables to generate structured, evidence-backed insight candidates:
   - **Underperforming Campaigns**: Flags campaigns below `78%` of `target_roas` (`critical` if `ROAS < 1.5x`, else `warning`) with spend, revenue, target ROAS, and CPA evidence.
   - **High-Performing Winners**: Highlights campaigns beating `max(target_roas × 1.25, 3.8x)` for controlled scaling tests.
   - **CTR / Creative Fatigue**: Detects high-impression campaigns (`>= 50k` impressions) with `CTR < 1.25%`.
   - **Cross-Channel Budget Reallocation**: Compares paid platform ROAS shares and proposes a 30-day holdout test shifting marginal spend from lowest- to highest-ROAS paid channels.
   - **Owned-Channel Leverage**: Surfaces compounding ROI contributions from Organic Search and Email Marketing.
   - **Statistical Anomalies**: Converts top z-score spikes/drops (`|z| >= 2.4`) into diagnostic investigation prompts.

2. **Optional Local Ollama Refinement**
   - Probes `OLLAMA_BASE_URL/api/tags` with a 2-second timeout.
   - When `OLLAMA_ENABLED=true`, Ollama is reachable, and a model (default `llama3.2`) is available, MarketIQ sends only pre-computed factual summaries and asks Ollama to polish the `recommendation` text into crisp executive advice in strict JSON format.
   - **Anti-hallucination guardrail**: Ollama is strictly forbidden from altering `evidence`, `summary`, `estimated_budget_delta`, or KPI numbers stored in PostgreSQL.

3. **Graceful Deterministic Fallback**
   - If Ollama is disabled, offline, times out, has no pulled models, or returns malformed JSON, MarketIQ transparently sets `source = "analytics_fallback"` and displays the exact engine status banner in the UI. Every insight card clearly badges whether its narrative came from `Ollama` or `Analytics AI`.

4. **Budget Reallocation Optimizer**
   - Takes active paid campaigns with spend `> $500` and proposes trimming `20%` from below-target campaigns into ROAS-weighted winners.
   - Explicitly labelled as **directional historical estimates** — not guaranteed forecasts.

## Enabling Local Ollama

```bash
# Install Ollama from https://ollama.com, then pull the configured model:
ollama pull llama3.2
ollama serve
```

Verify `.env` contains:

```env
OLLAMA_ENABLED=true
OLLAMA_BASE_URL=http://127.0.0.1:11434
OLLAMA_MODEL=llama3.2
OLLAMA_TIMEOUT_SECONDS=12
```

Click **Regenerate Insights** on the AI Insights page to switch seamlessly into live Ollama mode.
