# Architecture and model behavior

```mermaid
flowchart TD
    S[Demo clothing store] --> A{Analytics opt-in}
    A -->|No| P[Private shopping only]
    A -->|Yes| L[Browser event history and active time]
    L --> E[Score evidence and rank permitted channels]
    E -->|No eligible channel or already purchased| H[Hold]
    E -->|Eligible abandoned cart| R[Founder review]
    R -->|Request draft| C[Worker checks compact session summary]
    C -->|Allowed| M[MiniLM ranks candidate messages in browser]
    M --> R
    R -->|Dismiss| D[Stop]
    R -->|Approve edited preview| W[Worker rechecks eligibility and length]
    W -->|Rejected| R
    W -->|Accepted with receipt| O[Local preview outbox]
    O --> B[Simulated checkout return]
    B --> V[Recovery metrics and CSV export]
```

| Component | Responsibility |
| --- | --- |
| [Storefront](../src/Store.jsx) | Records opted-in events and active product time. Hidden tabs, long pauses and idle time beyond 30 seconds are excluded from the timer. |
| [Decision engine](../src/engine.js) | Ranks size-guide, shipping, returns and comparison signals. Active time selects the featured item among products still in the cart. |
| [Browser model](../src/browserDraft.js) | Embeds the session description and compatible candidate descriptions. Cosine similarity ranks candidates and compares a neutral alternative. The app assembles the product name and channel-specific wording. |
| [Review API](../worker.js) and [shared checks](../src/review.js) | A stateless Cloudflare Worker validates a bounded summary and recomputes the recommendation. It checks again on approval. Invalid requests or failed checks cannot produce an approval through the UI. |
| [Dashboard](../src/main.jsx) and [charts](../src/Charts.jsx) | Show raw evidence, review controls, synthetic history, timing and attributed recovery. Data is isolated to the current browser and origin. |

**Channel ranking.** Only opted-in channels are candidates. For the three fictional profiles, the score is `(clicks + 2 × orders) / (sends + 4) + 0.02 × open rate`. SMS has no open count. The small open-rate weight limits the influence of automated email opens. Email wins ties when both channels are permitted. These scores rank channels. They do not estimate the probability of a purchase.

**API contract.** `GET /api/health` returns the service and delivery mode. Same-origin `POST /api/review` accepts JSON with action `check` or `approve`, the summary, channel and character count. The 2 KiB limit bounds input. Status 200 includes the decision and request receipt. Status 409 indicates an ineligible action. The Worker keeps no application database. Its receipt records a successful check against client-provided facts. It cannot verify real-world consent or prevent replay across devices.

## Time-Saved Report

The task is preparing one eligible, abandoned cart for a founder's decision. These are **planning estimates**, including human review. We have tested the workflow with automation and have not measured a cohort of founders.

| Work per eligible cart | Manual estimate | Assisted estimate |
| --- | ---: | ---: |
| Gather product, checkout and browsing evidence | 60 s | 15 s |
| Check consent and compare channel history | 30 s | 10 s |
| Prepare the message, including model wait time | 60 s | 10 s |
| Read, correct and approve | 30 s | 25 s |
| **Total** | **180 s** | **60 s** |

Estimated saving is **2 minutes per cart**, or **40 minutes across 20 carts**. The estimate assumes a warmed model and comparable carts. If a review takes 90 seconds instead, 20 carts save 30 minutes. Initial model download, interruptions, complex cases and repeat visits can reduce savings.

To measure this yourself, time the manual task on equivalent fictional carts. Alternate manual and assisted runs and count factual or consent mistakes. Open **Demo guide** to enter your measured manual baseline and compare it with recorded review durations. The timer runs from opening a review to a successful approval, including inference and server wait time. Reopening a review counts only the final visit. Dismissals are excluded. Scripted test timings do not establish human productivity.

## Human Judgment

The [video walkthrough](https://www.youtube.com/watch?v=bnlf5RpVb38&t=76s) shows the founder comparing alternatives, editing a message and approving a preview between 1:16 and 1:33.

The agent proposes a likely explanation, a channel and text. The founder can inspect competing evidence, switch to an allowed channel, choose a neutral message, rewrite the draft or decline outreach. For example, a shopper looking up dimensions may simply be checking a familiar size. A single visit does not establish confusion or price sensitivity. The founder decides whether any contact is appropriate. The demo has no automatic send or discount action.

## AI Disclosure Statement

One hosted review with one draft and one approval uses **one local inference batch, two rule checks and zero paid AI calls**. Visitors can run the [public demo](https://intentiq-recovery.penguinpecker1.workers.dev/) without an account, payment or API key.

| Model or tool | Role and access | Usage per run |
| --- | --- | --- |
| [Sentence Transformers all-MiniLM-L6-v2](https://huggingface.co/Xenova/all-MiniLM-L6-v2) with Microsoft ONNX Runtime Web | Hosted demo. Xenova’s quantized ONNX version from Hugging Face runs in the browser with WebAssembly. The model uses open weights under Apache 2.0. No paid inference API, subscription or credits. | One batch per **Draft with AI** click. Three or four short sequences capped at 96 tokens each. Zero generative calls. |
| [Alibaba Qwen3-4B](https://huggingface.co/Qwen/Qwen3-4B-GGUF) with llama.cpp | Optional localhost path. Open-weight Q4_K_M model generates a proposed explanation and copy locally. | Zero calls in the hosted demo. One invocation per local draft, roughly 250–400 input tokens and at most 200 output tokens. |
| Cloudflare Workers and static assets | Host the UI, model files and deterministic review API. No Workers AI binding. | One rule check per requested draft and one per approval. Zero inference calls. |
| OpenAI Codex | Paid development access for planning, implementation, testing, documentation and video scripting. | Zero calls from the product. Running IntentIQ requires no Codex access. |
| PenguinFace and Alibaba Qwen3-TTS | Local video production with an enrolled presenter and open-weight speech synthesis. | Zero calls from the product. |
| Meta wav2vec 2.0 and HuBERT, OpenAI Whisper, local motion models and Google MediaPipe | Local speech alignment, presenter animation, transcription and timing checks. Browser captures were edited to the narration. | Zero calls from the product. |

The hosted model retrieves from a finite library. It does not write free-form text. The editable starter template is available before inference. A model error leaves the starter template available and reports the failure. The local Qwen path has output checks, but human verification remains necessary. Repeated clicks each run inference again.

Dependencies include React, Vite, Recharts, DM Sans, Phosphor, ONNX Runtime Web and the model files. See [dependency versions](../package-lock.json), [model attribution](../public/model/NOTICE.txt) and [catalog photography](catalog.md). The PenguinFace renderer and presenter profile are separate from the application.

## Responsible AI

- **Data and privacy.** The demo uses fictional profiles and catalog data. With permission, the app stores activity and drafts in localStorage. It sends the Worker a profile category, consent flags, event counts, viewed catalog IDs, selected garment sizes, checkout state, channel and message length. Names, raw timelines, contact details and message content are excluded from hosted review requests. The hosting provider handles network metadata. The optional localhost model receives a product identifier, message focus, channel and event counts.
- **Bias and uncertainty.** Time on a page can reflect interruptions, slow reading or accessibility needs. Selected sizes describe garments. They do not establish a person's body type or identity. The English library, limited catalog and three synthetic histories may fit other stores poorly.
- **Failures.** Missing permission, an empty cart, a completed purchase or a recent-contact flag suppresses outreach. If the approval service fails, the draft stays open. Recheck the facts before retrying. A cached browser with limited storage, blocked WebAssembly or a slow network may need the manual template.
- **Limits.** A purchase after an approved preview counts as attributed recovery, even if it would have happened anyway. No incremental lift is claimed. No live payment, SMS or email service is connected. This demo has no shared merchant account, durable consent ledger, cross-device frequency limit or external store integration. A production system would need authenticated merchant and order events, verified consent, opt-outs, retention rules and idempotent dispatch.
