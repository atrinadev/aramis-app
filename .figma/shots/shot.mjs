import { spawn } from "node:child_process";
import fs from "node:fs";
const [, , out, w = "1440", h = "900", ...paths] = process.argv;
const ch = spawn(
  "chromium",
  [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--remote-debugging-port=9335",
    `--window-size=${w},${h}`,
    "--user-data-dir=/tmp/chr-" + Date.now(),
    "about:blank",
  ],
  { stdio: "ignore" },
);
await new Promise((r) => setTimeout(r, 2500));
const t = await (await fetch("http://127.0.0.1:9335/json")).json();
const ws = new WebSocket(t.find((x) => x.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pend = new Map();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.method === "Runtime.exceptionThrown") {
    const d = m.params.exceptionDetails;
    console.log("EXC", (d.exception?.description || d.text).slice(0, 500));
  }
  if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") {
    console.log(
      "ERR",
      m.params.args
        .map((a) => a.value || a.description || "")
        .join(" ")
        .slice(0, 500),
    );
  }
  if (m.id && pend.has(m.id)) {
    pend.get(m.id)(m.result ?? m.error);
    pend.delete(m.id);
  }
};
const send = (method, params = {}) =>
  Promise.race([
    new Promise((r) => {
      const i = ++id;
      pend.set(i, r);
      ws.send(JSON.stringify({ id: i, method, params }));
    }),
    new Promise((r) => setTimeout(() => r({}), 20000)),
  ]);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await send("Emulation.setDeviceMetricsOverride", {
  width: +w,
  height: +h,
  deviceScaleFactor: 1,
  mobile: false,
});
await send("Page.navigate", { url: "http://localhost:3100/login" });
await sleep(5000);
await send("Runtime.evaluate", {
  expression: `localStorage.setItem("aramis.session",JSON.stringify({name:"دکتر علی محرابی",phone:"۰۹۱۲",clinic:"کلینیک ابراز",role:"مدیر کلینیک"}))`,
});
let n = 0;
for (const p of paths) {
  const [path, act] = p.replace("full:", "").split("@");
  await send("Page.navigate", { url: "http://localhost:3100" + path });
  await sleep(+process.env.WAIT || 9000);
  if (act) {
    await send("Runtime.evaluate", { expression: act });
    await sleep(800);
  }
  await send("Runtime.evaluate", { expression: "document.body.children.length" });
  let clip;

  let s;
  for (let k = 0; k < 3; k++) {
    s = await send("Page.captureScreenshot", {
      format: "png",
      ...(clip ? { clip, captureBeyondViewport: true } : {}),
    });
    if (s.data) break;
    await sleep(2000);
  }
  if (!s.data) {
    console.log("fail", p, JSON.stringify(s));
    continue;
  }
  fs.writeFileSync(`${out}-${n++}.png`, Buffer.from(s.data, "base64"));
  console.log("ok", p);
}
ch.kill();
process.exit(0);
