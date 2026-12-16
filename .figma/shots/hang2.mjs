import { spawn } from "node:child_process";
const ch = spawn(
  "chromium",
  [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--remote-debugging-port=9336",
    "--user-data-dir=/tmp/chr-" + Date.now(),
    "about:blank",
  ],
  { stdio: "ignore" },
);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await sleep(2500);
const t = await (await fetch("http://127.0.0.1:9336/json")).json();
const ws = new WebSocket(t.find((x) => x.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pend = new Map();
ws.onmessage = async (e) => {
  const m = JSON.parse(e.data);
  if (m.method === "Debugger.paused") {
    const fr = m.params.callFrames.slice(0, 6);
    for (const f of fr) {
      const r = await send("Debugger.getScriptSource", { scriptId: f.location.scriptId });
      const L = (r.scriptSource || "").split("\n")[f.location.lineNumber] || "";
      console.log(
        f.functionName,
        f.url.split("/").pop(),
        f.location.lineNumber,
        L.slice(Math.max(0, f.location.columnNumber - 80), f.location.columnNumber + 80),
      );
    }
    ch.kill();
    process.exit(0);
  }
  if (m.id && pend.has(m.id)) {
    pend.get(m.id)(m.result ?? m.error);
    pend.delete(m.id);
  }
};
const send = (method, params = {}) =>
  new Promise((r) => {
    const i = ++id;
    pend.set(i, r);
    ws.send(JSON.stringify({ id: i, method, params }));
  });
await send("Debugger.enable");
await send("Page.navigate", { url: "http://localhost:3100/login" });
await sleep(3000);
await send("Runtime.evaluate", {
  expression: `localStorage.setItem("aramis.session",JSON.stringify({name:"x",phone:"1",clinic:"کلینیک ابراز",role:"مدیر کلینیک"}))`,
});
await send("Page.navigate", { url: "http://localhost:3100/" });
await sleep(6000);
const rr = await Promise.race([
  send("Runtime.evaluate", {
    expression:
      "document.documentElement.scrollHeight+' | '+document.body.innerText.length+' | '+document.body.innerText.slice(0,200).replace(/\\n/g,' ')",
  }),
  sleep(5000).then(() => "TIMEOUT"),
]);
console.log(JSON.stringify(rr).slice(0, 500));
ch.kill();
process.exit(0);
await sleep(8000);
console.log("no pause");
ch.kill();
process.exit(0);
