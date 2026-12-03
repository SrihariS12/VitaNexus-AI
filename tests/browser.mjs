import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";
import { withBrowser } from "./browser-cdp.mjs";
import { testWorkflow } from "./browser-workflow.mjs";
import { createApi } from "../server/api.js";
import { openDatabase } from "../server/db.js";
import { makeServer } from "../server/index.js";

const external = process.env.VITANEXUS_TEST_URL;
const server = external ? null : makeServer({ api: createApi(openDatabase(":memory:")) });
if (server) {
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", resolve);
  });
}
const base = (external || "http://127.0.0.1:" + server.address().port).replace(/\/$/, "");
const publicUrl = process.env.VITANEXUS_TEST_PUBLIC_URL || base + "/";
const loginUrl = process.env.VITANEXUS_TEST_LOGIN_URL || base + "/login";
const demoUrl=base+"/demo";
const screenshotDir = process.env.VITANEXUS_TEST_SCREENSHOTS;

function check(condition, label) {
  assert.ok(condition, label);
  console.log("PASS " + label);
}

export async function testPublic(browser) {
  const { send, evaluate, navigate, resize, screenshot, waitFor } = browser;
  async function capture(name) {
    if (!screenshotDir) return;
    await mkdir(screenshotDir, { recursive: true });
    await screenshot(join(screenshotDir, name + ".png"));
  }

  await resize(1440, 940);
  await navigate(publicUrl, 'Boolean(document.querySelector(".vn-hero h1"))');
  check((await evaluate('document.querySelector(".vn-hero h1").textContent')) === "Human Care. Intelligent Technology.", "Landing headline");
  await evaluate('document.querySelectorAll(".vn-lang-public button")[1].click()');
  await waitFor('document.querySelector(".vn-hero h1").textContent.includes("ಮಾನವ")');
  check(await evaluate('document.querySelector(".vn-hero__support").textContent.includes("ಸಂಪರ್ಕಿತ")&&document.querySelector(".vn-header__links a").textContent.includes("ಪರಿಚಯ")'),'Public language switch translates copy immediately');
  await evaluate('document.querySelectorAll(".vn-lang-public button")[0].click()');
  await waitFor('document.querySelector(".vn-hero h1").textContent.includes("Human Care.")');
  await sleep(1350);
  await capture("landing-desktop");
  const original=await evaluate('getComputedStyle(document.querySelector(".health-ambient__light")).transform');
  await sleep(240);
  check(await evaluate('getComputedStyle(document.querySelector(".health-ambient__light")).transform')!==original,'Animated healthcare lighting visibly moves');
  check(await evaluate('document.documentElement.dataset.vitaTheme==="light" && !!document.querySelector(".heart-core__trace") && !!document.querySelector(".medical-backdrop__grid") && !document.querySelector(".health-motion-toggle")'),'Light medical grid and decorative ECG render without public motion controls');
  const ecgBefore=await evaluate('getComputedStyle(document.querySelector("[data-ecg-track]")).transform');
  await sleep(420);
  check(await evaluate('getComputedStyle(document.querySelector("[data-ecg-track]")).transform')!==ecgBefore,'Continuous ECG signal visibly travels');
  check(await evaluate('Boolean(window.__vitaGSAP?.version) && Boolean(window.__vitaGSAP?.ScrollTrigger)'),'GSAP runtime and ScrollTrigger load in the browser');
  await evaluate('document.querySelector("#features").scrollIntoView({behavior:"instant"})');
  await sleep(500);
  check(await evaluate('window.__vitaGSAP.ScrollTrigger.getAll().length>0'),'ScrollTrigger controls public section reveals');
  check(await evaluate('Number(getComputedStyle(document.querySelector(".vn-story__section [data-reveal]")).opacity)>=0.9'),'Product story is revealed at the viewport');
  await evaluate('scrollTo({top:0,behavior:"instant"})');

  await evaluate('document.querySelectorAll(".vn-preview-scenarios button")[1].click()');
  await waitFor('document.querySelector(".vn-preview-status").textContent.includes("Oxygen saturation 90%")');
  check(await evaluate('document.querySelector(".vn-preview-scenarios button:nth-child(2)").getAttribute("aria-pressed")==="true"'), "Deterioration preview labels its source and selected scenario");

  await evaluate('document.querySelectorAll(".vn-preview-scenarios button")[3].click()');
  check(await waitFor('document.querySelector(".vn-preview-status").textContent.includes("unavailable")'), "Missing-reading preview");

  await evaluate('document.querySelectorAll(".vn-role-switcher button")[1].click()');
  check(await waitFor('document.querySelector(".vn-role-preview").textContent.includes("English and Kannada")'), "Patient portal preview");

  await evaluate('document.querySelector(".vn-faq-item summary").click()');
  check(await evaluate('document.querySelector(".vn-faq-item").open'), "FAQ disclosure opens");

  for (const [width, height] of [[1440, 940], [768, 960], [390, 844]]) {
    await resize(width, height);
    await waitFor("innerWidth === " + width);
    const sizes = await evaluate('({ scroll: document.documentElement.scrollWidth, viewport: document.documentElement.clientWidth })');
    check(sizes.scroll <= sizes.viewport + 1, "Public page has no horizontal overflow at " + width + "px " + JSON.stringify(sizes));
  }

  await evaluate('document.querySelector(".vn-preview-scenarios button").click(); scrollTo({ top: 0, behavior: "instant" })');
  await capture("landing-mobile");
  await evaluate('document.querySelector(".vn-mobile-nav summary").focus()');
  check(await evaluate('document.activeElement.matches(".vn-mobile-nav summary")'), "Mobile navigation accepts keyboard focus");
  await send("Input.dispatchKeyEvent", { type: "keyDown", key: " ", code: "Space", text: " ", windowsVirtualKeyCode: 32 });
  await send("Input.dispatchKeyEvent", { type: "keyUp", key: " ", code: "Space", windowsVirtualKeyCode: 32 });
  check(await waitFor('document.querySelector(".vn-mobile-nav").open'), "Mobile navigation opens with Space");
  await evaluate('document.querySelector(".vn-mobile-nav nav a").click()');
  check(await waitFor('location.hash === "#about" && !document.querySelector(".vn-mobile-nav").open'), "Mobile navigation links work");

  await send("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: "reduce" }] });
  await navigate(loginUrl,'Boolean(document.querySelector(".vn-login-role"))');
  await waitFor('location.pathname==="/demo"');
  check(await evaluate('!document.querySelector(".vn-auth-form")&&document.querySelectorAll(".vn-login-role").length===4'),'Obsolete account routes land honestly on the demo role picker');
  await navigate(base+'/register','Boolean(document.querySelector(".vn-login-role"))');
  await waitFor('location.pathname==="/demo"');
  await navigate(base+'/recovery','Boolean(document.querySelector(".vn-login-role"))');
  await waitFor('location.pathname==="/demo"');
  check(await evaluate('location.pathname==="/demo"'),'Registration and recovery routes resolve to the demo entry');
  await waitFor('location.pathname==="/demo"&&Boolean(document.querySelector(".vn-login-role"))');
  check(await evaluate('document.querySelectorAll(".vn-login-role").length === 4 && document.getAnimations().length === 0'), "Four role choices render and honor reduced motion");
  check(await evaluate('Array.from(document.querySelectorAll(".vn-login-role strong")).every((name) => name.scrollWidth <= name.clientWidth + 1)'), "Mobile role labels fit their cards");
  await capture("login-mobile");
}

try {
  await withBrowser(async (browser) => {
  await testPublic(browser);
  await testWorkflow(browser, base);
  const errors = browser.errors.filter((error) => !error.includes("favicon.ico"));
  assert.deepEqual(errors, [], "Browser console and runtime errors");
  console.log("PASS No browser console errors");
});
} finally {
  if (server) await new Promise((resolve) => server.close(resolve));
}
