// node measure_moves.js <deck.html> [--screen=external|builtin|<n>] [--viewport=screen|window|<W>x<H>] [--runs=2]
//                       [--channel=msedge|chrome] [--browser=<executable>] [--only=neighbour,act,jump,finale,overview]
//
// Are the camera moves smooth on a real display? Opens a visible browser window on a real screen (never headless:
// headless has no real GPU), sizes the viewport to that screen, traces each move, and checks a smoothness bar: at most
// 5 compositor frames over 25 ms and at most 20 frames drawn with missing tiles per move. Exit 0 when every move
// passes every run, 1 when one fails, 2 on a usage error. macOS reads the screens through osascript; elsewhere pass
// --viewport=<W>x<H>. Run it from a directory with playwright-core, on the display you present from.
//
// The trap: a window of about 1918 px can pass where full screen fails, so the default viewport is
// the whole screen at its own pixel ratio. A presenter's own run at true fullscreen stays the final check.
const path=require('path'),fs=require('fs'),os=require('os'),{execFileSync}=require('child_process');
const {pathToFileURL}=require('url'),{createRequire}=require('module');
const BAR={slowMs:25,slowFrames:5,missingFrames:20};
const arg=(name,fallback)=>{const a=process.argv.find(x=>x.startsWith(`--${name}=`));return a?a.slice(name.length+3):fallback};
const deck=process.argv.slice(2).find(a=>!a.startsWith('--'));
if(!deck){console.error('usage: node measure_moves.js <deck.html> [--screen=external|builtin|<n>] [--viewport=screen|window|<W>x<H>] [--runs=2] [--only=neighbour,act,jump,finale,overview]');process.exit(2)}
const runs=Number(arg('runs','2')),viewport=arg('viewport','screen'),only=arg('only','neighbour,act,jump,finale,overview').split(',');
let chromium;
for(const req of [createRequire(path.join(process.cwd(),'deck-check.js')),require]){
  for(const name of ['playwright-core','playwright']){try{chromium=req(name).chromium;break}catch{}}
  if(chromium)break;
}
if(!chromium){console.error('Install playwright-core in a check directory, then run this script from there.');process.exit(2)}
const sleep=ms=>new Promise(r=>setTimeout(r,ms));

/* The screens as macOS knows them, top-left origin, primary first. */
function screens(){
  const js=`ObjC.import('AppKit');const s=$.NSScreen.screens;const out=[];
    for(let i=0;i<s.count;i++){const o=s.objectAtIndex(i);const f=o.frame;
      out.push({name:ObjC.unwrap(o.localizedName),x:f.origin.x,y:f.origin.y,w:f.size.width,h:f.size.height,dpr:o.backingScaleFactor})}
    JSON.stringify(out);`;
  try{
    const list=JSON.parse(execFileSync('osascript',['-l','JavaScript','-e',js]).toString());const top=list[0].h;
    return list.map((s,i)=>({...s,index:i,builtin:/built-in/i.test(s.name),left:s.x,top:top-(s.y+s.h)}));
  }catch{return []}
}
function pickScreen(all,want){
  if(!all.length)return null;
  if(/^\d+$/.test(want))return all[Number(want)];
  return want==='builtin'?all.find(s=>s.builtin):all.find(s=>!s.builtin)||all[0];
}

/* The moves, each as [setup, move]: setup lands the camera at rest, move starts the flight being measured. */
const MOVES={
  neighbour:{label:'step to a neighbouring frame',setup:api=>{const f=api.frames.findIndex((x,i)=>i>0&&!x.backup&&api.frames[i+1]&&api.frames[i+1].act===x.act);return [f,api.steps[f]]},move:api=>api.next()},
  act:{label:'act change',setup:api=>{const f=api.frames.findIndex((x,i)=>i>1&&!x.backup&&x.act!==api.frames[i-1].act);return [f-1,api.steps[f-1]]},move:api=>api.next()},
  jump:{label:'long jump (dive)',setup:()=>[0,0],move:api=>api.go(api.mainCount-2,0)},
  finale:{label:'finale world shot',setup:api=>{const f=api.mainCount-1;return [f,Math.max(0,api.steps[f]-1)]},move:api=>api.next()},
  overview:{label:'open the overview',setup:api=>{const f=Math.floor(api.mainCount/2);return [f,0]},move:api=>api.overview(true)},
};

async function rest(page){
  await page.waitForFunction(()=>{const st=document.querySelector('#stage');return st&&!st.classList.contains('flying')&&!document.documentElement.classList.contains('cd-wait')},null,{timeout:15000});
  await sleep(600);
}

async function measureRun(url,screen){
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'deck-measure-'));
  const exe=arg('browser',null),channel=arg('channel',null);
  const opts={headless:false,viewport:null,
    args:[...(screen?[`--window-position=${screen.left},${screen.top}`,`--window-size=${screen.w},${screen.h}`]:[]),'--no-first-run','--no-default-browser-check']};
  /* the browser asked for, else Edge, Chrome, then Playwright's own Chromium: the same order as check_deck.js */
  const tries=exe?[{executablePath:exe}]:channel?[{channel}]:[{channel:'msedge'},{channel:'chrome'},{}];
  let ctx=null,lastError;
  for(const t of tries){try{ctx=await chromium.launchPersistentContext(dir,{...opts,...t});ctx._label=t.executablePath||t.channel||'bundled Chromium';break}catch(e){lastError=e}}
  if(!ctx)throw lastError;
  const results=[];
  try{
    const page=ctx.pages()[0]||await ctx.newPage();
    const cdp=await ctx.newCDPSession(page);
    if(viewport!=='window'){
      const [w,h]=viewport==='screen'?(screen?[screen.w,screen.h]:[1920,1080]):viewport.split('x').map(Number);
      await cdp.send('Emulation.setDeviceMetricsOverride',{width:w,height:h,deviceScaleFactor:0,mobile:false});
    }
    await page.goto(url);
    await page.waitForFunction(()=>!!(window.deck||window.__deck));
    await rest(page);
    const where=await page.evaluate(()=>({w:innerWidth,h:innerHeight,dpr:devicePixelRatio}));
    for(const key of only){
      const m=MOVES[key];if(!m){console.error(`unknown move: ${key}`);process.exit(2)}
      const [f,s]=await page.evaluate(`(${m.setup.toString()})(window.deck||window.__deck)`);
      if(f<0){results.push({key,label:m.label,skipped:'this deck has no such move'});continue}
      await page.evaluate(([f,s])=>{const api=window.deck||window.__deck;if(document.querySelector('#stage.overview'))api.overview(false);api.go(f,s)},[f,s]);
      await rest(page);await sleep(800);
      const events=[];const collect=e=>events.push(...e.value);cdp.on('Tracing.dataCollected',collect);
      await cdp.send('Tracing.start',{transferMode:'ReportEvents',traceConfig:{includedCategories:['cc','viz','benchmark','blink.user_timing']}});
      await sleep(200);
      await page.evaluate(`performance.mark('deck-move-start');(${m.move.toString()})(window.deck||window.__deck)`);
      await page.waitForFunction(()=>document.querySelector('#stage').classList.contains('flying'),null,{timeout:2000}).catch(()=>{});
      await page.waitForFunction(()=>!document.querySelector('#stage').classList.contains('flying'),null,{timeout:10000}).catch(()=>{});
      await page.evaluate(()=>performance.mark('deck-move-end'));
      await sleep(300);
      const done=new Promise(r=>cdp.once('Tracing.tracingComplete',r));
      await cdp.send('Tracing.end');await done;cdp.off('Tracing.dataCollected',collect);
      const at=n=>{const e=events.find(x=>x.name===n);return e&&e.ts};
      const a=at('deck-move-start'),b=at('deck-move-end'),inMove=e=>e.ts>=a&&e.ts<=b;
      const draws=events.filter(e=>inMove(e)&&e.name==='Display::DrawAndSwap'&&e.ph==='X').map(e=>e.ts).sort((x,y)=>x-y);
      const gaps=draws.slice(1).map((t,i)=>(t-draws[i])/1000);
      const missing=events.filter(e=>inMove(e)&&e.name&&e.name.includes('CalculateRenderPasses')&&e.args)
        .map(e=>Number((Object.entries(e.args).find(([k])=>/missing/i.test(k))||[])[1])||0);
      const slow=gaps.filter(g=>g>BAR.slowMs).length,missingFrames=missing.filter(n=>n>0).length;
      const captured=a!==undefined&&b!==undefined&&draws.length>1;
      results.push({key,label:m.label,ms:captured?Math.round((b-a)/1000):0,frames:draws.length,slow,worst:gaps.length?Math.round(Math.max(...gaps)):0,
        missingFrames,captured,pass:captured&&slow<=BAR.slowFrames&&missingFrames<=BAR.missingFrames});
    }
    return {where,results,browser:ctx._label};
  }finally{await ctx.close().catch(()=>{});fs.rmSync(dir,{recursive:true,force:true})}
}

(async()=>{
  const want=arg('screen','external'),screen=pickScreen(screens(),want);
  if(!screen&&viewport==='screen')console.error('note: could not read the screens (not macOS?); measuring at 1920x1080. Pass --viewport=<W>x<H> for your display.');
  const url=pathToFileURL(path.resolve(deck)).href;
  console.log(`${screen?`${screen.name}: ${screen.w}x${screen.h} at ${screen.dpr}x`:'unknown screen'}. Bar per move: at most ${BAR.slowFrames} frames over ${BAR.slowMs} ms, at most ${BAR.missingFrames} frames missing tiles.`);
  let failed=0;
  for(let i=1;i<=runs;i++){
    const {where,results,browser}=await measureRun(url,screen);
    console.log(`run ${i}: ${browser}, viewport ${where.w}x${where.h}@${where.dpr}`);
    for(const r of results){
      if(r.skipped){console.log(`  skip  ${r.label}: ${r.skipped}`);continue}
      if(!r.pass)failed++;
      console.log(`  ${r.pass?'pass':'FAIL'}  ${r.label.padEnd(30)} ${String(r.ms).padStart(5)} ms  ${String(r.frames).padStart(4)} frames  ${String(r.slow).padStart(3)} over ${BAR.slowMs} ms (worst ${r.worst} ms)  ${String(r.missingFrames).padStart(3)} missing tiles${r.captured?'':'  (nothing captured)'}`);
    }
  }
  process.exit(failed?1:0);
})().catch(e=>{console.error(e.stack||e);process.exit(1)});
