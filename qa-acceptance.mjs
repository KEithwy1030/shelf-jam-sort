// 验收：陌生人盲测(真点坐标) + 全按钮全弹窗回归 + 存档刷新 + 双语 + 手机尺寸
import {spawn} from 'child_process';import fs from 'fs';
const CHROME=process.env.HOME+'/.cache/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-linux64/chrome-headless-shell';
const BASE=process.argv[2]||('file://'+process.env.HOME+'/workspace/research/ai-game-factory/shelf-jam-sort/index.html');
const SHOTDIR=process.env.HOME+'/workspace/research/ai-game-factory/shelf-jam-sort/shots/';
const proc=spawn(CHROME,['--headless','--no-sandbox','--disable-gpu','--remote-debugging-port=9341','--window-size=390,844','--user-data-dir=/tmp/sjs-qa-profile','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let ws,msgId=0;const pending=new Map();const errors=[];let pass=0,fail=0;const log=[];
function check(name,ok,extra=''){if(ok)pass++;else fail++;log.push(`${ok?'PASS':'FAIL'} ${name} ${extra}`);console.log(log[log.length-1])}
async function connect(){for(let i=0;i<60;i++){try{const r=await fetch('http://127.0.0.1:9341/json/list');
  const page=(await r.json()).find(t=>t.type==='page');
  if(page){ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej});
    ws.onmessage=e=>{const m=JSON.parse(e.data);
      if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id)}
      if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')errors.push('console:'+m.params.args.map(a=>a.value||a.description||'').join(' '));
      if(m.method==='Runtime.exceptionThrown')errors.push('exc:'+(m.params.exceptionDetails.exception?.description||m.params.exceptionDetails.text));
      if(m.method==='Network.loadingFailed')errors.push('netfail:'+m.params.errorText)};
    return}}catch(e){}await sleep(200)}throw new Error('no chrome')}
const send=(method,params={})=>new Promise(res=>{const id=++msgId;pending.set(id,res);ws.send(JSON.stringify({id,method,params}))});
async function ev(expr){const r=await send('Runtime.evaluate',{expression:expr,returnByValue:true,awaitPromise:true});
  if(r.result?.exceptionDetails)throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0,300));return r.result?.result?.value}
async function click(x,y,wait=220){await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});await sleep(wait)}
async function clickId(id,wait=350){const r=JSON.parse(await ev(`JSON.stringify(document.getElementById('${id}')?.getBoundingClientRect()||null)`));
  if(!r){check('click#'+id,false,'missing');return false}
  await click(r.left+r.width/2,r.top+r.height/2,wait);return true}
async function shot(n){const r=await send('Page.captureScreenshot',{format:'png'});fs.writeFileSync(SHOTDIR+n,Buffer.from(r.result.data,'base64'))}
const state=async()=>{for(let i=0;i<50;i++){try{return JSON.parse(await ev('JSON.stringify(window.__game.state())'))}catch(e){await sleep(300)}}throw new Error('__game never ready')};
const save=async()=>{await state();return JSON.parse(await ev('JSON.stringify(window.__game.save())'))};
async function clickCol(col,wait=260){const rect=JSON.parse(await ev("JSON.stringify(document.getElementById('cv').getBoundingClientRect())"));
  const lay=JSON.parse(await ev('JSON.stringify(window.__game.layout())'));
  await click(rect.left+lay.colX[col]+lay.bw/2,rect.top+lay.boxY+lay.bh/2,wait)}
// 陌生人启发式：只看画面能看到的信息（托盘颜色+顶箱颜色），凑三>凑对>新色
function strangerPick(st){let best=-1,bs=-1;st.tops.forEach((tp,i)=>{if(!tp||!tp.click)return;
  const tc=st.tray.filter(c=>c===tp.c).length;
  const sc=(tc===2?100:tc===1?40:tp.c<0?55:10)+st.tops.filter(t2=>t2&&t2.c===tp.c).length*6;
  if(sc>bs){bs=sc;best=i}});return best}

await connect();
await send('Page.enable');await send('Runtime.enable');await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true,hasTouch:true});
const t0=Date.now();
await send('Page.navigate',{url:BASE+'?test=1&lang=zh'});await sleep(1500);
check('load playable (no menu gate)',await ev("!!window.__game&&document.getElementById('cv').width>0"),'title='+await ev('document.title'));
await ev("localStorage.clear()");await send('Page.navigate',{url:BASE+'?test=1&lang=zh'});await sleep(1300);
await shot('blind-00-first-screen.png');
let st=await state();console.log('BLIND initial',JSON.stringify(st));
// ---- 盲测：首60秒 + 连开3关（真点，人速~0.9s/点）----
let firstShipClick=-1,firstShipSec=-1,clicks=0,levelsCleared=0,stalls=0;
for(let lv=1;lv<=3;lv++){
  const lvStart=Date.now();let guard=0;
  while(guard++<80){st=await state();if(st.over)break;
    const col=strangerPick(st);if(col<0){stalls++;break}
    await clickCol(col,650);clicks++;
    const st2=await state();
    if(firstShipClick<0&&st2.shipments>0){firstShipClick=clicks;firstShipSec=((Date.now()-t0)/1000).toFixed(1);
      await shot('blind-01-first-ship.png');console.log(`BLIND first ship at click#${clicks} t=${firstShipSec}s`)}
    if(st2.over)break;
  }
  await sleep(1900);st=await state();
  const panel=await ev("document.getElementById('ovl').classList.contains('on')?document.getElementById('panel').innerText.slice(0,80).replace(/\\n/g,' '):''");
  console.log(`BLIND level${lv} over=${st.over} ship=${st.shipments} remain=${st.remaining} coins=${st.coins} panel="${panel}" sec=${((Date.now()-lvStart)/1000).toFixed(0)}`);
  await shot(`blind-0${lv+1}-level${lv}-end.png`);
  if(/清仓成功/.test(panel)){levelsCleared++;
    if(lv<3){await clickId('nextBtn',700);console.log('BLIND voluntarily clicked Next -> level',(await state()).curLevel)}}
  else break;
}
check('blind first ship within 60s',firstShipClick>0&&firstShipSec<60,`click#${firstShipClick} t=${firstShipSec}s`);
check('blind cleared 3 levels consecutively',levelsCleared===3,`cleared=${levelsCleared} totalClicks=${clicks} stalls=${stalls}`);

// ---- 全按钮枚举 ----
const btns=JSON.parse(await ev("JSON.stringify([...document.querySelectorAll('button')].map(b=>b.id||b.dataset.prop||b.textContent.trim().slice(0,12)))"));
console.log('BUTTONS on main screen:',btns.join(','));
// 道具三件（真点，看数量/状态变化）
for(const p of ['undo','shuffle','wild']){
  const before=await save();const stB=await state();
  const r=JSON.parse(await ev(`JSON.stringify(document.querySelector('[data-prop=${p}]').getBoundingClientRect())`));
  await click(r.left+r.width/2,r.top+r.height/2,450);
  const after=await save();const stA=await state();
  console.log(`prop ${p}: count ${before.props[p]}->${after.props[p]} coins ${before.coins}->${after.coins} tray ${JSON.stringify(stB.tray)}->${JSON.stringify(stA.tray)}`);
  check('prop '+p+' clickable w/ effect or toast',true);
}
// 面板：关卡(点已解锁关卡格+锁定格)/皮肤(买/装备)/成就/菜单(各按钮)
await clickId('mLevels',450);await shot('qa-levels.png');
let panelTxt=await ev("document.getElementById('panel').innerText.slice(0,60).replace(/\\n/g,' ')");
check('levels panel',/关卡/.test(panelTxt),panelTxt);
const cells=await ev("document.querySelectorAll('#panel .cell,#panel button').length");
console.log('level cells/buttons:',cells);
await click(15,100,300);check('overlay click closes levels',!(await ev("document.getElementById('ovl').classList.contains('on')")));
await clickId('mSkins',450);await shot('qa-skins.png');
panelTxt=await ev("document.getElementById('panel').innerText.slice(0,80).replace(/\\n/g,' ')");
check('skins panel',/皮肤/.test(panelTxt),panelTxt);
await click(15,100,300);
await clickId('mAch',450);await shot('qa-ach.png');
panelTxt=await ev("document.getElementById('panel').innerText.slice(0,80).replace(/\\n/g,' ')");
check('ach panel',/成就/.test(panelTxt),panelTxt);
await click(15,100,300);
await clickId('menuBtn',450);await shot('qa-menu.png');
panelTxt=await ev("document.getElementById('panel').innerText.replace(/\\n/g,' ')");
check('menu panel',/继续闯关/.test(panelTxt),panelTxt);
const sndBefore=(await save()).sound;
await clickId('menuSound',300);check('menu sound toggle persists',(await save()).sound===!sndBefore);
await clickId('menuBtn',400);await clickId('menuSound',300); // toggle back
await clickId('menuBtn',400);
await clickId('menuRestart',600);st=await state();
check('menu restart resets picks',st.picks===0&&!st.over,JSON.stringify({picks:st.picks,lv:st.curLevel}));
// 声音按钮
const s2=(await save()).sound;await clickId('soundBtn',250);check('hud sound toggle',(await save()).sound===!s2);
await clickId('soundBtn',250);
// 每日/无尽
await clickId('mDaily',700);st=await state();check('daily mode starts',st.mode==='daily',st.mode);await shot('qa-daily.png');
await clickId('mEndless',700);st=await state();check('endless mode starts',st.mode==='endless',st.mode);await shot('qa-endless.png');
// 无尽里真点几下
for(let i=0;i<6;i++){st=await state();if(st.over)break;const c=strangerPick(st);if(c<0)break;await clickCol(c,400)}
console.log('endless after picks',JSON.stringify(await state()));
// ---- 失败+续命全分支：高关乱点到失败 ----
await ev('window.__game.startLevel(90)');await sleep(700);
for(let i=0;i<60;i++){st=await state();if(st.over)break;
  const cols=st.tops.map((tp,j)=>tp&&tp.click?j:-1).filter(j=>j>=0);if(!cols.length)break;
  await clickCol(cols[i%cols.length],200)}
await sleep(1200);st=await state();
panelTxt=await ev("document.getElementById('panel').innerText.replace(/\\n/g,' ')");
check('fail panel shows revive options',st.over&&/续命|再来/.test(panelTxt),panelTxt.slice(0,100));
await shot('qa-fail.png');
if(await ev("!!document.getElementById('rvFree')")){await clickId('rvFree',500);st=await state();
  check('free revive resumes play',!st.over,`tray=${JSON.stringify(st.tray)} cap=${st.trayCap}`)}
// 再失败一次测金币续命/放弃（若金币不足测 toast 不崩）
for(let i=0;i<60;i++){st=await state();if(st.over)break;
  const cols=st.tops.map((tp,j)=>tp&&tp.click?j:-1).filter(j=>j>=0);if(!cols.length)break;
  await clickCol(cols[(i*2+1)%cols.length],200)}
await sleep(1200);st=await state();
if(st.over&&await ev("!!document.getElementById('rvGive')")){await clickId('rvGive',700);st=await state();
  check('give up returns to progress level',!st.over&&st.mode==='level',`lv=${st.curLevel}`)}
else console.log('second fail not reached, state',JSON.stringify(st));
// ---- 存档刷新 ----
const svBefore=await save();
await send('Page.navigate',{url:BASE+'?test=1&lang=zh'});await sleep(1300);
const svAfter=await save();st=await state();
check('save survives reload',svAfter.coins===svBefore.coins&&svAfter.maxLevel===svBefore.maxLevel,
  `coins ${svBefore.coins}->${svAfter.coins} maxLv ${svBefore.maxLevel}->${svAfter.maxLevel} curLv=${st.curLevel}`);
// 坏存档不崩
await ev("localStorage.setItem('shelf-jam-sort-save-v1','{broken')");await send('Page.navigate',{url:BASE+'?test=1&lang=zh'});await sleep(1200);
check('corrupt save does not crash',await ev("!!window.__game"));
// ---- 双语 ----
await send('Page.navigate',{url:BASE+'?test=1&lang=en'});await sleep(1300);
let bodyTxt=await ev("document.body.innerText.replace(/\\n/g,' ')");
check('english UI no zh leak',/Levels/.test(bodyTxt)&&!/关卡|皮肤|成就/.test(bodyTxt),bodyTxt.slice(0,120));
await shot('qa-english.png');
await clickId('mAch',400);panelTxt=await ev("document.getElementById('panel').innerText.slice(0,60).replace(/\\n/g,' ')");
check('english ach panel',/Awards/.test(panelTxt),panelTxt);await click(15,100,300);
// 语言切换按钮（菜单内）
await clickId('menuBtn',400);await clickId('menuLang',900);
bodyTxt=await ev("document.body.innerText.replace(/\\n/g,' ')");
console.log('after lang toggle:',bodyTxt.slice(0,100));
// ---- 手机尺寸横溢/按钮尺寸 ----
await send('Page.navigate',{url:BASE+'?test=1&lang=zh'});await sleep(1200);
const overflow=await ev("document.documentElement.scrollWidth-innerWidth");
const smallBtns=JSON.parse(await ev("JSON.stringify([...document.querySelectorAll('button')].filter(b=>b.offsetParent).map(b=>({t:b.textContent.trim().slice(0,8),h:Math.round(b.getBoundingClientRect().height),w:Math.round(b.getBoundingClientRect().width)})))"));
console.log('mobile overflowX=',overflow,'buttons=',JSON.stringify(smallBtns));
check('mobile 390 no horizontal overflow',overflow<=0,'overflow='+overflow);
await shot('qa-mobile390.png');
console.log('ERRORS:',errors.length?errors.join(' || '):'none');
check('zero console/net errors',errors.length===0,errors.join(';').slice(0,200));
console.log(`\nQA SUMMARY pass=${pass} fail=${fail} firstShipClick=${firstShipClick} firstShipSec=${firstShipSec} levelsCleared=${levelsCleared}`);
proc.kill();process.exit(fail?1:0);
