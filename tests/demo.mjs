// Execute via opera-browser-cli run < tests/demo.mjs on a local test profile.
await page.open("https://intentiq-recovery.penguinpecker1.workers.dev/");
await page.wait(".metric");
const result = await page.eval(async () => {
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const read = () =>
    JSON.parse(localStorage.getItem("intent-iq-demo-v1") || "{}");
  const latest = () =>
    Object.values(read()).sort((a, b) => b.started - a.started)[0];
  const assert = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  const click = async (text) => {
    const el = [...document.querySelectorAll("button")].find(
      (b) => b.textContent.trim() === text,
    );
    assert(el && !el.disabled, "Missing action " + text);
    el.click();
    await wait(220);
  };
  const set = async (selector, v) => {
    const el = document.querySelector(selector);
    el.value = v;
    el.dispatchEvent(new Event("change", { bubbles: true }));
    await wait(150);
  };
  const visit = async (mode) => {
    await click("Open store");
    await set(".consent select", "SMS regular");
    await click(mode);
    document.querySelector(".catalog button").click();
    await wait(250);
    await click("XL");
    await click("Size guide");
    await click("XXL");
    await wait(1100);
    await click("Add to bag");
    await click("Checkout");
  };
  const initialRevenue = Number(
    document.querySelector(".big").innerText.replace(/[^0-9]/g, ""),
  );
  const before = Object.keys(read()).length;
  await visit("Browse privately");
  await click("Leave checkout");
  assert(Object.keys(read()).length === before, "Private session persisted");
  await visit("Allow session analytics");
  await click("Leave checkout");
  assert(latest().status === "Held", "Missing opt-in failed");
  await visit("Allow session analytics");
  for (const el of document.querySelectorAll(".consents input")) {
    el.click();
    await wait(200);
  }
  await click("Leave checkout");
  assert(latest().status === "Review", "New cart not queued");
  await click("Review");
  const panel = document.querySelector(".drawer");
  assert(panel.innerText.includes("Size uncertainty"), "Missing fit evidence");
  assert(
    panel.querySelector("[aria-pressed=true]").textContent === "SMS",
    "Wrong recommendation",
  );
  await click("Journey");
  assert(
    panel.innerText.includes("XXL") &&
      panel.innerText.includes("Most active color"),
    "Missing journey",
  );
  panel.querySelector(".tabs button").click();
  await wait(160);
  await set(".angle select", "4");
  assert(
    !panel.querySelector("textarea").value.includes("size guide"),
    "Neutral draft failed",
  );
  await set(".angle select", "0");
  await click("Draft with AI");
  for (let n = 0; n < 300 && panel.querySelector("textarea").disabled; n++)
    await wait(250);
  assert(
    panel.querySelector(".ai")?.innerText.includes("MiniLM"),
    panel.querySelector("[role=alert]")?.innerText ||
      "Browser inference failed",
  );
  const assessment = panel.querySelector(".ai").innerText;
  const revenue = () =>
    Number(document.querySelector(".big")?.innerText.replace(/[^0-9]/g, ""));
  await click("Approve preview");
  for (let n = 0; n < 55 && !panel.querySelector(".preview"); n++)
    await wait(250);
  assert(panel.innerText.includes("Consent checked"), "No backend receipt");
  assert(
    latest().message?.channel === "SMS" && latest().message.reviewSeconds > 0,
    "Preview missing",
  );
  const copy = latest().message.body;
  await click("Open saved checkout");
  await click("Complete demo order");
  await click("Return to dashboard");
  assert(latest().status === "Recovered", "Recovery not recorded");
  await click("Demo guide");
  assert(document.body.innerText.includes("local approvals"), "Timing missing");
  await click("Overview");
  await wait(500);
  assert(revenue() === initialRevenue + 1499, "Recovery amount incorrect");
  return {
    url: location.href,
    passed: true,
    assessment,
    initialRevenue,
    recoveredRevenue: revenue(),
    copy,
    reviewSeconds: latest().message.reviewSeconds,
  };
});
if (result?.passed !== true) throw new Error(JSON.stringify(result));
console.log(JSON.stringify(result));
