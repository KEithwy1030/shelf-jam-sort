// 补充回归：道具实效/皮肤购买/关卡格/金币续命/无尽失败/中后段翻盘证据
import {spawn} from 'child_process';import fs from 'fs';
const CHROME=process.env.HOME+'/.cache/ms-playwright/chromium_headless_shell-1260/chrome-headless-shell-linux64/chrome-headless-shell';
const BASE=process.argv[2]||('file://'+process.env.HOME+'/workspace/research/ai-game-factory/shelf-jam-sort/index.html');
const proc=spawn(CHROME,['--headless','--no-sandbox','--disable-gpu','--remote-debugging-port=9342','--window-size=390,844','--user-data-dir=/tmp/sjs-qa2','about:blank'],{stdio:'ignore'});
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
let ws,msgId=0;const pending=new Map();const errors=[];let pass=0,fail=0;
const check=(n,ok,x='')=>{ok?pass++:fail++;console.log(`${ok?'PASS':'FAIL'} ${n} ${x}`)};
async function connect(){for(let i=0;i<60;i++){try{const r=await fetch('http://127.0.0.1:9342/json/list');
  const page=(await r.json()).find(t=>t.type==='page');
  if(page){ws=new WebSocket(page.webSocketDebuggerUrl);await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej});
    ws.onmessage=e=>{const m=JSON.parse(e.data);
      if(m.id&&pending.has(m.id)){pending.get(m.id)(m);pending.delete(m.id)}
      if(m.method==='Runtime.exceptionThrown')errors.push('exc:'+(m.params.exceptionDetails.exception?.description||''));
      if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')errors.push('console');
      if(m.method==='Network.loadingFailed')errors.push('netfail')};
    return}}catch(e){}await sleep(200)}throw new Error('no chrome')}
const send=(m,p={})=>new Promise(res=>{const id=++msgId;pending.set(id,res);ws.send(JSON.stringify({id,method:m,params:p}))});
async function ev(x){const r=await send('Runtime.evaluate',{expression:x,returnByValue:true,awaitPromise:true});
  if(r.result?.exceptionDetails)throw new Error(JSON.stringify(r.result.exceptionDetails).slice(0,300));return r.result?.result?.value}
async function click(x,y,w=250){await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',clickCount:1});
  await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',clickCount:1});await sleep(w)}
async function clickSel(sel,w=350){const r=JSON.parse(await ev(`JSON.stringify(document.querySelector('${sel}')?.getBoundingClientRect()||null)`));
  if(!r){check('click '+sel,false,'missing');return}await click(r.left+r.width/2,r.top+r.height/2,w)}
const state=async()=>{for(let i=0;i<50;i++){try{return JSON.parse(await ev('JSON.stringify(window.__game.state())'))}catch(e){await sleep(300)}}throw new Error('__game never ready')};
const save=async()=>{await state();return JSON.parse(await ev('JSON.stringify(window.__game.save())'))};
async function clickCol(col,w=180){const rect=JSON.parse(await ev("JSON.stringify(document.getElementById('cv').getBoundingClientRect())"));
  const lay=JSON.parse(await ev('JSON.stringify(window.__game.layout())'));
  await click(rect.left+lay.colX[col]+lay.bw/2,rect.top+lay.boxY+lay.bh/2,w)}
function pick(st){let best=-1,bs=-1;st.tops.forEach((tp,i)=>{if(!tp||!tp.click)return;
  const tc=st.tray.filter(c=>c===tp.c).length;
  const sc=(tc===2?100:tc===1?40:tp.c<0?55:10)+st.tops.filter(t2=>t2&&t2.c===tp.c).length*6;
  if(sc>bs){bs=sc;best=i}});return best}
async function shot(n){const r=await send('Page.captureScreenshot',{format:'png'});
  fs.writeFileSync(process.env.HOME+'/workspace/research/ai-game-factory/shelf-jam-sort/shots/'+n,Buffer.from(r.result.data,'base64'))}

await connect();await send('Page.enable');await send('Runtime.enable');await send('Network.enable');
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:2,mobile:true,hasTouch:true});
await send('Page.navigate',{url:BASE+'?test=1&lang=zh'});await sleep(1200);
await ev('localStorage.clear()');await send('Page.navigate',{url:BASE+'?test=1&lang=zh'});await sleep(1200);
// 道具实效：先点2箱，再撤销/万能/洗牌
let st=await state();await clickCol(pick(st));st=await state();await clickCol(pick(st));st=await state();
console.log('before props tray',JSON.stringify(st.tray),'picks',st.picks);
await clickSel('[data-prop=undo]',400);let sv=await save();st=await state();
check('undo prop works',sv.props.undo===2&&st.picks===1,`undo=${sv.props.undo} picks=${st.picks} tray=${JSON.stringify(st.tray)}`);
await clickSel('[data-prop=wild]',400);sv=await save();st=await state();
check('wild prop works',sv.props.wild===0,`wild=${sv.props.wild} tray=${JSON.stringify(st.tray)} ship=${st.shipments}`);
const topsBefore=JSON.stringify((await state()).tops.map(t=>t&&t.c));
await clickSel('[data-prop=shuffle]',500);sv=await save();st=await state();
check('shuffle prop works',sv.props.shuffle===1,`shuffle=${sv.props.shuffle} tops ${topsBefore}->${JSON.stringify(st.tops.map(t=>t&&t.c))}`);
// 皮肤购买（给足金币走真实存档路径：先打关攒太慢，直接改存档后刷新——仅测购买分支）
await ev(`(()=>{const k='shelf-jam-sort-save-v1';const s=JSON.parse(localStorage.getItem(k));s.coins=1000;s.maxLevel=30;localStorage.setItem(k,JSON.stringify(s))})()`);
await send('Page.navigate',{url:BASE+'?test=1&lang=zh'});await sleep(600);await state();await sleep(400);
await clickSel('#mSkins',400);
await clickSel('[data-skin="1"]',500);sv=await save();
check('skin buy+equip',sv.skinsOwned.includes(1)&&sv.skin===1&&sv.coins===1000-230,`coins=${sv.coins} skin=${sv.skin} owned=${sv.skinsOwned}`);
await click(15,100,300);
// 关卡格真点（已解锁20 / 锁定100）
await clickSel('#mLevels',400);
await clickSel('[data-lv="20"]',700);st=await state();
check('level cell jump',st.curLevel===20&&!st.over,`lv=${st.curLevel}`);
await clickSel('#mLevels',400);
const lockedVisible=await ev(`(()=>{const b=document.querySelector('[data-lv="100"]');b.scrollIntoView();return b.getBoundingClientRect().top})()`);
await sleep(200);await clickSel('[data-lv="100"]',400);st=await state();
check('locked cell denied, stays',st.curLevel===20,`lv=${st.curLevel} panelOn=${await ev("document.getElementById('ovl').classList.contains('on')")}`);
await click(15,100,300);
// 中后段真打：L20/L35/L60 贪心真点，记翻盘(rescue)/连锁/胜负
for(const lv of [20,35,60]){
  await ev(`window.__game.startLevel(${lv})`);await sleep(600);
  const sv0=await save();let guard=0,maxTray=0;
  while(guard++<70){st=await state();if(st.over)break;maxTray=Math.max(maxTray,st.tray.length);
    const c=pick(st);if(c<0)break;await clickCol(c,150)}
  await sleep(1800);st=await state();const sv1=await save();
  const panel=await ev("document.getElementById('panel').innerText.slice(0,40).replace(/\\n/g,' ')");
  console.log(`MIDLATE L${lv} over=${st.over} ship=${st.shipments} remain=${st.remaining} maxTray=${maxTray} rescues+${sv1.stats.rescues-sv0.stats.rescues} bestCombo=${sv1.stats.bestCombo} panel="${panel}"`);
  await shot(`qa-late-L${lv}.png`);
  if(await ev("!!document.getElementById('nextBtn')"))await clickSel('#nextBtn',500);
  else if(await ev("!!document.getElementById('rvRetry')"))await clickSel('#rvRetry',500);
}
// 金币续命分支：L90乱点失败后点金币续命
await ev('window.__game.startLevel(90)');await sleep(600);
for(let i=0;i<60;i++){st=await state();if(st.over)break;
  const cols=st.tops.map((tp,j)=>tp&&tp.click?j:-1).filter(j=>j>=0);if(!cols.length)break;
  await clickCol(cols[i%cols.length],130)}
await sleep(1200);st=await state();sv=await save();
console.log('pre coin-revive over',st.over,'coins',sv.coins);
if(st.over&&await ev("!!document.getElementById('rvCoin')")){
  const c0=sv.coins,cap0=st.trayCap;await clickSel('#rvCoin',500);st=await state();sv=await save();
  check('coin revive -100 +1 slot resumes',!st.over&&sv.coins===c0-100&&st.trayCap===cap0+1,`coins ${c0}->${sv.coins} cap ${cap0}->${st.trayCap}`);
}else check('coin revive reachable',false,'not failed');
// 无尽失败面板+again
await clickSel('#mEndless',700);
for(let i=0;i<80;i++){st=await state();if(st.over)break;
  const cols=st.tops.map((tp,j)=>tp&&tp.click?j:-1).filter(j=>j>=0);if(!cols.length)break;
  await clickCol(cols[(i*3)%cols.length],110)}
await sleep(1500);st=await state();
const panel=await ev("document.getElementById('ovl').classList.contains('on')?document.getElementById('panel').innerText.replace(/\\n/g,' '):''");
console.log('endless end over',st.over,'panel',panel.slice(0,80));
if(/无尽结束/.test(panel)){check('endless fail panel',true);
  await clickSel('#againBtn',700);st=await state();check('endless again restarts',st.mode==='endless'&&!st.over)}
else console.log('endless not failed within guard (wave may have advanced)');
// 按钮高度复核
const hs=JSON.parse(await ev("JSON.stringify([...document.querySelectorAll('button')].filter(b=>b.offsetParent).map(b=>Math.round(b.getBoundingClientRect().height)))"));
check('all main buttons >=44px',Math.min(...hs)>=44,'heights='+hs.join(','));
console.log('ERRORS:',errors.length?errors.join('||'):'none');
check('zero errors supp',errors.length===0);
console.log(`SUPP SUMMARY pass=${pass} fail=${fail}`);
proc.kill();process.exit(fail?1:0);
