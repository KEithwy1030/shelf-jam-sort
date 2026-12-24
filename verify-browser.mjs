import {spawn} from 'child_process';import fs from 'fs';
const CHROME=process.env.HOME+'/.cache/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-linux64/chrome-headless-shell';
const proc=spawn(CHROME,['--headless','--no-sandbox','--disable-gpu','--remote-debugging-port=9333','--window-size=420,840','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let ws,msgId=0;const pending=new Map();const errors=[];
async function connect(){
  for(let i=0;i<50;i++){try{const r=await fetch('http://127.0.0.1:9333/json/list');
    const list=await r.json();const page=list.find(t=>t.type==='page');
    if(page){ws=new WebSocket(page.webSocketDebuggerUrl);
      await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej});
      ws.onmessage=e=>{const m=JSON.parse(e.data);
        if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id)}
        if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')
          errors.push('console: '+m.params.args.map(a=>a.value||a.description||'').join(' '));
        if(m.method==='Runtime.exceptionThrown')
          errors.push('exception: '+(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text));
        if(m.method==='Network.loadingFailed')errors.push('netfail: '+m.params.errorText);
      };return}}catch(e){}await sleep(200)}
  throw new Error('no chrome');
}
function send(method,params={}){return new Promise(res=>{const id=++msgId;pending.set(id,res);
  ws.send(JSON.stringify({id,method,params}))})}
async function ev(expr){const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});
  if(r.result?.exceptionDetails)throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0,400));
  return r.result?.result?.value}
async function click(x,y){await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});await sleep(170)}
async function shot(name){const r=await send('Page.captureScreenshot',{format:'png'});
  fs.writeFileSync(process.env.HOME+'/workspace/research/ai-game-factory/shelf-jam-sort/shots/'+name,Buffer.from(r.result.data,'base64'))}
const state=async()=>JSON.parse(await ev('JSON.stringify(window.__game.state())'));
await connect();
await send('Page.enable');await send('Runtime.enable');await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride',{width:420,height:840,deviceScaleFactor:2,mobile:true});
const url='file://'+process.env.HOME+'/workspace/research/ai-game-factory/shelf-jam-sort/index.html?test=1&lang=zh';
await send('Page.navigate',{url});await sleep(1600);
console.log('title',await ev('document.title'));
let st=await state();console.log('initial',JSON.stringify(st));
await shot('01-level1.png');
// 真点：按贪心策略点顶箱坐标，直到发货或 12 次
const rect=JSON.parse(await ev("JSON.stringify(document.getElementById('cv').getBoundingClientRect())"));
const lay=JSON.parse(await ev('JSON.stringify(window.__game.layout())'));
console.log('canvas rect',rect,'layout',lay);
let shippedAt=-1;
for(let step=0;step<16;step++){
  st=await state();if(st.over)break;
  // 选列：优先凑三同色，其次凑对
  let best=-1,bs=-1;
  st.tops.forEach((tp,i)=>{if(!tp||!tp.click)return;
    const tc=st.tray.filter(c=>c===tp.c).length;
    const sc=(tc===2?100:tc===1?40:tp.c<0?50:10)+st.tops.filter(t2=>t2&&t2.c===tp.c).length*6;
    if(sc>bs){bs=sc;best=i}});
  if(best<0)break;
  const x=rect.left+lay.colX[best]+lay.bw/2, y=rect.top+lay.boxY+lay.bh/2;
  await click(x,y);
  const st2=await state();
  console.log(`click col${best} -> tray${JSON.stringify(st2.tray)} ship${st2.shipments} picks${st2.picks} remain${st2.remaining} coins${st2.coins}`);
  if(st2.shipments>0&&shippedAt<0){shippedAt=step;await shot('02-first-ship.png')}
  if(st2.over)break;
}
st=await state();console.log('after play',JSON.stringify(st),'shippedAtStep',shippedAt);
await shot('03-after-play.png');
// 道具真点：撤销
const propRect=JSON.parse(await ev("JSON.stringify(document.querySelector('[data-prop=undo]').getBoundingClientRect())"));
await click(propRect.left+propRect.width/2,propRect.top+propRect.height/2);
console.log('after undo',JSON.stringify(await state()));
// 面板真点：关卡/皮肤/成就/菜单/每日/无尽
for(const [id,name] of [['mLevels','levels'],['mSkins','skins'],['mAch','ach'],['menuBtn','menu']]){
  const r=JSON.parse(await ev(`JSON.stringify(document.getElementById('${id}').getBoundingClientRect())`));
  await click(r.left+r.width/2,r.top+r.height/2);await sleep(350);
  console.log(name,'panel on=',await ev("document.getElementById('ovl').classList.contains('on')"),
    'text=',(await ev("document.getElementById('panel').innerText.slice(0,60)")).replace(/\n/g,' '));
  await shot('04-'+name+'.png');
  await click(20,120);await sleep(200); // 点遮罩关闭
}
for(const [id,name] of [['mDaily','daily'],['mEndless','endless']]){
  const r=JSON.parse(await ev(`JSON.stringify(document.getElementById('${id}').getBoundingClientRect())`));
  await click(r.left+r.width/2,r.top+r.height/2);await sleep(600);
  console.log(name,JSON.stringify(await state()));await shot('05-'+name+'.png');
}
// 失败续命：跳到高关乱点至失败（用 startLevel 钩子进关，真点乱点）
await ev('window.__game.startLevel(60)');await sleep(600);
const lay2=JSON.parse(await ev('JSON.stringify(window.__game.layout())'));
for(let step=0;step<40;step++){
  st=await state();if(st.over)break;
  const cols=st.tops.map((tp,i)=>tp&&tp.click?i:-1).filter(i=>i>=0);
  if(!cols.length)break;
  const col=cols[step%cols.length];
  await click(rect.left+lay2.colX[col]+lay2.bw/2,rect.top+lay2.boxY+lay2.bh/2);
}
await sleep(1100);st=await state();
console.log('fail-state',JSON.stringify(st),'panel=',await ev("document.getElementById('ovl').classList.contains('on')"),
  (await ev("document.getElementById('panel').innerText.slice(0,120)")).replace(/\n/g,' | '));
await shot('06-fail.png');
if(await ev("!!document.getElementById('rvFree')")){
  const r=JSON.parse(await ev("JSON.stringify(document.getElementById('rvFree').getBoundingClientRect())"));
  await click(r.left+r.width/2,r.top+r.height/2);await sleep(400);
  console.log('after revive',JSON.stringify(await state()));
}
// 英文版
await send('Page.navigate',{url:url.replace('lang=zh','lang=en')});await sleep(1400);
console.log('en lvlTxt',await ev("document.getElementById('lvlTxt').textContent"),
  'props',await ev("document.getElementById('props').innerText.replace(/\\n/g,' ')"));
await shot('07-english.png');
console.log('ERRORS',JSON.stringify(errors));
proc.kill();process.exit(errors.length?2:0);
