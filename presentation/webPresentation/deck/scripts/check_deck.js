// node shoot.js <deck.html|http-url> <outdir> [--theme dark|light|both]
//               [--palette id|all] [--only 3:0,3:2] [--static] [--modes] [--no-contact] [--min-font 10] [--slow]
//               [--sheet] [--per-sheet 6] [--film 4:2 [--film-frames 8] [--film-ms 3000]]
// Writes one PNG per capture, contact sheets per palette and theme, and report.json.
// Any request other than the deck itself (or data:/blob:) is an error: a deck must run offline.
// --sheet also writes paged contact sheets (sheet-<theme>-NN.png, 3 columns, flagged tiles outlined red)
// so a whole deck can be reviewed in a handful of images instead of one image per step.
// --film F:S films the move or transition that arrives at frame F step S (1-based frame) as one filmstrip
// (film-<theme>-F-S.png) plus its camera path (film-<theme>-F-S.json). The camera is sampled on a fake clock,
// so it is exact; CSS entrances and overlays are scrubbed to the same instant.
const fs=require('fs'),path=require('path');
const {pathToFileURL}=require('url'),{createRequire}=require('module');
const args=process.argv.slice(2);
const flag=(k,d)=>{const i=args.indexOf(k);return i<0?d:args.splice(i,2)[1]};
const bool=k=>{const i=args.indexOf(k);if(i<0)return false;args.splice(i,1);return true};
const theme=flag('--theme','both'),palette=flag('--palette',null),only=flag('--only',''),staticMode=bool('--static'),modes=bool('--modes'),contact=!bool('--no-contact'),slow=bool('--slow'),minFont=+flag('--min-font','10');
const paged=bool('--sheet'),perSheet=Math.max(1,parseInt(flag('--per-sheet','6'),10)||6);
const film=flag('--film',null),filmN=Math.max(2,parseInt(flag('--film-frames','8'),10)||8),filmMs=Math.max(200,parseInt(flag('--film-ms','3000'),10)||3000);
const [deck,outdir]=args;
if(!deck||!outdir||!['dark','light','both'].includes(theme)){
  console.error('usage: node shoot.js <deck.html|http-url> <outdir> [--theme dark|light|both] [--palette id|all] [--only 3:0,3:2] [--static] [--modes] [--no-contact] [--min-font 10] [--slow] [--sheet] [--per-sheet 6] [--film F:S]');process.exit(1);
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
/* offline: the deck may load itself (also as ?embed/?presenter) and data:/blob: URLs, nothing else */
const self=u=>{try{const x=new URL(u);x.search='';x.hash='';const b=new URL(base);b.search='';b.hash='';return x.href===b.href}catch{return false}};
const offline=(page,label,report)=>page.on('request',r=>{const u=r.url();if(/^(data|blob|about):/.test(u)||self(u)||/^https?:\/\/[^/]+\/favicon\.ico$/.test(u))return;
  const msg=`[${label}] network request (deck is not self-contained): ${u.length>140?u.slice(0,140)+'…':u}`;if(!report.errors.includes(msg))report.errors.push(msg)});
/* contact sheet: every capture of one palette and theme on one image, labelled frame·step */
async function sheet(browser,file,tiles,cols,width){
  const h=Math.round(width*9/16),esc=x=>encodeURI(path.basename(x));
  const cells=tiles.map(t=>`<figure><img src="${esc(t.png)}"><figcaption>${t.label}</figcaption></figure>`).join('');
  const html=file.replace(/\.png$/,'.html');
  fs.writeFileSync(html,`<!doctype html><meta charset="utf-8"><style>body{margin:0;padding:8px;background:#0B0E14;display:grid;grid-template-columns:repeat(${cols},${width}px);gap:8px;
font:600 13px ui-monospace,Menlo,monospace;color:#C9D1DD}figure{margin:0}img{display:block;width:${width}px;height:${h}px;outline:1px solid #2A3140}
figcaption{padding:4px 2px 0}</style>${cells}`);
  const page=await browser.newPage({viewport:{width:cols*(width+8)+8,height:h+38},deviceScaleFactor:1});
  try{await page.goto(pathToFileURL(html).href);await page.evaluate(()=>Promise.all(Array.from(document.images,i=>i.decode().catch(()=>{}))));
    await page.screenshot({path:file,fullPage:true})}finally{await page.close();fs.rmSync(html,{force:true})}
}
/* Layout check, run in the page after each capture. Measures in frame units (1600×900) so zoomed builds are
   checked too. Kinds: margin (text past the frame's 20/16 px margin), cut (text clipped by an overflow box or an
   SVG viewport), crop (a zoomed build cuts off what it reveals), small (rendered text under --min-font px),
   (pixel checks on the captures are separate: report.visual, see pixelChecks)
   fit (data-fit text that does not fit even at its floor). */
function layoutCheck({step,minFont}){
  const api=window.deck||window.__deck,frame=document.querySelector('.frame.is-active');
  if(!frame||document.querySelector('#stage.lightsout'))return {found:[],readable:[]};
  const root=frame.querySelector(':scope > .in')||frame,stage=document.querySelector('#stage').getBoundingClientRect();
  const fr=frame.getBoundingClientRect(),kf=fr.width/1600,ks=stage.width/1600,cam=api.cam?api.cam().s:1,zoom=Math.abs(cam-1)>.01;
  const out=[],snip=t=>t.replace(/\s+/g,' ').trim().slice(0,55),px=v=>Math.round(v);
  const name=e=>e.tagName.toLowerCase()+(e.classList.length?'.'+Array.from(e.classList).slice(0,2).join('.'):'');
  const hidden=e=>{for(let a=e;a&&a!==document.body;a=a.parentElement){const c=getComputedStyle(a);if(c.display==='none'||c.visibility==='hidden'||+c.opacity<.05)return true}return false};
  const clips=c=>c.overflowX!=='visible'||c.overflowY!=='visible';
  const inFlow=(el,box)=>{for(let n=el;n&&n!==box;n=n.parentElement){const c=getComputedStyle(n);if(c.position==='absolute'||c.position==='fixed'||c.transform!=='none')return false}return true};
  const range=document.createRange(),walker=document.createTreeWalker(root,NodeFilter.SHOW_TEXT),done=new Set(),readable=[];
  for(let t=walker.nextNode();t;t=walker.nextNode()){
    const el=t.parentElement;
    if(!el||!t.textContent.trim()||el.closest('aside.notes,.ghost,[data-decor],script,style')||hidden(el))continue;
    range.selectNodeContents(t);const parts=Array.from(range.getClientRects()).filter(r=>r.width>.5&&r.height>.5);if(!parts.length)continue;
    const r={left:Math.min(...parts.map(q=>q.left)),top:Math.min(...parts.map(q=>q.top)),right:Math.max(...parts.map(q=>q.right)),bottom:Math.max(...parts.map(q=>q.bottom))};
    const text=snip(el.textContent),x=(r.left-fr.left)/kf,y=(r.top-fr.top)/kf,w=(r.right-r.left)/kf,h=(r.bottom-r.top)/kf;
    if(x<20||y<16||x+w>1580||y+h>884)out.push({kind:'margin',text,detail:`"${text}" runs past the frame margin at ${px(x)},${px(y)} ${px(w)}×${px(h)}`});
    for(let box=el;box&&box!==frame;box=box.parentElement){
      if(!clips(getComputedStyle(box)))continue;
      const b=box.getBoundingClientRect(),svg=box instanceof SVGSVGElement;let worst=null;
      for(const q of parts){
        const apart=q.right<=b.left||q.left>=b.right||q.bottom<=b.top||q.top>=b.bottom;
        if(apart&&!svg&&!inFlow(el,box))continue;/* a positioned window or pan hides it on purpose */
        const sides={top:b.top-q.top,bottom:q.bottom-b.bottom,left:b.left-q.left,right:q.right-b.right};
        const [side,by]=Object.entries(sides).sort((m,n)=>n[1]-m[1])[0];
        if(by/kf>Math.max(3,.2*q.height/kf)&&(!worst||by>worst.by))worst={side,by};
      }
      if(worst){out.push({kind:'cut',text,detail:`"${text}" is cut ${px(worst.by/kf)}px past the ${worst.side} edge of ${svg?'its SVG viewBox':name(box)}`});break}
    }
    if(!done.has(el)){done.add(el);
      const fs=parseFloat(getComputedStyle(el).fontSize)||0,svgText=el.closest('text');
      let size=fs*cam;
      if(svgText&&svgText.getScreenCTM){const m=svgText.getScreenCTM();size=fs*Math.hypot(m.a,m.b)/ks}
      if(size&&size<minFont-.05&&text.length>1)out.push({kind:'small',text,detail:`"${text}" renders at ${size.toFixed(1)}px, under the ${minFont}px minimum`});
      else if(zoom&&size>=minFont&&r.left>=stage.left&&r.top>=stage.top&&r.right<=stage.right&&r.bottom<=stage.bottom)readable.push(text);
    }
  }
  frame.querySelectorAll('[data-overflow]').forEach(e=>{if(hidden(e))return;const text=snip(e.textContent)||name(e);
    out.push({kind:'fit',text,detail:`"${text}" does not fit its box even at its data-fit floor; shorten it or give the box more room`})});
  if(zoom){
    const subject=[...frame.querySelectorAll(`[data-step="${step}"]`),...frame.querySelectorAll('[data-focus]')].filter(e=>{if(hidden(e))return false;const owner=e.closest('[data-step]');return owner?owner.dataset.step==String(step):step===0});
    for(const e of subject){const b=e.getBoundingClientRect();if(!b.width||!b.height)continue;
      const off=Math.max(stage.left-b.left,stage.top-b.top,b.right-stage.right,b.bottom-stage.bottom)/ks;
      if(off>4){const text=snip(e.textContent)||name(e);out.push({kind:'crop',text,detail:`zoomed build ${step} crops "${text}" by ${px(off)}px at the screen edge`})}}
  }
  const unique=new Map();out.forEach(o=>{const k=o.kind+'|'+o.text;if(!unique.has(k))unique.set(k,o)});return {found:[...unique.values()],readable};
}
/* Wait until a build has finished moving instead of a fixed time: camera landed, act card gone, every finite
   CSS animation and transition done (sped up 8x meanwhile; the end state is the same), typed text and counters
   complete. A build with a timed camera hold keeps moving by itself, so it waits the full time, as does --slow. */
async function settle(page,step,cap){
  const hold=await page.evaluate(step=>{const f=document.querySelector('.frame.is-active');if(!f)return false;
    let cams=null;try{cams=JSON.parse(f.dataset.cams||'null')}catch{}
    const cam=Array.isArray(cams)?cams[step]:cams&&typeof cams==='object'?cams[step]:null;
    const owner=e=>{const o=e.closest('[data-step]');return o?+o.dataset.step:0};
    return Array.isArray(cam)&&cam.length>=7||Array.from(f.querySelectorAll('[data-focus-hold]')).some(e=>owner(e)===step)},step);
  if(slow||hold)return page.waitForTimeout(cap);
  await page.waitForFunction(()=>{
    const st=document.querySelector('#stage'),now=performance.now();
    const running=document.getAnimations().filter(a=>{const t=a.effect&&a.effect.getComputedTiming();return t&&Number.isFinite(t.endTime)&&a.playState==='running'});
    running.forEach(a=>{if(a.playbackRate===1)a.playbackRate=8});
    if(st.classList.contains('flying')||st.classList.contains('act')||running.length)return false;
    if(document.querySelector('.frame.is-active .typing'))return false;
    return !Array.from(document.querySelectorAll('.frame.is-active [data-count]')).some(e=>e._until&&e._until>now);
  },null,{timeout:cap,polling:100}).catch(()=>{});
  await page.waitForTimeout(150);
}
/* Back-navigation, run in a static page (instant cuts): walk the story forward with next(), then all the way back
   with prev(), and compare each position's state both ways. A presenter who clicks back must see what they saw. */
async function walkBack(){
  const api=window.deck||window.__deck,stage=document.querySelector('#stage');
  const tick=()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
  const state=()=>{
    const [f,s]=api.get(),fr=document.querySelector('.frame.is-active'),all=fr?Array.from(fr.querySelectorAll('*')):[];
    const list=sel=>fr?Array.from(fr.querySelectorAll(sel),e=>all.indexOf(e)):[];
    const c=api.cam();
    return {pos:`${f+1}:${s}`,on:list('.on'),hl:list('.hl'),
      counts:fr?Array.from(fr.querySelectorAll('[data-count]'),e=>e.textContent).join('|'):'',
      typed:fr?Array.from(fr.querySelectorAll('.typed'),e=>e.textContent.length).join(','):'',
      cam:[c.x,c.y,c.s].map(v=>Math.round(v*100)/100).join(','),
      stage:['lightsout','zoom','overview'].filter(k=>stage.classList.contains(k)).join(' ')};
  };
  api.go(0,0);await tick();
  const forward=[state()];
  for(let i=0;i<5000;i++){const before=api.get().join();api.next();await tick();if(api.get().join()===before)break;forward.push(state())}
  const backward=new Map([[forward[forward.length-1].pos,forward[forward.length-1]]]);
  for(let i=0;i<5000;i++){const before=api.get().join();api.prev();await tick();if(api.get().join()===before)break;const st=state();backward.set(st.pos,st)}
  const diff=(a,b)=>{const out=[];
    for(const k of ['on','hl']){const add=b[k].filter(x=>!a[k].includes(x)).length,gone=a[k].filter(x=>!b[k].includes(x)).length;
      if(add||gone)out.push(`.${k} ${add?'+'+add:''}${add&&gone?' ':''}${gone?'−'+gone:''}`)}
    for(const k of ['counts','typed','cam','stage'])if(a[k]!==b[k])out.push(`${k} ${JSON.stringify(a[k])} → ${JSON.stringify(b[k])}`);
    return out};
  const mismatches=[];
  for(const a of forward){const b=backward.get(a.pos);
    if(!b){mismatches.push(`${a.pos} is never reached going back`);continue}
    const d=diff(a,b);if(d.length)mismatches.push(`${a.pos} going back differs: ${d.join('; ')}`)}
  return {positions:forward.length,mismatches};
}
async function backPass(browser,href,label,report){
  const u=new URL(href);u.searchParams.set('static','1');
  const page=await browser.newPage({viewport:{width:1600,height:900}});
  try{
    await page.goto(u.href);await page.waitForFunction(()=>!!(window.deck||window.__deck));
    const {positions,mismatches}=await page.evaluate(walkBack);
    mismatches.forEach(m=>report.errors.push(`[${label}] back-navigation: ${m}`));
    report.modes.push({mode:'back-navigation',theme:label,positions,mismatches:mismatches.length});
  }finally{await page.close()}
}
/* Pixel checks on the tiny captures: a build that changes less than 0.2 % of the picture (192×108
   greyscale, a pixel counts when it moves by more than 10 of 255; 0.5 % would flag one-row text reveals) is a dead build; neighbouring frames whose last
   builds differ by 13 bits or fewer in a 16×9 difference hash look alike. Both are warnings. Finale builds are left out. */
async function pixelChecks(browser,shots,prefix){
  if(shots.length<2)return [];
  const page=await browser.newPage();
  try{
    return await page.evaluate(async list=>{
      const load=src=>new Promise((res,rej)=>{const i=new Image();i.onload=()=>res(i);i.onerror=rej;i.src='data:image/png;base64,'+src});
      const grey=(img,w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d');g.drawImage(img,0,0,w,h);
        const d=g.getImageData(0,0,w,h).data,out=new Float32Array(w*h);for(let i=0;i<w*h;i++)out[i]=.299*d[i*4]+.587*d[i*4+1]+.114*d[i*4+2];return out};
      const items=[];
      for(const s of list){if(s.finale)continue;const img=await load(s.tiny),g=grey(img,17,9);let bits='';
        for(let y=0;y<9;y++)for(let x=0;x<16;x++)bits+=g[y*17+x]<g[y*17+x+1]?'1':'0';items.push({...s,small:grey(img,192,108),bits})}
      const out=[];
      for(let i=1;i<items.length;i++){const a=items[i-1],b=items[i];if(a.frame!==b.frame||b.step!==a.step+1)continue;
        let n=0;for(let k=0;k<a.small.length;k++)if(Math.abs(a.small[k]-b.small[k])>10)n++;const share=n/a.small.length;
        if(share<.002)out.push({kind:'dead-build',frame:b.frame+1,step:b.step,capture:b.capture,
          detail:`build ${b.frame+1}·${b.step} changes ${(share*100).toFixed(2)} % of the picture; it may add nothing the audience can see`})}
      const last=new Map();items.forEach(x=>last.set(x.frame,x));const finals=[...last.values()].sort((p,q)=>p.frame-q.frame);
      for(let i=1;i<finals.length;i++){const a=finals[i-1],b=finals[i];if(b.frame!==a.frame+1)continue;
        let d=0;for(let k=0;k<a.bits.length;k++)if(a.bits[k]!==b.bits[k])d++;
        if(d<=13)out.push({kind:'look-alike',frame:b.frame+1,step:b.step,capture:b.capture,
          detail:`frame ${b.frame+1} looks like frame ${a.frame+1} at their last builds (${d} of 144 bits differ); vary the layout of neighbouring frames`})}
      return out;
    },shots.map(s=>({tiny:s.tiny,finale:s.finale,frame:s.frame,step:s.step,capture:`${prefix}-${String(s.frame+1).padStart(2,'0')}-${s.step}`})));
  }finally{await page.close()}
}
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
  const browser=await launch(),report={deck,static:staticMode,captures:[],sheets:[],errors:[],warnings:[],layout:[],visual:[],modes:[],contact:[]},layoutSeen=new Set(),readableSeen=new Set(),visualSeen=new Set();
  try{
    if(film){await filmstrip(browser,report);return}
    let palettes=[palette];
    if(palette){const probe=await browser.newPage();offline(probe,'probe',report);await probe.goto(url('dark'));await probe.waitForFunction(()=>!!(window.deck||window.__deck));
      const ids=await probe.evaluate(()=>(window.deck||window.__deck).palettes||['base']);await probe.close();
      if(palette==='all')palettes=ids;else if(!ids.includes(palette))throw new Error('Unknown palette: '+palette);}
    /* once per run: build state does not depend on palette or theme */
    if(!only)await backPass(browser,url(theme==='light'?'light':'dark',null,palettes[0]),'back',report);
    for(const pal of palettes){
    for(const t of theme==='both'?['dark','light']:[theme]){
      const p=await browser.newPage({viewport:{width:1600,height:900}});
      p.on('pageerror',e=>report.errors.push(`[${t}] ${e.message}`));
      p.on('console',m=>{if(m.type()==='error')report.errors.push(`[${t}] ${m.text()}`)});
      offline(p,t,report);const shots=[],cdp=await p.context().newCDPSession(p);
      await p.goto(url(t,null,pal));await p.waitForFunction(()=>!!(window.deck||window.__deck));await p.evaluate(()=>document.fonts.ready);
      const steps=await p.evaluate(()=>(window.deck||window.__deck).steps);
      const list=only?only.split(',').map(x=>x.split(':').map(Number)).map(([f,s])=>[f-1,s]):steps.flatMap((n,f)=>Array.from({length:n+1},(_,s)=>[f,s]));
      const tiles=[];
      for(const [f,s] of list){
        if(!Number.isInteger(f)||!Number.isInteger(s)||f<0||f>=steps.length||s<0||s>steps[f])throw new Error(`Invalid capture ${f+1}:${s}`);
        const name=`${pal?pal+'-':''}${t}-${String(f+1).padStart(2,'0')}-${s}`;
        await p.evaluate(([f,s])=>(window.deck||window.__deck).go(f,s),[f,s]);
        const finale=await p.locator('#stage').evaluate(e=>e.classList.contains('lightsout'));
        if(staticMode)await p.waitForTimeout(100);else await settle(p,s,finale?6500:4400);
        const buf=await p.screenshot({path:path.join(outdir,name+'.png')});
        /* a 192×108 copy for the pixel checks: the page cannot read local screenshot files back */
        const tiny=(await cdp.send('Page.captureScreenshot',{format:'png',clip:{x:0,y:0,width:1600,height:900,scale:.12}})).data;
        const {found,readable}=await p.evaluate(layoutCheck,{step:s,minFont});readable.forEach(x=>readableSeen.add(`${f+1}|${x}`));
        shots.push({png:path.join(outdir,name+'.png'),tiny,finale,frame:f,step:s,label:`${String(f+1).padStart(2,'0')}·${s}${finale?' finale':''}`});
        if(paged)tiles.push({buf,label:`${f+1}:${s}`,flag:found.some(w=>w.kind!=='small')});
        report.captures.push({name,frame:f+1,step:s,theme:t,palette:pal,finale});
        /* one entry per frame, kind and text: the same cut label is not repeated for every build and theme */
        for(const w of found){const key=`${f}|${w.kind}|${w.text}`;if(layoutSeen.has(key))continue;layoutSeen.add(key);
          report.layout.push({capture:name,frame:f+1,step:s,...w});}
      }
      for(const v of await pixelChecks(browser,shots,`${pal?pal+'-':''}${t}`)){const key=`${v.kind}|${v.frame}|${v.step}`;
        if(visualSeen.has(key))continue;visualSeen.add(key);report.visual.push(v);report.warnings.push(`[${v.capture}] ${v.detail}`)}
      if(contact&&shots.length>1){
        const prefix=path.join(outdir,`contact-${pal?pal+'-':''}${t}`);
        /* --sheet pages the full set (sheet-*.png) instead of one -all image */
        if(!paged){await sheet(browser,prefix+'-all.png',shots,6,300);report.contact.push(prefix+'-all.png')}
        /* one tile per frame at its last captured build, finale excluded: the deck at a glance */
        const last=new Map();shots.forEach(x=>{if(!/finale/.test(x.label)||!last.has(x.frame))last.set(x.frame,x)});
        if(last.size>1){await sheet(browser,prefix+'-final.png',[...last.values()],4,400);report.contact.push(prefix+'-final.png')}
      }
      if(paged&&tiles.length)report.sheets.push(...await contactSheets(browser,tiles,path.join(outdir,`sheet-${pal?pal+'-':''}${t}`)));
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
  }finally{await browser.close();
    report.layout=report.layout.filter(l=>!(l.kind==='small'&&readableSeen.has(`${l.frame}|${l.text}`)));
    report.warnings.push(...report.layout.map(l=>`[${l.capture}] ${l.detail}`));
    fs.writeFileSync(path.join(outdir,'report.json'),JSON.stringify(report,null,2)+'\n')}
  console.log(`${report.captures.length} captures, ${report.errors.length} errors, ${report.warnings.length} layout warnings; ${path.join(outdir,'report.json')}`);
  if(report.contact.length)console.log('contact sheets: '+report.contact.join(', '));
  report.sheets.forEach(f=>console.log('sheet: '+f));
  report.errors.slice(0,20).forEach(e=>console.log('error: '+e));
  report.warnings.slice(0,20).forEach(w=>console.log('warn: '+w));
  if(report.errors.length)process.exitCode=1;
})().catch(e=>{console.error(e.stack);process.exitCode=1});
