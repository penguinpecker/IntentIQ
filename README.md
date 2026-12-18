# IntentIQ

IntentIQ helps online clothing stores decide which abandoned carts deserve a follow-up. It shows what a shopper did, suggests a message and checks which channels the shopper allowed. The store owner can edit the draft, choose a different approach or skip outreach.

[Open the dashboard](https://intentiq-recovery.penguinpecker1.workers.dev/) · [Try the storefront](https://intentiq-recovery.penguinpecker1.workers.dev/#store) · [Watch the 1:59 demo](https://www.youtube.com/watch?v=bnlf5RpVb38) · [Architecture and AI disclosure](docs/architecture.md)

![Recovery dashboard showing attributed revenue, abandonment signals and carts waiting for review](docs/images/dashboard.png)

## Try a cart recovery

Use the same browser for the storefront and dashboard. No account, API key or payment details are required. The demo uses fictional shoppers, simulated orders and a preview-only outbox.

1. Open the [store](https://intentiq-recovery.penguinpecker1.workers.dev/#store), choose **SMS regular** and allow session analytics.
2. Select the **Studio Oversized Tee**. Try **XL**, open the size guide, then choose **XXL** and add the shirt to your bag.
3. At checkout, allow both email and SMS reminders. Select **Leave checkout** to simulate abandonment.
4. Open the newest cart in **Recovery queue**. Select **Journey** to see the size changes. Under **Review**, expand **Consent & engagement history** to see why SMS ranks ahead of email.
5. Choose **Draft with AI**. Compare the sizing suggestion with **Neutral reminder**. Changing the focus or channel replaces the text, so make your edits last.
6. Select **Approve preview** to save the message to **Outbox**. Open the saved checkout and finish the demo order. The dashboard credits ₹1,499 in merchandise value, excluding shipping.

Try leaving both reminder boxes unchecked on a second run. The cart appears as **Held** under **Shopper sessions**. Choosing **Browse privately** creates no shopper record.

| Inspect the shopper journey | Review the proposed message |
| --- | --- |
| ![Product views, size changes and active time](docs/images/journey.png) | ![Channel history, MiniLM assessment and editable draft](docs/images/draft.png) |

## How it works

- **Evidence.** The storefront tracks opted-in activity, including size-guide visits, delivery checks and product comparisons. Active time helps choose the featured item in a multi-item cart. The owner can inspect the underlying events before accepting a suggestion.
- **Channel selection.** The decision engine filters out channels without permission, then weighs clicks and orders more heavily than email opens.
- **Message selection.** The hosted app runs MiniLM in the browser through ONNX Runtime Web. It ranks reviewed message options by their similarity to the session evidence. The first draft downloads about 34 MB of model and runtime assets.
- **Approval.** A Cloudflare Worker validates a compact summary before drafting and checks consent and message length again before approval. A successful check returns a receipt. No real email or SMS is sent.

## Run locally

Use Node.js 22.12 or later, npm and a browser with WebAssembly SIMD support. To run the same model and review API as the public site, use the local Cloudflare runtime.

```sh
git clone https://github.com/penguinpecker/IntentIQ.git
cd IntentIQ
npm ci
npm test
npm run build
npx wrangler dev --local --port 8787
```

Open [localhost:8787](http://127.0.0.1:8787). The model weights are included in the repository. The app needs the review API as well as the static files.

### Optional local text generation

For development, `npm run dev` starts Vite at [127.0.0.1:4186](http://127.0.0.1:4186) with a local adapter for the review API. On this port the app uses Qwen3-4B through llama.cpp for free-form drafts. Install `llama-completion` on your PATH and download the [Q4_K_M weights](https://huggingface.co/Qwen/Qwen3-4B-GGUF/blob/main/Qwen3-4B-Q4_K_M.gguf).

```sh
INTENTIQ_MODEL="/absolute/path/to/Qwen3-4B-Q4_K_M.gguf" npm run dev
```

If the local model is missing, the manual template remains editable. Use the local Cloudflare runtime above to try AI-assisted drafting without installing Qwen.

## Tests and deployment

`npm test` runs the decision engine and Worker tests. The [browser verification report](docs/frontend-test.md) covers checkout, channel consent, mobile layout and simulated recovery. To repeat the browser checks with Opera Browser CLI, use a separate profile. These scripts interact with the public demo and change that profile’s sample data.

```sh
opera-browser-cli run < tests/demo.mjs
opera-browser-cli run < tests/email.mjs
opera-browser-cli run < tests/mobile.mjs
```

To deploy your own copy, choose a unique Worker name in [wrangler.jsonc](wrangler.jsonc), authenticate with `npx wrangler login`, then run `npm run deploy`. The deployment includes the frontend, model files and Worker. Check `GET /api/health` on your domain or inspect the [live service response](https://intentiq-recovery.penguinpecker1.workers.dev/api/health).

## Privacy and limits

Shopper history, drafts and receipts stay in browser storage. The hosted review API receives selected sizes, catalog IDs, event counts, consent flags, fictional engagement profile, checkout state, channel and message length. It receives no names, contact details or message text. **Reset demo** clears local changes.

The Worker checks client-supplied data. Connecting a real store would require authentication, verified consent and order records, opt-out handling and safeguards against duplicate sends. A purchase after an approved preview counts as attributed recovery. This metric alone cannot establish whether a reminder caused the purchase.

## Documentation

- [Architecture diagram and decision rules](docs/architecture.md)
- [AI Disclosure Statement](docs/architecture.md#ai-disclosure-statement) · [Time-Saved Report](docs/architecture.md#time-saved-report)
- [Human Judgment](docs/architecture.md#human-judgment) · [Responsible AI](docs/architecture.md#responsible-ai)
- [Model attribution and licenses](public/model/NOTICE.txt)
- [Catalog photography](docs/catalog.md)
- [End-to-end test results](docs/frontend-test.md)
