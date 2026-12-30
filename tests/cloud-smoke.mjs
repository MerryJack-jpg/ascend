import { spawn } from 'node:child_process';
const C='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const ch=spawn(C,['--headless=new','--use-angle=swiftshader','--remote-debugging-port=9334','--user-data-dir=/tmp/asc-cloud-'+Date.now(),'about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms)); let ws,id=0; const pend={};
for(let i=0;i<40;i++){try{const t=await(await fetch('http://127.0.0.1:9334/json')).json();const p=t.find(x=>x.type==='page');if(p){ws=new WebSocket(p.webSocketDebuggerUrl);break}}catch{}await sleep(250)}
await new Promise(r=>ws.onopen=r); const errs=[];
ws.onmessage=m=>{const d=JSON.parse(m.data);if(d.id&&pend[d.id]){pend[d.id](d);delete pend[d.id]} if(d.method==='Runtime.exceptionThrown')errs.push(d.params.exceptionDetails.exception?.description||d.params.exceptionDetails.text)};
const send=(method,params={})=>new Promise(r=>{const i=++id;pend[i]=r;ws.send(JSON.stringify({id:i,method,params}))});
const ev=async e=>{const d=await send("Runtime.evaluate",{expression:e,awaitPromise:true,returnByValue:true});if(!d.result){console.log("EVAL ERR",JSON.stringify(d.error));return null}return d.result.result.value};
await send('Runtime.enable'); await send('Page.navigate',{url:'http://127.0.0.1:8765/index.html'}); await sleep(3500);
await ev(`(async()=>{for(const p of ['4821','4821']){const i=document.getElementById('lockPin');i.value=p;document.getElementById('lockForm').requestSubmit();await new Promise(r=>setTimeout(r,400))}})()`);
await sleep(2500);
const r=await ev(`({sdk:typeof firebase, apps: window.firebase? firebase.apps.length:0, btn:!document.getElementById('signInBtn').hidden, status:document.getElementById('cloudStatus').textContent, start:!document.getElementById('start').hidden})`);
console.log(JSON.stringify(r)); console.log('errors:',errs.slice(0,3)); ws.close(); ch.kill(); process.exit(0);
