// Numeric motion tests: camera moves, easings, drift, parallax, transitions, ambient.
//   node test_motion.js            (needs playwright-core and Chrome/Edge/Chromium, see SKILL.md step 4)
// Builds small decks with scripts/build_deck.py, then drives them with Playwright's fake clock so
// every sample is deterministic. Exits 1 on the first failed assertion group.
const fs=require('fs'),os=require('os'),path=require('path');
const {execFileSync}=require('child_process'),{createRequire}=require('module');
let chromium;
for(const req of [createRequire(path.join(process.cwd(),'deck-check.js')),require]){
  for(const name of ['playwright-core','playwright']){try{chromium=req(name).chromium;break}catch{}}
  if(chromium)break;
}
if(!chromium){console.error('Install playwright-core in a check directory, then run this script from there.');process.exit(2)}
const root=path.resolve(__dirname,'..'),tmp=fs.mkdtempSync(path.join(os.tmpdir(),'deck-motion-'));
let failed=0;
const ok=(name,cond,detail='')=>{if(!cond){failed++;console.error(`FAIL ${name} ${detail}`)}else console.log(`ok   ${name}`)};
const near=(a,b,eps=1e-3)=>Math.abs(a-b)<=eps;

function build(name,frames,config){
  const src=path.join(tmp,name+'.src.html'),out=path.join(tmp,name+'.html');
  fs.writeFileSync(src,`<!doctype html><html><head><meta charset="utf-8"><title>${name}</title></head><body><div id="viewport"><div id="stage"><div id="world">${frames}</div></div></div></body></html>`);
  const cfg=path.join(tmp,name+'.json');fs.writeFileSync(cfg,JSON.stringify(Object.assign({id:name,title:name,acts:[{k:'Prologue',t:'One'},{k:'Act I',t:'Two'}],palette:'base'},config)));
  execFileSync('python3',[path.join(root,'scripts/build_deck.py'),src,out,'--config',cfg],{stdio:'pipe'});
  return out;
}
const frame=(act,steps,cams,extra='',inner='<h2 class="h">Frame</h2>')=>`<section class="frame" data-act="${act}" data-steps="${steps}" data-cams='${JSON.stringify(cams)}' ${extra}><div class="in">${inner}</div></section>`;
async function open(browser,file,query=''){
  const page=await browser.newPage({viewport:{width:1600,height:900}});
  page.on('pageerror',e=>{failed++;console.error('FAIL pageerror',e.message)});
  await page.clock.install({time:0});
  await page.goto('file://'+file+'?theme=dark'+query);
  await page.waitForFunction(()=>!!window.deck);
  await page.clock.runFor(3500);                       // finish the opening shot
  await page.clock.pauseAt(await page.evaluate(()=>Date.now())+20);   // from here time only moves when a test says so
  return page;
}
async function openReal(browser,file,query=''){   // CSS transitions run on real time, so no fake clock here
  const page=await browser.newPage({viewport:{width:1600,height:900}});
  page.on('pageerror',e=>{failed++;console.error('FAIL pageerror',e.message)});
  await page.goto('file://'+file+'?theme=dark'+query);
  await page.waitForFunction(()=>!!window.deck);
  return page;
}
const css=(p,sel,prop)=>p.evaluate(([s,q])=>getComputedStyle(document.querySelector(s))[q],[sel,prop]);
const cam=p=>p.evaluate(()=>window.deck.cam());
async function sample(p,ms,every){const out=[];for(let t=0;t<=ms;t+=every){out.push(await cam(p));await p.clock.runFor(every)}return out}

(async()=>{
  let browser;for(const channel of ['msedge','chrome',undefined]){try{browser=await chromium.launch(channel?{channel}:{});break}catch{}}
  if(!browser)throw new Error('No Chrome, Edge or installed Chromium found.');
  try{
    /* 1 · easing and helper numerics */
    const base=build('base',frame(0,0,[[0,0,1]])+frame(1,0,[[0,0,1]]));
    let p=await open(browser,base);
    const m=await p.evaluate(()=>{const d=window.deck.motion;return {linear:d.ease('linear',.5),inout:d.ease('inout',.5),out:d.ease('out',.5),
      bez:d.ease([0,0,1,1],.37),bezEnds:[d.ease([.2,.8,.2,1],0),d.ease([.2,.8,.2,1],1)],back:d.ease('back',.5),roll5:d.rollFit(5),roll0:d.rollFit(0),
      shot:d.parseShot({move:'orbit-right',x:40}),arr:d.parseShot([10,20,1.5]),unknown:d.parseShot('nope'),style:d.style(),eases:d.eases,moves:d.moves}});
    ok('ease linear/inout/out',near(m.linear,.5)&&near(m.inout,.5)&&near(m.out,.875));
    ok('cubic-bezier linear matches',near(m.bez,.37,2e-3)&&m.bezEnds[0]===0&&m.bezEnds[1]===1);
    ok('back ease overshoots',m.back>.5);
    ok('rollFit covers viewport corners',m.roll5>1.14&&m.roll5<1.16&&near(m.roll0,1));
    ok('parseShot preset+override',m.shot.dx===40&&m.shot.r===2.5&&m.shot.arc===1);
    ok('parseShot array',m.arr.dx===10&&m.arr.dy===20&&m.arr.s===1.5);
    ok('unknown preset falls back to whole frame',m.unknown.s===1&&m.unknown.dx===0);
    ok('no motion style by default',m.style===null);
    await p.close();

    /* 2 · roll, arc, easing, drift on one deck (restrained: no automatic extras) */
    const deck=build('moves',
      frame(0,0,[[0,0,1]])+
      frame(1,4,[[0,0,1],'dutch-right',{x:0,y:0,s:1.4,ease:'linear',dur:1000},{x:-120,y:0,s:1.2,arc:1,dur:2000},[0,0,1]]),
      {motion:'restrained'});
    p=await open(browser,deck);
    await p.evaluate(()=>window.deck.go(1,0));await p.clock.runFor(4000);
    let c=await cam(p);ok('arrived at frame 2 flat',near(c.r||0,0)&&near(c.s,1,.02));
    await p.evaluate(()=>window.deck.go(1,1));await p.clock.runFor(3000);
    c=await cam(p);ok('dutch-right rolls the world and scales to fit',near(c.r,3.5,.05)&&c.s>=1.105);
    await p.evaluate(()=>window.deck.go(1,2));
    const lin=await sample(p,1000,125);
    ok('linear ease is evenly paced',(()=>{const s0=lin[0].s,s1=lin[lin.length-1].s;if(s1-s0<.1)return false;const mid=lin[4].s;return near((mid-s0)/(s1-s0),.5,.08)})(),JSON.stringify(lin.map(x=>+x.s.toFixed(3))));
    await p.clock.runFor(2500);c=await cam(p);ok('explicit ease/dur shot lands',near(c.s,1.4,.01)&&near(c.r||0,0,.05),JSON.stringify(c));
    const from=await cam(p);await p.evaluate(()=>window.deck.go(1,3));
    const arc=await sample(p,2000,100),to=arc[arc.length-1];
    const chord=Math.hypot(arc[arc.length-1].x-from.x,arc[arc.length-1].y-from.y);
    const dev=Math.max(...arc.map(q=>{const t=(q.x-from.x)*(to.x-from.x)+(q.y-from.y)*(to.y-from.y);const proj=t/(chord*chord||1);return Math.hypot(q.x-(from.x+proj*(to.x-from.x)),q.y-(from.y+proj*(to.y-from.y)))}));
    ok('arc bows away from the straight line',dev>20,'deviation '+dev.toFixed(1));
    ok('arc banks the camera mid-flight',Math.max(...arc.map(q=>Math.abs(q.r||0)))>1);
    await p.evaluate(()=>window.deck.go(1,4));await p.clock.runFor(4000);c=await cam(p);
    ok('return shot clears roll',near(c.r||0,0,.05)&&near(c.s,1,.02));
    await p.close();

    /* 3 · ?motion=0 / static: shots apply immediately, no drift */
    p=await open(browser,deck,'&motion=0');
    await p.evaluate(()=>window.deck.go(1,1));await p.clock.runFor(50);c=await cam(p);
    ok('reduced motion jumps straight to the shot',near(c.r,3.5,.05));
    await p.close();

    /* 4 · drift: cinematic style creeps while a shot holds, restrained does not */
    const calm=build('calm',frame(0,0,[[0,0,1]])+frame(1,0,[[0,0,1]]),{motion:'restrained'});
    const cine=build('cine',frame(0,0,[[0,0,1]])+frame(1,0,[[0,0,1]]),{motion:'cinematic'});
    for(const [name,file,moves] of [['restrained',calm,false],['cinematic',cine,true]]){
      p=await open(browser,file);await p.evaluate(()=>window.deck.go(1,0));await p.clock.runFor(4500);
      const a=await cam(p);await p.clock.runFor(6000);const b=await cam(p);
      ok(`${name} drift ${moves?'moves':'holds still'}`,moves?(b.s>a.s+.005):near(a.s,b.s,1e-6)&&near(a.x,b.x,1e-6),JSON.stringify([a,b]));
      await p.close();
    }

    /* 5 · parallax: nearer layers shift against the camera mid-flight and settle at rest */
    const par=build('par',
      frame(0,0,[[0,0,1]],'',`<h2 class="h">One</h2>`)+
      frame(1,0,[[0,0,1]],'',`<h2 class="h">Two</h2><div id="near" data-depth="0.3">near</div><div id="far" data-depth="-0.2">far</div>`));
    p=await open(browser,par);
    await p.evaluate(()=>window.deck.go(1,0));await p.clock.runFor(700);
    const mid=await p.evaluate(()=>({n:getComputedStyle(document.querySelector('#near')).getPropertyValue('--px'),f:getComputedStyle(document.querySelector('#far')).getPropertyValue('--px')}));
    ok('parallax offsets differ by depth mid-flight',parseFloat(mid.n)!==0&&Math.sign(parseFloat(mid.n))!==Math.sign(parseFloat(mid.f)),JSON.stringify(mid));
    await p.clock.runFor(4500);
    const rest=await p.evaluate(()=>parseFloat(getComputedStyle(document.querySelector('#near')).getPropertyValue('--px')));
    ok('parallax settles to zero at rest',Math.abs(rest)<1,String(rest));
    await p.close();

    /* 5b · transitions: whip, cross-zoom, wipe, match-cut, style defaults, static fallback */
    const A=(extra='',inner='')=>frame(0,0,[[0,0,1]],extra,inner),B=(extra='',inner='')=>frame(0,0,[[0,0,1]],extra,inner);
    const trDeck=(config,second='',actSecond=0)=>build('tr'+Math.random().toString(36).slice(2,6),A()+frame(actSecond,0,[[0,0,1]],second),config);
    async function run(file,query,fn){const pg=await open(browser,file,query);try{return await fn(pg)}finally{await pg.close()}}
    const peak=async(pg,ms)=>{let s=0,r=0,cls=false;for(let t=0;t<=ms;t+=50){const c=await cam(pg);s=Math.max(s,c.s);r=Math.max(r,Math.abs(c.r||0));cls=cls||await pg.evaluate(()=>/tr-/.test(document.querySelector('#stage').className));await pg.clock.runFor(50)}return {s,r,cls}};
    let res=await run(trDeck({transition:'whip'}),'',async pg=>{await pg.evaluate(()=>window.deck.go(1,0));const k=await peak(pg,1000);await pg.clock.runFor(1500);return {...k,end:await cam(pg)}});
    ok('whip banks the camera and shows streaks',res.r>3&&res.cls&&Math.abs(res.end.r||0)<.05&&near(res.end.s,1,.02),JSON.stringify(res));
    res=await run(trDeck({transition:'zoom'}),'',async pg=>{await pg.evaluate(()=>window.deck.go(1,0));const k=await peak(pg,1900);await pg.clock.runFor(1500);return {...k,end:await cam(pg)}});
    ok('cross-zoom surges in before landing',res.s>2&&near(res.end.s,1,.02),JSON.stringify(res));
    res=await run(trDeck({transition:'wipe'}),'',async pg=>{const a=await cam(pg);await pg.evaluate(()=>window.deck.go(1,0));await pg.clock.runFor(150);const early=await cam(pg);await pg.clock.runFor(900);return {a,early,end:await cam(pg)}});
    ok('wipe cuts the camera only once the curtain is full',near(res.early.x,res.a.x,1)&&Math.abs(res.end.x-res.a.x)>1000&&near(res.end.s,1,.02),JSON.stringify(res));
    res=await run(trDeck({transition:'glide'},'data-transition="whip"'),'',async pg=>{await pg.evaluate(()=>window.deck.go(1,0));return peak(pg,900)});
    ok('data-transition overrides the deck default',res.cls&&res.r>3,JSON.stringify(res));
    res=await run(trDeck({transition:'glide',motion:'dramatic'},'',1),'',async pg=>{await pg.evaluate(()=>window.deck.next());await pg.clock.runFor(100);return pg.evaluate(()=>document.querySelector('#stage').className)});
    ok('dramatic style uses a cross-zoom on act changes',/tr-zoom/.test(res),res);
    const matchDeck=build('match',
      frame(0,0,[[0,0,1]],'','<div id="ma" data-match="logo" style="position:absolute;left:200px;top:300px;width:200px;height:100px;background:#888">A</div>')+
      frame(0,0,[[0,0,1]],'','<div id="mb" data-match="logo" style="position:absolute;left:900px;top:120px;width:300px;height:150px;background:#888">B</div>'));
    res=await run(matchDeck,'',async pg=>{const mid=sel=>pg.evaluate(s=>{const r=document.querySelector(s).getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2,r.width]},sel);
      const before=await mid('#ma');await pg.evaluate(()=>window.deck.go(1,0));const after=await mid('#mb');await pg.clock.runFor(2500);return {before,after,end:await cam(pg)}});
    ok('match-cut lands the shared element where it was, same size',near(res.before[0],res.after[0],3)&&near(res.before[1],res.after[1],3)&&near(res.before[2],res.after[2],res.before[2]*.05)&&near(res.end.s,1,.02),JSON.stringify(res));
    res=await run(trDeck({transition:'wipe'}),'&static=1',async pg=>{await pg.evaluate(()=>window.deck.go(1,0));return {c:await cam(pg),k:await pg.evaluate(()=>document.querySelector('#stage').className)}});
    ok('static capture applies the shot immediately without overlays',res.c.x>1000&&!/tr-/.test(res.k),JSON.stringify(res));

    /* 5c · ambient atmosphere: style x palette caps, layers per level, pausing, off-switches */
    const ambDeck=(motion,palette)=>build('amb',frame(0,0,[[0,0,1]])+frame(1,0,[[0,0,1]]),{motion,palette});
    const ambient=async(motion,palette,query='')=>run(ambDeck(motion,palette),query,pg=>pg.evaluate(()=>({lv:window.deck.motion.ambient(),cap:window.deck.motion.cap(),
      leaks:document.querySelectorAll('.cd-amb .amb-leak').length,bokeh:document.querySelectorAll('.cd-amb .amb-bokeh').length,dust:document.querySelectorAll('.cd-amb .amb-dust').length,
      aurora:document.querySelectorAll('.cd-amb .amb-aurora').length,attr:document.documentElement.dataset.ambient})));
    let a=await ambient(undefined,'base');ok('no motion style builds no ambient layer',a.lv===0&&a.leaks===0&&a.attr==='0',JSON.stringify(a));
    a=await ambient('restrained','base');ok('restrained style builds no ambient layer',a.lv===0&&a.leaks===0,JSON.stringify(a));
    a=await ambient('cinematic','base');ok('cinematic on base: light leaks only',a.lv===1&&a.leaks===2&&a.bokeh===0&&a.dust===0,JSON.stringify(a));
    a=await ambient('dramatic','base');ok('dramatic on base: leaks, bokeh, dust and aurora',a.lv===3&&a.bokeh===7&&a.dust===26&&a.aurora===2,JSON.stringify(a));
    a=await ambient('dramatic','epam-official');ok('dramatic on EPAM Official keeps full ambient',a.lv===3&&a.cap===3,JSON.stringify(a));
    for(const pal of ['epam-ai','ah','ah-one-ai']){a=await ambient('dramatic',pal);ok(`palette ${pal} caps dramatic ambient at level 1`,a.cap===1&&a.lv===1&&a.bokeh===0&&a.dust===0,JSON.stringify(a))}
    a=await ambient('dramatic','base','&static=1');ok('static capture builds no ambient layer',a.lv===0&&a.leaks===0,JSON.stringify(a));
    a=await ambient('dramatic','base','&motion=0');ok('reduced motion builds no ambient layer',a.lv===0&&a.leaks===0,JSON.stringify(a));
    res=await run(ambDeck('dramatic','base'),'',async pg=>{
      const play=()=>pg.evaluate(()=>getComputedStyle(document.querySelector('.amb-leak')).animationPlayState);
      const idle=await play();await pg.evaluate(()=>window.deck.go(1,0));await pg.clock.runFor(300);const flying=await play();await pg.clock.runFor(4500);
      await pg.evaluate(()=>window.deck.setPalette('ah'));const afterSwitch=await pg.evaluate(()=>({lv:window.deck.motion.ambient(),dust:document.querySelectorAll('.amb-dust').length}));
      return {idle,flying,rested:await play(),afterSwitch}});
    ok('ambient layers pause while the camera flies and resume at rest',res.idle==='running'&&res.flying==='paused'&&res.rested==='running',JSON.stringify(res));
    ok('switching to a restrained palette lowers the ambient level live',res.afterSwitch.lv===1&&res.afterSwitch.dust===0,JSON.stringify(res));

    /* 5d · filmstrip tool: path JSON and strip image for a cross-zoom */
    const filmDeck=trDeck({transition:'zoom'}),filmOut=path.join(tmp,'film');
    execFileSync('node',[path.join(root,'scripts/check_deck.js'),filmDeck,filmOut,'--film','2:0','--film-frames','5','--film-ms','1800'],{stdio:'pipe',cwd:process.cwd()});
    const filmFile=fs.readdirSync(filmOut).find(n=>/^film-dark-2-0\.json$/.test(n));
    const filmData=filmFile&&JSON.parse(fs.readFileSync(path.join(filmOut,filmFile),'utf8'));
    ok('filmstrip writes a strip image and the camera path',!!filmData&&fs.existsSync(path.join(filmOut,'film-dark-2-0-01.png'))&&filmData.samples.length===5&&filmData.samples[0].t===0&&filmData.samples[4].t===1800,filmFile);
    ok('filmstrip path shows the cross-zoom surge and landing',!!filmData&&Math.max(...filmData.samples.map(q=>q.s))>2&&near(filmData.samples[4].s,1,.05),JSON.stringify(filmData&&filmData.samples.map(q=>q.s)));

    /* 6 · content primitives: masks, kinetic type, odometer, trails, rack focus */
    const prim=build('prim',
      frame(0,0,[[0,0,1]])+
      frame(1,1,[[0,0,1],[0,0,1]],'',
        `<h2 class="h kin" id="kin" data-kin="chars">Hello world</h2>
         <h3 class="kin" id="dec" data-kin="decode">Decode me</h3>
         <div class="mk" id="mk" data-mask="wipe-l" style="width:300px;height:80px">masked</div>
         <b id="odo" data-odo="1284" data-sep="," data-pre="$">0</b>
         <svg width="500" height="60" viewBox="0 0 500 60"><path id="trail" class="trail" d="M10 30 H490" data-dur="1200" data-keep/></svg>
         <div class="rack"><p id="r1" data-hl="1">One</p><p id="r2">Two</p><p id="r3">Three</p></div>`));
    p=await openReal(browser,prim);
    ok('kinetic type splits characters and keeps an accessible copy',await p.evaluate(()=>{const e=document.querySelector('#kin');return e.querySelectorAll('.c').length===10&&e.querySelector('.cd-sr').textContent==='Hello world'&&e.querySelector('.c').getAttribute('aria-hidden')==='true'}));
    ok('odometer builds one strip per digit with an aria-label',await p.evaluate(()=>{const e=document.querySelector('#odo');return e.getAttribute('aria-label')==='$1,284'&&e.querySelectorAll('.od').length===4}));
    ok('masked reveal starts hidden',(await css(p,'#mk','clipPath')).includes('100%'),await css(p,'#mk','clipPath'));
    await p.evaluate(()=>window.deck.go(1,0));await p.waitForTimeout(4200);
    ok('masked reveal opens on arrival',['inset(0px)','inset(0px 0px 0px 0px)'].includes(await css(p,'#mk','clipPath')),await css(p,'#mk','clipPath'));
    ok('kinetic characters are visible after arrival',await p.evaluate(()=>Array.from(document.querySelectorAll('#kin .c')).every(c=>+getComputedStyle(c).opacity===1)));
    ok('decode resolves to the original text',await p.evaluate(()=>Array.from(document.querySelectorAll('#dec .c')).map(c=>c.textContent).join('')==='Decodeme'));
    const odo=await p.evaluate(()=>{const strips=Array.from(document.querySelectorAll('#odo .od i'));const fs=parseFloat(getComputedStyle(document.querySelector('#odo')).fontSize);
      return strips.map(i=>Math.round(new DOMMatrix(getComputedStyle(i).transform).m42/-fs))});
    ok('odometer rolls each digit to 10 + value',JSON.stringify(odo)==='[11,12,18,14]',JSON.stringify(odo));
    ok('path trail finishes drawn',await p.evaluate(()=>{const t=document.querySelector('#trail');return parseFloat(t.style.strokeDashoffset)<1&&!!t.nextElementSibling&&t.nextElementSibling.classList.contains('tdot')}));
    await p.evaluate(()=>window.deck.go(1,1));await p.waitForTimeout(1400);
    const rack=await p.evaluate(()=>['#r1','#r2','#r3'].map(s=>+getComputedStyle(document.querySelector(s)).opacity));
    ok('rack focus keeps the highlighted item sharp and dims the rest',rack[0]===1&&rack[1]<.5&&rack[2]<.5,JSON.stringify(rack));
    await p.close();
    p=await openReal(browser,prim,'&motion=0');
    await p.evaluate(()=>window.deck.go(1,1));await p.waitForTimeout(400);
    ok('reduced motion shows the finished state',(await css(p,'#mk','clipPath'))==='none'&&await p.evaluate(()=>Array.from(document.querySelectorAll('#kin .c')).every(c=>+getComputedStyle(c).opacity===1)));
    await p.close();
  }finally{await browser.close();fs.rmSync(tmp,{recursive:true,force:true})}
  console.log(failed?`${failed} motion test(s) failed`:'all motion tests passed');
  process.exit(failed?1:0);
})().catch(e=>{console.error(e.stack);process.exit(1)});
