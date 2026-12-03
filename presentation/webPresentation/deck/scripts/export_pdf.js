// node export_pdf.js <deck.html|http-url> <out.pdf> [--steps] [--theme dark|light] [--palette id]
// One 1600×900 page per frame at its last build (--steps: one page per build), from the deck's own print
// layout, so text stays searchable. Speaker notes never print. Run it from a directory with playwright-core.
const fs=require('fs'),path=require('path');
const {pathToFileURL}=require('url'),{createRequire}=require('module');
const args=process.argv.slice(2);
const flag=(k,d)=>{const i=args.indexOf(k);return i<0?d:args.splice(i,2)[1]};
const bool=k=>{const i=args.indexOf(k);if(i<0)return false;args.splice(i,1);return true};
const theme=flag('--theme',null),palette=flag('--palette',null),steps=bool('--steps');
const [deck,out]=args;
if(!deck||!out||(theme&&!['dark','light'].includes(theme))){
  console.error('usage: node export_pdf.js <deck.html|http-url> <out.pdf> [--steps] [--theme dark|light] [--palette id]');process.exit(1);
}
let chromium;
for(const req of [createRequire(path.join(process.cwd(),'deck-check.js')),require]){
  for(const name of ['playwright-core','playwright']){try{chromium=req(name).chromium;break}catch{}}
  if(chromium)break;
}
if(!chromium)throw new Error('Install playwright-core in a check directory, then run this script from there.');
async function launch(){for(const channel of ['msedge','chrome',undefined]){try{return await chromium.launch(channel?{channel}:{})}catch{}}throw new Error('No Chrome, Edge or installed Chromium found.')}
(async()=>{
  const u=/^https?:\/\//.test(deck)?new URL(deck):pathToFileURL(path.resolve(deck));
  u.hash='';['presenter','embed','static'].forEach(k=>u.searchParams.delete(k));
  u.searchParams.set('print',steps?'steps':'');
  if(theme)u.searchParams.set('theme',theme);
  if(palette)u.searchParams.set('palette',palette);
  const browser=await launch();
  try{
    const page=await browser.newPage({viewport:{width:1600,height:900}});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.goto(u.href);
    await page.waitForFunction(()=>document.documentElement.hasAttribute('data-print-ready'),null,{timeout:20000});
    if(palette&&!(await page.evaluate(p=>document.documentElement.dataset.palette===p,palette)))throw new Error('Unknown palette: '+palette);
    await page.evaluate(()=>Promise.all([document.fonts.ready,...Array.from(document.images,i=>i.decode().catch(()=>{}))]));
    const pages=+(await page.evaluate(()=>document.documentElement.dataset.printReady));
    fs.mkdirSync(path.dirname(path.resolve(out)),{recursive:true});
    await page.pdf({path:out,width:'1600px',height:'900px',printBackground:true,preferCSSPageSize:true,
      margin:{top:0,right:0,bottom:0,left:0}});
    const written=(fs.readFileSync(out,'latin1').match(/\/Type\s*\/Page[^s]/g)||[]).length;
    if(errors.length)console.error('page errors:\n  '+errors.join('\n  '));
    if(written&&written!==pages)console.error(`warning: expected ${pages} pages, the PDF has ${written}`);
    console.log(`Wrote ${out} (${written||pages} pages, ${(fs.statSync(out).size/1e6).toFixed(1)} MB)`);
    if(errors.length)process.exitCode=1;
  }finally{await browser.close()}
})().catch(e=>{console.error(e.stack||e);process.exitCode=1});
