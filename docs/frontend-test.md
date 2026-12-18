# IntentIQ deployment verification

Tested on 18 December 2026 against the [public Cloudflare app](https://intentiq-recovery.penguinpecker1.workers.dev/) and its [review service](https://intentiq-recovery.penguinpecker1.workers.dev/api/health). The deployed version is `d9f79857-b106-4048-a96e-56ad99ee9d2b`.

## Browser results

| Scenario | Observed result |
| --- | --- |
| Private browsing | No shopper record persisted. |
| Analytics allowed, no marketing permission | Cart held outside the approval queue. |
| XL, size guide, XXL | The journey displayed the size changes and active color. The review suggested sizing assistance. |
| Returning SMS shopper | Both channels permitted. The agent recommended SMS. The neutral override removed sizing advice. |
| Browser model | MiniLM selected a fit-check draft and cautioned that checking measurements can be routine. |
| Approve and return | A Worker receipt appeared. The fresh browser capture went from ₹74,250 to ₹75,749. A separate automated run went from ₹75,749 to ₹77,248. Both increased by ₹1,499. |
| Email only | SMS unavailable. The email draft included the ₹99 fee. The edited copy persisted in the outbox and the UI displayed the backend receipt. |
| Phone view | Seven layout checks passed at 390 CSS pixels. Dismissal reduced the queue from 12 to 11 and the record was retained under Dismissed. |

## Service results

The recorded full journey used the live site and received three successful HTTP 200 review responses, two for draft requests and one for approval. Direct checks on the hosted and local APIs returned 200 for an eligible SMS preview and 409 for both an unconsented SMS and a completed order. All ten automated engine and Worker tests passed. The production build succeeded.

Use the README commands to repeat the browser checks. A browser with existing sessions will have a different starting total. The simulated amount is a functional check of attribution. It is not measured business revenue or a productivity benchmark.
