// Test the deployed page at a phone viewport, including navigation and dismissal.
await page.open("https://intentiq-recovery.penguinpecker1.workers.dev/");
await page.wait(".metric");
const result = await page.eval(async () => {
  const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const assert = (ok, msg) => {
    if (!ok) throw Error(msg);
  };
  const frame = document.createElement("iframe");
  frame.style.cssText =
    "width:390px;height:844px;position:fixed;left:0;top:0;border:none;z-index:40";
  frame.src = "/";
  document.body.appendChild(frame);
  try {
    await new Promise((resolve, reject) => {
      frame.onload = resolve;
      setTimeout(() => reject(Error("Frame timeout")), 15000);
    });
    const doc = frame.contentDocument;
    await delay(1000);
    const widths = [];
    function fits() {
      widths.push(doc.documentElement.scrollWidth);
      assert(doc.documentElement.scrollWidth <= 390, "Horizontal overflow");
    }
    const click = async (selector) => {
      const el = doc.querySelector(selector);
      assert(el, "Missing " + selector);
      el.click();
      await delay(340);
    };
    fits();
    await click(".hamburger");
    await click("nav button:nth-child(2)");
    fits();
    const previous = Number(doc.querySelector("nav b").textContent);
    await click("button.review");
    fits();
    assert(
      doc.querySelector(".drawer .scrollbody").scrollWidth <= 390,
      "Detail overflow",
    );
    await click("footer button:first-child");
    await click(".hamburger");
    assert(
      previous - 1 === Number(doc.querySelector("nav b").innerText),
      "Dismissal not counted",
    );
    assert(!doc.querySelector(".drawer"), "Dismissal left modal open");
    await click("nav button:nth-child(3)");
    const select = doc.querySelector(".tablehead select");
    select.value = "Dismissed";
    select.dispatchEvent(
      new frame.contentWindow.Event("change", { bubbles: true }),
    );
    await delay(350);
    assert(
      doc.querySelector("tbody tr")?.innerText.includes("Dismissed"),
      "Dismissed entry not retained",
    );
    fits();
    await click("header .primary");
    fits();
    await click(".consent button.leave");
    fits();
    await click(".catalog button");
    fits();
    return { passed: true, widths, dismissed: true, previous };
  } finally {
    frame.remove();
  }
});
if (result?.passed !== true) throw Error(JSON.stringify(result));
console.log(JSON.stringify(result));
