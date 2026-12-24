const fs=require('fs');const html=fs.readFileSync('index.html','utf8');
fs.writeFileSync('/tmp/logic.js',html.match(/\/\*LOGIC-START\*\/([\s\S]*?)\/\*LOGIC-END\*\//)[1]);
const L=require('/tmp/logic.js');
for(const lv of [1,10,11,20,35,60,90,120]){
  const p=L.levelParams(lv);const res={random:0,greedy:0,smart:0};let ok=0,ms=0,maxMs=0;const N=200;
  for(let i=0;i<N;i++){const t0=Date.now();const lvl=L.genLevel(lv*100000+i*131,p);
    const dt=Date.now()-t0;ms+=dt;maxMs=Math.max(maxMs,dt);
    if(!lvl)continue;ok++;
    for(const s of['random','greedy','smart'])if(L.botPlay(lvl,s,L.mulberry32(i*17+lv)).win)res[s]++;}
  console.log(`L${lv} c${p.colors} cols${p.cols} tr${p.triples} jam${p.jam.toFixed(2)} gen${ok}/${N} avg${(ms/N).toFixed(1)}ms max${maxMs}ms random${ok?res.random/ok*100|0:0}% greedy${ok?res.greedy/ok*100|0:0}% smart${ok?res.smart/ok*100|0:0}%`);
}
