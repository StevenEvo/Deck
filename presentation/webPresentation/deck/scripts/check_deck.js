// node shoot.js <deck.html|http-url> <outdir> [--theme dark|light|both]
//               [--palette id|all] [--only 3:0,3:2] [--static] [--modes]
//               [--sheet] [--per-sheet 6] [--film 4:2 [--film-frames 8] [--film-ms 3000]]
// --sheet also writes contact sheets (sheet-<theme>-NN.png, 3 columns, flagged tiles outlined red)
// so a whole deck can be reviewed in a handful of images instead of one image per step.
// --film F:S films the move or transition that arrives at frame F step S (1-based frame) as one filmstrip
// (film-<theme>-F-S.png) plus its camera path (film-<theme>-F-S.json). The camera is sampled on a fake clock,
// so it is exact; CSS entrances and overlays are scrubbed to the same instant.
const fs=require('fs'),path=require('path');
const {pathToFileURL}=require('url'),{createRequire}=require('module');
const args=process.argv.slice(2);
const flag=(k,d)=>{const i=args.indexOf(k);return i<0?d:args.splice(i,2)[1]};
const bool=k=>{const i=args.indexOf(k);if(i<0)return false;args.splice(i,1);return true};
const theme=flag('--theme','both'),palette=flag('--palette',null),only=flag('--only',''),staticMode=bool('--static'),modes=bool('--modes');
const sheet=bool('--sheet'),perSheet=Math.max(1,parseInt(flag('--per-sheet','6'),10)||6);
const film=flag('--film',null),filmN=Math.max(2,parseInt(flag('--film-frames','8'),10)||8),filmMs=Math.max(200,parseInt(flag('--film-ms','3000'),10)||3000);
const [deck,outdir]=args;
if(!deck||!outdir||!['dark','light','both'].includes(theme)){
  console.error('usage: node shoot.js <deck.html|http-url> <outdir> [--theme dark|light|both] [--only 3:0,3:2] [--static] [--modes] [--sheet] [--per-sheet 6] [--film F:S]');process.exit(1);
}
let chromium;
for(const req of [createRequire(path.join(process.cwd(),'deck-check.js')),require]){
  for(const name of ['playwright-core','playwright']){try{chromium=req(name).chromium;break}catch{}}
  if(chromium)break;
}
if(!chromium)throw new Error('Install playwright-core in a check directory, then run this script from there.');
fs.mkdirSync(outdir,{recursive:true});
const base=/^https?:\/\//.test(deck)?new URL(deck):pathToFileURL(path.resolve(deck));
const url=(t,mode,pal)=>{const u=new URL(base);u.hash='';['print','presenter','embed'].forEach(k=>u.searchParams.delete(k));u.searchParams.set('theme',t);if(pal)u.searchParams.set('palette',pal);if(staticMode)u.searchParams.set('static','1');if(mode)u.searchParams.set(mode,'');return u.href};
async function launch(){for(const channel of ['msedge','chrome',undefined]){try{return await chromium.launch(channel?{channel}:{})}catch{}}throw new Error('No Chrome, Edge or installed Chromium found.')}
async function contactSheets(browser,tiles,prefix,opt={}){
  const cols=opt.cols||3,tileW=opt.tileW||640,per=opt.per||perSheet,files=[];
  for(let i=0;i<tiles.length;i+=per){
    const group=tiles.slice(i,i+per),page=await browser.newPage({viewport:{width:cols*tileW+(cols+1)*8,height:600}});
    const cells=group.map(t=>`<figure style="margin:0;outline:${t.flag?'4px solid #e11':'1px solid #8886'};position:relative"><img src="data:image/png;base64,${t.buf.toString('base64')}" style="display:block;width:${tileW}px">`
      +`<figcaption style="position:absolute;left:0;top:0;background:#000c;color:#fff;font:600 15px system-ui;padding:2px 8px">${t.label}${t.flag?' ⚠':''}</figcaption></figure>`).join('');
    await page.setContent(`<body style="margin:0;padding:8px;background:#777"><div style="display:grid;grid-template-columns:repeat(${cols},${tileW}px);gap:8px">${cells}</div></body>`);
    const file=`${prefix}-${String(files.length+1).padStart(2,'0')}.png`;
    await page.screenshot({path:file,fullPage:true});await page.close();files.push(file);
  }
  return files;
}
async function filmstrip(browser,report){
  const [tf,ts]=film.split(':').map(Number),f=tf-1,t=theme==='both'?'dark':theme,pal=palette&&palette!=='all'?palette:null;
  const u=new URL(url(t,null,pal));u.searchParams.delete('static');
  const p=await browser.newPage({viewport:{width:1600,height:900}});
  p.on('pageerror',e=>report.errors.push(`[film] ${e.message}`));
  await p.clock.install({time:0});await p.goto(u.href);await p.waitForFunction(()=>!!(window.deck||window.__deck));await p.evaluate(()=>document.fonts.ready);
  const steps=await p.evaluate(()=>(window.deck||window.__deck).steps);
  if(!Number.isInteger(f)||!Number.isInteger(ts)||f<0||f>=steps.length||ts<0||ts>steps[f])throw new Error(`Invalid --film ${film}`);
  let pf=f,ps=ts-1;if(ps<0){pf=f-1;if(pf<0)throw new Error('--film needs a move to film: frame 1 step 0 has no previous position');ps=steps[pf]}
  await p.clock.runFor(1500);
  await p.evaluate(([a,b])=>(window.deck||window.__deck).go(a,b),[pf,ps]);await p.clock.runFor(6000);
  await p.clock.pauseAt(await p.evaluate(()=>Date.now())+10);
  await p.evaluate(()=>{(window.deck||window.__deck).next();window.__film=document.getAnimations().filter(a=>a.effect&&a.effect.getComputedTiming().iterations!==Infinity);window.__film.forEach(a=>a.pause())});
  const tiles=[],samples=[];let now=0;
  for(let i=0;i<filmN;i++){
    const at=Math.round(i*filmMs/(filmN-1));await p.clock.runFor(at-now);now=at;
    await p.evaluate(ms=>{window.__film.forEach(a=>{try{a.currentTime=ms}catch(e){}})},at);
    const c=await p.evaluate(()=>(window.deck||window.__deck).cam());samples.push({t:at,x:+c.x.toFixed(1),y:+c.y.toFixed(1),s:+c.s.toFixed(4),r:+(c.r||0).toFixed(3)});
    tiles.push({buf:await p.screenshot(),label:`${at}ms · s ${c.s.toFixed(2)} · r ${(c.r||0).toFixed(1)}°`,flag:false});
  }
  const base=path.join(outdir,`film-${pal?pal+'-':''}${t}-${tf}-${ts}`);
  const files=await contactSheets(browser,tiles,base,{cols:4,tileW:480,per:filmN});
  fs.writeFileSync(base+'.json',JSON.stringify({deck,from:[pf+1,ps],to:[tf,ts],ms:filmMs,theme:t,palette:pal,samples},null,2)+'\n');
  const peakS=Math.max(...samples.map(q=>q.s)),peakR=Math.max(...samples.map(q=>Math.abs(q.r)));
  console.log(`film: ${files[0]}\npath: ${base}.json (frame ${pf+1}:${ps} to ${tf}:${ts}; peak scale ${peakS}, peak roll ${peakR}°)`);
  await p.close();
}
(async()=>{
  const browser=await launch(),report={deck,static:staticMode,captures:[],sheets:[],errors:[],warnings:[],modes:[]};
  try{
    if(film){await filmstrip(browser,report);return}
    let palettes=[palette];
    if(palette){const probe=await browser.newPage();await probe.goto(url('dark'));await probe.waitForFunction(()=>!!(window.deck||window.__deck));
      const ids=await probe.evaluate(()=>(window.deck||window.__deck).palettes||['base']);await probe.close();
      if(palette==='all')palettes=ids;else if(!ids.includes(palette))throw new Error('Unknown palette: '+palette);}
    for(const pal of palettes){
    for(const t of theme==='both'?['dark','light']:[theme]){
      const p=await browser.newPage({viewport:{width:1600,height:900}});
      p.on('pageerror',e=>report.errors.push(`[${t}] ${e.message}`));
      p.on('console',m=>{if(m.type()==='error')report.errors.push(`[${t}] ${m.text()}`)});
      await p.goto(url(t,null,pal));await p.waitForFunction(()=>!!(window.deck||window.__deck));await p.evaluate(()=>document.fonts.ready);
      const steps=await p.evaluate(()=>(window.deck||window.__deck).steps);
      const list=only?only.split(',').map(x=>x.split(':').map(Number)).map(([f,s])=>[f-1,s]):steps.flatMap((n,f)=>Array.from({length:n+1},(_,s)=>[f,s]));
      const tiles=[];
      for(const [f,s] of list){
        if(!Number.isInteger(f)||!Number.isInteger(s)||f<0||f>=steps.length||s<0||s>steps[f])throw new Error(`Invalid capture ${f+1}:${s}`);
        const name=`${pal?pal+'-':''}${t}-${String(f+1).padStart(2,'0')}-${s}`;
        await p.evaluate(([f,s])=>(window.deck||window.__deck).go(f,s),[f,s]);
        const finale=await p.locator('#stage').evaluate(e=>e.classList.contains('lightsout'));
        await p.waitForTimeout(staticMode?100:finale?6500:4400);
        const buf=await p.screenshot({path:path.join(outdir,name+'.png')});
        const warnings=await p.evaluate(()=>{
          const api=window.deck||window.__deck;if(document.querySelector('#stage.lightsout')||Math.abs(api.cam().s-1)>.01)return [];
          const st=document.querySelector('#stage').getBoundingClientRect(),k=st.width/1600,out=[];
          const visible=e=>{for(let a=e;a&&a!==document.body;a=a.parentElement){const c=getComputedStyle(a);if(c.display==='none'||c.visibility==='hidden'||+c.opacity===0)return false}return true};
          document.querySelectorAll('.frame.is-active .in :is(h1,h2,h3,p,li,b,span,text)').forEach(e=>{
            if(e.closest('.od,.cd-sr')||!visible(e)||!e.textContent.trim())return;const range=document.createRange();range.selectNodeContents(e);
            const r=e instanceof SVGElement?e.getBoundingClientRect():range.getBoundingClientRect();if(!r.width)return;
            const x=(r.left-st.left)/k,y=(r.top-st.top)/k,w=r.width/k,h=r.height/k;
            if(x<20||y<16||x+w>1580||y+h>884)out.push(`${e.textContent.trim().slice(0,55)} at ${Math.round(x)},${Math.round(y)} ${Math.round(w)}×${Math.round(h)}`);
          });return [...new Set(out)];
        });
        if(sheet)tiles.push({buf,label:`${f+1}:${s}`,flag:warnings.length>0});
        report.captures.push({name,frame:f+1,step:s,theme:t,palette:pal,finale});report.warnings.push(...warnings.map(w=>`[${name}] ${w}`));
      }
      if(sheet&&tiles.length)report.sheets.push(...await contactSheets(browser,tiles,path.join(outdir,`sheet-${pal?pal+'-':''}${t}`)));
      if(modes){
        await p.goto(url(t,null,pal));await p.waitForFunction(()=>!!(window.deck||window.__deck));
        const hasOverview=await p.evaluate(()=>typeof (window.deck||window.__deck).overview==='function');
        if(hasOverview){
          for(const exit of ['o','Escape']){
            await p.keyboard.press('End');
            const wasFinale=await p.locator('#stage').evaluate(e=>e.classList.contains('lightsout'));
            await p.keyboard.press('o');
            const entered=await p.locator('#stage').evaluate(e=>e.classList.contains('overview'));
            await p.keyboard.press(exit);
            const restored=await p.locator('#stage').evaluate(e=>!e.classList.contains('overview')&&e.classList.contains('lightsout'));
            if(!entered||(wasFinale&&!restored))report.errors.push(`[${t}] overview did not restore finale via ${exit}`);
            report.modes.push({theme:t,mode:'overview-return',exit,wasFinale,entered,restored});
          }
          const before=await p.evaluate(()=>({pos:(window.deck||window.__deck).get(),light:document.documentElement.classList.contains('light')}));
          await p.getByRole('button',{name:'Light or dark (T)',exact:true}).press('Enter');
          const after=await p.evaluate(()=>({pos:(window.deck||window.__deck).get(),light:document.documentElement.classList.contains('light')}));
          const ok=before.light!==after.light&&JSON.stringify(before.pos)===JSON.stringify(after.pos);
          if(!ok)report.errors.push(`[${t}] keyboard theme button changed slide or failed to toggle theme`);
          report.modes.push({theme:t,mode:'keyboard-theme',ok});
        }
        await p.goto(url(t,'print',pal));const frames=await p.locator('.frame').count();
        if(frames!==steps.length)report.errors.push(`[${t}] print: expected ${steps.length} frames, found ${frames}`);
        report.modes.push({theme:t,mode:'print',palette:pal,frames});await p.goto(url(t,'presenter',pal));
        await p.getByRole('button',{name:'Start',exact:true}).waitFor();
        const pos=await p.locator('.pv-top .pos').textContent();
        await p.getByRole('button',{name:'Start',exact:true}).press('Enter');
        const started=await p.getByRole('button',{name:'Pause',exact:true}).count()===1&&pos===await p.locator('.pv-top .pos').textContent();
        if(!started)report.errors.push(`[${t}] presenter Start key activation navigated or failed`);
        await p.screenshot({path:path.join(outdir,`${pal?pal+'-':''}${t}-presenter.png`)});
        report.modes.push({theme:t,mode:'presenter',iframes:await p.locator('iframe').count()});
      }
      await p.close();
    }
    }
  }finally{await browser.close();fs.writeFileSync(path.join(outdir,'report.json'),JSON.stringify(report,null,2)+'\n')}
  console.log(`${report.captures.length} captures, ${report.errors.length} errors, ${report.warnings.length} layout warnings; ${path.join(outdir,'report.json')}`);
  report.sheets.forEach(f=>console.log('sheet: '+f));
  report.errors.slice(0,20).forEach(e=>console.log('error: '+e));
  report.warnings.slice(0,20).forEach(w=>console.log('warn: '+w));
  if(report.errors.length)process.exitCode=1;
})().catch(e=>{console.error(e.stack);process.exitCode=1});
