import { spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as sleep } from "node:timers/promises";

function findBrowser() {
  const candidates = [
    process.env.VITANEXUS_BROWSER,
    "C:/Program Files/Google/Chrome/Application/chrome.exe",
    "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
    "/usr/bin/chromium", "/usr/bin/google-chrome",
  ];
  const path = candidates.find((candidate) => candidate && existsSync(candidate));
  if (!path) throw new Error("Set VITANEXUS_BROWSER to the executable for Chromium, Chrome or Edge.");
  return path;
}

async function waitForEndpoint(profile, child) {
  for (let i = 0; i < 100 && child.exitCode === null; i++) {
    const contents = await readFile(join(profile, "DevToolsActivePort"), "utf8").catch(() => null);
    if (contents) return contents.split(/\r?\n/, 1)[0];
    await sleep(100);
  }
  throw new Error("Chromium did not start its local debugging endpoint.");
}

export async function withBrowser(run) {
  const executable = findBrowser();
  const profile = await mkdtemp(join(tmpdir(), "vitanexus-browser-"));
  const browser = spawn(executable, [
    "--headless=new", "--disable-gpu", "--no-sandbox", "--no-first-run", "--disable-extensions",
    "--remote-debugging-port=0", "--user-data-dir=" + profile, "about:blank",
  ], { windowsHide: true, stdio: "ignore" });
  let socket;
  try {
    const port = await waitForEndpoint(profile, browser);
    const targets = await fetch("http://127.0.0.1:" + port + "/json/list").then((response) => response.json());
    socket = new WebSocket(targets.find((target) => target.type === "page").webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      socket.addEventListener("open", resolve, { once: true });
      socket.addEventListener("error", reject, { once: true });
    });

    const requests = new Map();
    const errors = [];
    let messageId = 0;
    socket.addEventListener("message", ({ data }) => {
      const message = JSON.parse(data);
      if (message.method === "Runtime.exceptionThrown") {
        const details = message.params.exceptionDetails;
        errors.push(details.exception?.description ?? details.text);
      }
      if (message.method === "Log.entryAdded" && message.params.entry.level === "error") {
        const { text, url } = message.params.entry;
        errors.push([text, url].filter(Boolean).join(" "));
      }
      if (message.method === "Runtime.consoleAPICalled" && message.params.type === "error") {
        errors.push(message.params.args.map((arg) => arg.value ?? arg.description).join(" "));
      }
      const complete = requests.get(message.id);
      if (complete) {
        requests.delete(message.id);
        complete(message);
      }
    });

    const send = (method, params = {}) => new Promise((resolve, reject) => {
      const id = ++messageId;
      const timeout = setTimeout(() => {
        requests.delete(id);
        reject(new Error("Chromium debugging request timed out for " + method));
      }, 10000);
      requests.set(id, (message) => {
        clearTimeout(timeout);
        if (message.error) reject(new Error(JSON.stringify(message.error)));
        else resolve(message.result);
      });
      socket.send(JSON.stringify({ id, method, params }));
    });

    const evaluate = async (expression) => {
      const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
      if (result.exceptionDetails) {
        throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
      }
      return result.result.value;
    };

    const waitFor = async (expression, milliseconds = 8000) => {
      const until = Date.now() + milliseconds;
      while (Date.now() < until) {
        const result = await evaluate(expression);
        if (result) return result;
        await sleep(70);
      }
      throw new Error("Timed out waiting for " + expression + (errors.length ? "\n" + errors.join("\n") : ""));
    };

    const navigate = async (url, ready) => {
      const previous = await evaluate("location.href");
      const target = await send("Page.navigate", { url });
      if (target.errorText) throw new Error(target.errorText);
      if (previous !== url) {
        await waitFor("location.href === " + JSON.stringify(url));
      }
      if (ready) await waitFor(ready);
    };

    const resize = (width, height) => send("Emulation.setDeviceMetricsOverride", {
      width, height, deviceScaleFactor: 1, mobile: width < 500,
    });

    const screenshot = async (path) => {
      const result = await send("Page.captureScreenshot", { format: "png" });
      await writeFile(path, Buffer.from(result.data, "base64"));
    };

    await send("Page.enable");
    await send("Runtime.enable");
    await send("Log.enable");
    await run({ send, evaluate, waitFor, navigate, resize, screenshot, errors });
  } finally {
    socket?.close();
    browser.kill();
    await rm(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }).catch(() => {});
  }
}

