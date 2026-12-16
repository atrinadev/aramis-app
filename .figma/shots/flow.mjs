import { spawn } from "node:child_process";
const ch = spawn(
  "chromium",
  [
    "--headless=new",
    "--no-sandbox",
    "--disable-gpu",
    "--remote-debugging-port=9339",
    "--user-data-dir=/tmp/chr-" + Date.now(),
    "about:blank",
  ],
  { stdio: "ignore" },
);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
await sleep(2500);
const t = await (await fetch("http://127.0.0.1:9339/json")).json();
const ws = new WebSocket(t.find((x) => x.type === "page").webSocketDebuggerUrl);
await new Promise((r) => (ws.onopen = r));
let id = 0;
const pend = new Map();
let errs = [];
ws.onmessage = (e) => {
  const m = JSON.parse(e.data);
  if (m.method === "Runtime.exceptionThrown") {
    errs.push(
      (m.params.exceptionDetails.exception?.description || m.params.exceptionDetails.text).slice(
        0,
        200,
      ),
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
    sleep(8000).then(() => ({})),
  ]);
const ev = async (x) => (await send("Runtime.evaluate", { expression: x })).result?.value;
await send("Runtime.enable");
const B = "http://localhost:3100";
await send("Page.navigate", { url: B + "/login" });
await sleep(2500);
await ev(`localStorage.clear();sessionStorage.clear()`);
await send("Page.navigate", { url: B + "/" });
await sleep(2500);
console.log("unauth ->", await ev("location.pathname"));
const fill = (sel, v) =>
  ev(
    `(()=>{const el=document.querySelector('${sel}');const s=Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').set;s.call(el,'${v}');el.dispatchEvent(new Event('input',{bubbles:true}));return 1})()`,
  );
await fill('input[aria-label="شماره موبایل"]', "09121234567");
await fill('input[aria-label="رمز عبور"]', "1234");
await ev(`document.querySelector('button[type=submit]').click()`);
await sleep(1500);
console.log("after login ->", await ev("location.pathname"));
await ev(
  `[...document.querySelectorAll('button[role=tab]')].find(b=>b.textContent==='کلینیک آویسا').click()`,
);
await ev(
  `[...document.querySelectorAll('button[role=tab]')].find(b=>b.textContent==='پذیرش').click()`,
);
await sleep(300);
console.log(
  "cta:",
  await ev(
    `[...document.querySelectorAll('button')].map(b=>b.textContent).find(t=>t.startsWith('ورود به'))`,
  ),
);
await ev(
  `[...document.querySelectorAll('button')].find(b=>b.textContent.startsWith('ورود به')).click()`,
);
await sleep(2500);
console.log(
  "after role ->",
  await ev("location.pathname+' | '+document.body.innerText.slice(0,60).replace(/\\n/g,' ')"),
);
const routes =
  "/ /appointments /appointments/new /appointments/2/edit /assessments /assessments/new /assessments/1/edit /rooms /rooms/new /rooms/1/edit /treatment-plans /treatment-plans/new /treatment-plans/2 /treatment-plans/2/edit /patients /patients/new /patients/3 /patients/3/medical /patients/3/financial /patients/3/financial/new /patients/3/financial/invoice/۲۰۴۱ /patients/3/financial/transaction/2 /specialists /specialists/new /specialists/2 /specialists/2/sessions /specialists/2/financial /specialists/2/services /specialists/2/services/new /specialists/2/services/1/edit /staff /staff/new /staff/2 /staff/2/job /staff/2/account /staff/2/edit /admins /admins/new /admins/1/edit /financial-docs /financial-reports /sms /settings /nope".split(
    " ",
  );
for (const r of routes) {
  await ev(`window.history.pushState({}, '', '${r}')`);
  // client-side navigation through next link click to avoid full reload
  await send("Page.navigate", { url: B + r });
  await sleep(1400);
  const txt = await ev(
    `document.body.innerText.length+' | '+(document.querySelector('h1')?.innerText||'NOH1')`,
  );
  console.log(r.padEnd(40), txt);
}
console.log("ERRORS", errs.length, errs.slice(0, 5));
ch.kill();
process.exit(0);
