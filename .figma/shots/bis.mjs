import { spawn } from "node:child_process";
const ch = spawn(
  "chromium",
  [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--remote-debugging-port=9338",
    "--user-data-dir=/tmp/chr-" + Date.now(),
    "about:blank",
  ],
  { stdio: "ignore" },
);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await sleep(2500);
const t = await (await fetch("http://127.0.0.1:9338/json")).json();
const ws = new WebSocket(t.find((x) => x.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pend = new Map();
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.method === "Runtime.exceptionThrown") {
    const d = m.params.exceptionDetails;
    console.log("EXC", (d.exception?.description || d.text).slice(0, 700));
  }
  if (m.method === "Runtime.consoleAPICalled" && m.params.type === "error") {
    console.log(
      "ERR",
      m.params.args
        .map((a) => a.value || a.description || "")
        .join(" ")
        .slice(0, 700),
    );
  }
  if (m.id && pend.has(m.id)) {
    pend.get(m.id)(m.result ?? m.error);
    pend.delete(m.id);
  }
};
const send = (method, params = {}, to = 8000) =>
  Promise.race([
    new Promise((r) => {
      const i = ++id;
      pend.set(i, r);
      ws.send(JSON.stringify({ id: i, method, params }));
    }),
    sleep(to).then(() => ({ timeout: 1 })),
  ]);
await send("Runtime.enable");
await send("Emulation.setDeviceMetricsOverride", {
  width: 1440,
  height: 900,
  deviceScaleFactor: 1,
  mobile: false,
});
await send("Page.navigate", { url: "http://localhost:3100/login" });
await sleep(3000);
await send("Runtime.evaluate", {
  expression: `localStorage.setItem("aramis.session",JSON.stringify({name:"دکتر علی محرابی",phone:"1",clinic:"کلینیک ابراز",role:"مدیر کلینیک"}))`,
});
await send("Page.navigate", { url: "http://localhost:3100/" });
await sleep(4000);
const n = (
  await send("Runtime.evaluate", {
    expression: "document.querySelector('.bg-page > div').children.length",
  })
).result?.value;
console.log("children", n);
for (let i = n; i <= n; i++) {
  if (i < n)
    await send("Runtime.evaluate", {
      expression: `document.querySelector('.bg-page > div').children[${i}].style.display='none'`,
    });
  const s = await send("Page.captureScreenshot", { format: "png" });
  console.log("hide<=", i, s.data ? "OK" : JSON.stringify(s).slice(0, 60));
  if (s.data) break;
}
ch.kill();
process.exit(0);
