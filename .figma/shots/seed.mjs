import { spawn } from "node:child_process";
const ch = spawn(
  "chromium",
  [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--remote-debugging-port=9337",
    "--user-data-dir=/tmp/seedprof",
    "about:blank",
  ],
  { stdio: "ignore" },
);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await sleep(2500);
const t = await (await fetch("http://127.0.0.1:9337/json")).json();
const ws = new WebSocket(t.find((x) => x.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pend = new Map();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.id && pend.has(m.id)) {
    pend.get(m.id)(m.result);
    pend.delete(m.id);
  }
};
const send = (method, params = {}) =>
  new Promise((r) => {
    const i = ++id;
    pend.set(i, r);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
await send("Page.navigate", { url: "http://localhost:3100/login" });
await sleep(3000);
await send("Runtime.evaluate", {
  expression: `localStorage.setItem("aramis.session",JSON.stringify({name:"دکتر علی محرابی",phone:"۰۹۱۲",clinic:"کلینیک ابراز",role:"مدیر کلینیک"}))`,
});
await sleep(500);
ch.kill();
await sleep(1500);
process.exit(0);
