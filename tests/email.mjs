// Run against a desktop viewport in an isolated browser profile.
await page.open("https://intentiq-recovery.penguinpecker1.workers.dev/");
await page.wait(".metric");
const result = await page.eval(async () => {
  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const assert = (ok, why) => {
    if (!ok) throw Error(why);
  };
  const activate = async (el) => {
    assert(el && !el.disabled, "Control missing");
    el.click();
    await wait(250);
  };
  const click = async (text) =>
    activate(
      [...document.querySelectorAll("button")].find(
        (b) => b.textContent.trim() === text,
      ),
    );
  await click("Open store");
  await click("Allow session analytics");
  await activate(document.querySelectorAll(".catalog button")[1]);
  await click("M");
  await click("Add to bag");
  await click("Checkout");
  await click("Delivery details");
  await activate(document.querySelector(".consents input"));
  await click("Leave checkout");
  await click("Review");
  const panel = document.querySelector(".drawer");
  assert(panel.innerText.includes("Shipping cost"), "Fee evidence not shown");
  assert(
    panel.querySelector("[aria-pressed=true]").textContent === "Email" &&
      panel.querySelectorAll("[aria-pressed]").length === 1,
    "SMS was not blocked",
  );
  await click("Draft with AI");
  for (let n = 0; n < 300 && panel.querySelector("textarea").disabled; n++)
    await wait(250);
  assert(
    panel.querySelector(".ai")?.innerText.includes("MiniLM"),
    "Inference failed",
  );
  const editor = panel.querySelector("textarea");
  const text = editor.value;
  assert(text.includes("₹99"), "Incorrect fee");
  const edited = text + "\nThanks, Forma";
  Object.getOwnPropertyDescriptor(
    HTMLTextAreaElement.prototype,
    "value",
  ).set.call(editor, edited);
  editor.dispatchEvent(new Event("input", { bubbles: true }));
  await wait(200);
  await click("Approve preview");
  for (let n = 0; n < 55 && !panel.querySelector(".preview"); n++)
    await wait(250);
  assert(panel.innerText.includes("Consent checked"), "No backend receipt");
  assert(panel.querySelector(".preview").textContent === edited, "Edits lost");
  await activate(document.querySelector("[aria-label='Close details']"));
  await click("Outbox");
  await click("View");
  assert(
    document.querySelector(".preview").textContent === edited,
    "Outbox did not retain edits",
  );
  return {
    passed: true,
    channel: "Email only",
    verifiedOutbox: true,
    copy: edited,
  };
});
if (result?.passed !== true) throw new Error(JSON.stringify(result));
console.log(JSON.stringify(result));
