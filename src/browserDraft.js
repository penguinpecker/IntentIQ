// No customer identifiers or raw event streams are transmitted to a provider.
// The model only encodes the store's fixed English descriptions and evidence.
import * as ort from "onnxruntime-web/wasm";
import { signals, products, reasons } from "./engine.js";

ort.env.wasm.numThreads = 1;
ort.env.wasm.wasmPaths = "/model/";
let loading;
async function load() {
  const [session, vocab] = await Promise.all([
    ort.InferenceSession.create("/model/minilm.onnx", {
      executionProviders: ["wasm"],
    }),
    fetch("/model/vocab.txt").then((r) => {
      if (!r.ok) throw Error("Vocabulary unavailable");
      return r.text();
    }),
  ]);
  return { session, dict: new Map(vocab.split(/\r?\n/).map((v, i) => [v, i])) };
}
// WordPiece for our closed vocabulary of ASCII evidence sentences.
function tokenize(text, dict) {
  const ids = [101];
  for (const word of text.toLowerCase().match(/[a-z0-9]+|[.,?!-]/g) || []) {
    let start = 0;
    while (start < word.length) {
      let end = word.length,
        token;
      while (end > start) {
        token = dict.get((start ? "##" : "") + word.slice(start, end));
        if (token !== undefined) break;
        end--;
      }
      if (token === undefined) {
        ids.push(100);
        break;
      }
      ids.push(token);
      start = end;
    }
  }
  return [...ids.slice(0, 95), 102];
}
async function encode(texts) {
  loading ??= load().catch((e) => {
    loading = null;
    throw e;
  });
  const { session, dict } = await loading;
  const rows = texts.map((s) => tokenize(s, dict)),
    width = Math.max(...rows.map((r) => r.length));
  const tensor = (fn) =>
    new ort.Tensor(
      "int64",
      BigInt64Array.from(
        rows.flatMap((row) =>
          Array.from({ length: width }, (_, i) => BigInt(fn(row, i))),
        ),
      ),
      [rows.length, width],
    );
  const feed = {
    input_ids: tensor((r, i) => r[i] || 0),
    attention_mask: tensor((r, i) => Number(i < r.length)),
  };
  if (session.inputNames.includes("token_type_ids"))
    feed.token_type_ids = tensor(() => 0);
  const output = await session.run(feed);
  const { data, dims } = output.last_hidden_state;
  const size = dims[2];
  return rows.map((row, n) => {
    const v = new Float32Array(size);
    for (let i = 0; i < row.length; i++) {
      const offset = (n * width + i) * size;
      for (let j = 0; j < size; j++) v[j] += data[offset + j];
    }
    const norm = Math.hypot(...v) || 1;
    return v.map((x) => x / norm);
  });
}
const library = [
  [
    [
      "comparing two garment sizes, switching sizes and fit",
      "Between sizes? Compare the chest measurements in the size guide to find your fit.",
      "Size changes can mean a fit question or shopping for someone else.",
    ],
    [
      "opening the size guide to check garment measurements",
      "For a quick fit check, compare the size guide with a piece you already own.",
      "Reading measurements can be routine. Avoid assuming the shopper picked the wrong size.",
    ],
  ],
  [
    [
      "opened delivery details to check the shipping fee",
      "Standard shipping is ₹99 per order. Check the full total before deciding.",
      "Reading the fee might be routine planning. A discount may be unnecessary.",
    ],
    [
      "reviewed shipping costs for multiple items in the bag",
      "Standard delivery is ₹99 for the whole order, including all saved items.",
      "The shopper may be comparing total basket costs across stores.",
    ],
  ],
  [
    [
      "return options and conditions for a garment",
      "Unworn items with tags can be returned within 14 days.",
      "Reading the policy can reflect caution rather than dissatisfaction.",
    ],
    [
      "checked the return policy while comparing sizes and fit",
      "Unsure about fit? Keep the tags on. Unworn items can be returned within 14 days.",
      "Sizing and returns may both matter. The visit alone cannot tell us which matters more.",
    ],
  ],
  [
    [
      "compared different colors of several styles",
      "Your selection is saved so you can take another look at the colors before choosing.",
      "Comparing colors may just be browsing. Keep the invitation low pressure.",
    ],
    [
      "explored several product pages and compared clothing styles",
      "Your bag is saved. Take another look at the styles whenever you are ready.",
      "Several product views may reflect exploration rather than a preference.",
    ],
  ],
  [
    [
      "visited a product page then left checkout",
      "Your selection is saved. Pick up where you left off whenever you like.",
      "The events do not establish why checkout stopped. Consider skipping this reminder.",
    ],
    [
      "saved multiple items in shopping bag at checkout",
      "The pieces in your bag are saved together. Review them whenever you like.",
      "A saved bag may be a shortlist. There is no evidence that the shopper needs an offer.",
    ],
  ],
];
export async function browserDraft(s, channel, focus) {
  const { lead, selected, viewed, evidence } = signals(s);
  const product = products[lead.id];
  const observations = [
    ...evidence.map((e) => e[2]),
    selected.length > 1
      ? "comparing two garment sizes and switching sizes for fit"
      : "",
    s.cart.length > 1 ? "multiple items in the shopping bag" : "",
    s.events.some((e) => e.k === "color") ? "compared colors" : "",
    viewed + " product pages viewed before leaving checkout",
  ].join(". ");
  // The merchant chooses the focus. The model ranks compatible copy only.
  const options = library[focus].filter(
    (_, i) => !i || !(focus === 1 || focus === 4) || s.cart.length > 1,
  );
  const [query, ...vectors] = await encode([
    observations + ". " + reasons[focus][0],
    ...options.map((o) => o[0]),
    "saved cart, checkout reminder with no specific concern",
  ]);
  const scores = vectors.map((vec) =>
    query.reduce((sum, x, i) => sum + x * vec[i], 0),
  );
  const neutral = scores.pop();
  let index = scores.indexOf(Math.max(...scores));
  if (focus === 2 && selected.length < 2) index = 0;
  if (focus === 3 && !s.events.some((e) => e.k === "color")) index = 1;
  const [, body, note] = options[index];
  const analysis =
    neutral > scores[index] && focus !== 4
      ? "A neutral reminder is a closer match to this session. Review the selected focus before approving."
      : note;
  const message =
    channel === "SMS"
      ? product.name + " — " + body
      : "Still considering the " +
        product.name +
        "?\n\n" +
        body +
        "\n\nYou can revisit your saved checkout below.";
  return { analysis, message, model: "MiniLM", match: scores[index] };
}
