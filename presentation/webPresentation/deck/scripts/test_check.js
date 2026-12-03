// Checker and PDF regressions on small fixture decks; needs a browser, so it is separate from test_build.py.
// Run from a directory with playwright-core:  node <skill-dir>/scripts/test_check.js
// Each case builds a fixture with build_deck.py, runs check_deck.js (--static, dark) or export_pdf.js on it,
// and asserts on report.json. Exit code 1 when any assertion fails.
const fs=require('fs'),os=require('os'),path=require('path'),{spawnSync}=require('child_process');
const SCRIPTS=__dirname,tmp=fs.mkdtempSync(path.join(os.tmpdir(),'deck-check-test-'));
let failed=0;
const ok=(cond,label)=>{console.log(`${cond?'  ok  ':'  FAIL'} ${label}`);if(!cond)failed++};

function source(frames){
  return `<!doctype html><html><head><meta charset="utf-8"><title>Checker fixture</title></head><body>
<div id="viewport"><div id="stage"><div id="world">
${frames.join('\n')}
</div></div></div></body></html>`;
}
const frame=(attrs,body)=>`<section class="frame deck-modern" data-act="0" ${attrs}><div class="in">
<h2 class="h">Every fixture frame makes one claim.</h2>
${body}
</div></section>`;
function build(name,frames,{mutate,extra=[]}={}){
  const src=path.join(tmp,name+'.src.html'),cfg=path.join(tmp,name+'.json'),out=path.join(tmp,name+'.html');
  fs.writeFileSync(src,source(frames));
  fs.writeFileSync(cfg,JSON.stringify({id:'fixture-'+name,acts:[{k:'Act I',t:'The fixture'}]}));
  const r=spawnSync('python3',[path.join(SCRIPTS,'build_deck.py'),src,out,'--config',cfg,...extra],{encoding:'utf8'});
  if(r.status!==0)throw new Error(`build ${name} failed: ${r.stderr}`);
  if(mutate)fs.writeFileSync(out,mutate(fs.readFileSync(out,'utf8')));
  return out;
}
function check(deck,name,args=[]){
  const out=path.join(tmp,'shots-'+name);
  const r=spawnSync('node',[path.join(SCRIPTS,'check_deck.js'),deck,out,'--theme','dark','--static',...args],{encoding:'utf8',cwd:process.cwd()});
  const file=path.join(out,'report.json');
  if(!fs.existsSync(file))throw new Error(`check ${name} wrote no report:\n${r.stdout}\n${r.stderr}`);
  return {report:JSON.parse(fs.readFileSync(file,'utf8')),status:r.status,out};
}
const kinds=report=>report.layout.reduce((m,l)=>((m[l.kind]=m[l.kind]||[]).push(l.text),m),{});

console.log('clean deck');
{
  const deck=build('clean',[
    frame('data-steps="1"','<p class="fx" data-step="1" style="font-size:24px">One revealed line of text.</p>'),
    frame('data-steps="0"','<p style="font-size:24px">A quiet second frame.</p>'),
  ]);
  const {report,status,out}=check(deck,'clean');
  ok(status===0,'exit code 0');
  ok(report.errors.length===0,`no errors (${report.errors.join(' | ')})`);
  ok(report.layout.length===0,`no layout findings (${report.layout.map(l=>l.detail).join(' | ')})`);
  ok(report.captures.length===3,`3 captures (got ${report.captures.length})`);
  ok(report.modes.some(m=>m.mode==='back-navigation'&&m.positions===3&&m.mismatches===0),'back-navigation walked 3 positions cleanly');
  ok(report.contact.length===2&&report.contact.every(f=>fs.existsSync(path.resolve(f))),'two contact sheets written');
  ok(fs.existsSync(path.join(out,'dark-01-1.png')),'per-build screenshot written');
}

console.log('deck with one planted problem per frame');
{
  const deck=build('problems',[
    frame('data-steps="0"','<p style="position:absolute;left:-200px;top:320px;font-size:24px;white-space:nowrap">Past the left edge</p>'),
    frame('data-steps="0"','<div style="width:120px;overflow:hidden;white-space:nowrap;font-size:24px">This sentence is far too long for its box</div>'),
    frame('data-steps="0"','<p style="font-size:7px">Tiny label text here</p>'),
    frame('data-steps="0"','<img src="missing-picture.png" alt="" width="40" height="40">'),
    frame('data-steps="1" data-cams=\'[[0,0,1],[500,200,2]]\'','<p data-step="1" style="position:absolute;left:60px;top:80px;font-size:24px;white-space:nowrap">Revealed off to the side</p>'),
    frame('data-steps="0"','<div data-fit style="width:400px;height:80px;overflow:hidden;white-space:nowrap;font-size:60px">Shrinks to fit</div>'),
    frame('data-steps="0"','<div data-fit style="width:100px;height:30px;overflow:hidden;white-space:nowrap;font-size:24px">This label can never fit in so small a box</div>'),
    frame('data-steps="1" data-cams=\'[[0,0,1],"world"]\'','<p style="font-size:24px">The closing frame.</p>'),
  ]);
  const {report,status}=check(deck,'problems');
  const k=kinds(report);
  ok(status===1,'exit code 1 (errors present)');
  ok((k.margin||[]).includes('Past the left edge'),'margin: text past the frame edge');
  ok((k.cut||[]).some(t=>t.startsWith('This sentence is far too long')),'cut: text clipped by its box');
  ok((k.small||[]).includes('Tiny label text here'),'small: 7 px text');
  ok((k.crop||[]).includes('Revealed off to the side'),'crop: zoomed build cuts off what it reveals');
  ok(report.errors.some(e=>/network request/.test(e)&&/missing-picture\.png/.test(e)),'offline: a side file is a network request error');
  ok(report.captures.some(c=>c.finale),'finale build captured (regression: lights-out crash)');
  ok(!Object.values(k).flat().includes('Shrinks to fit'),'data-fit: text that fits once shrunk raises nothing');
  ok((k.fit||[]).includes('This label can never fit in so small a box'),'fit: data-fit text that cannot fit is reported');
  ok(report.captures.length===10,`10 captures (got ${report.captures.length})`);
  ok(!report.errors.some(e=>/back-navigation/.test(e)),'no back-navigation errors');
}

console.log('pixel checks: dead build and look-alike frames');
{
  const deck=build('visual',[
    frame('data-steps="1"','<div style="width:1100px;height:420px;background:#c8304a"></div><p data-step="1" style="visibility:hidden;opacity:0;font-size:24px">Revealed but invisible</p>'),
    frame('data-steps="0"','<div style="width:560px;height:560px;border-radius:50%;background:#2fb36b;margin-left:500px"></div><p style="font-size:20px">First of a pair</p>'),
    frame('data-steps="0"','<div style="width:560px;height:560px;border-radius:50%;background:#2fb36b;margin-left:500px"></div><p style="font-size:20px">Second of a pair</p>'),
  ]);
  const {report}=check(deck,'visual',['--no-contact']);
  const v=report.visual||[];
  ok(v.some(x=>x.kind==='dead-build'&&x.frame===1&&x.step===1),'dead-build: a build that changes nothing visible');
  ok(v.some(x=>x.kind==='look-alike'&&x.frame===3),'look-alike: frame 3 looks like frame 2');
  ok(!v.some(x=>x.kind==='look-alike'&&x.frame===2),'frames 1 and 2 are told apart');
}

console.log('runtime with a planted back-navigation bug');
{
  const deck=build('backbug',[
    frame('data-steps="2"','<p data-step="1" data-sticky style="font-size:24px">Stays on when stepping back</p><p data-step="2" style="font-size:24px">Second build</p>'),
  ],{mutate:html=>{
    const from="e.classList.toggle('on',st>=a&&st<=u)";
    if(!html.includes(from))throw new Error('runtime changed: update the back-navigation mutation in test_check.js');
    return html.replace(from,"(st>=a&&st<=u)?e.classList.add('on'):(e.dataset.sticky==null&&e.classList.remove('on'))");
  }});
  const {report}=check(deck,'backbug',['--no-contact']);
  ok(report.errors.some(e=>/back-navigation: 1:0 going back differs: \.on \+1/.test(e)),'back-navigation catches a build that does not undo');
}

console.log('PDF export');
{
  const deck=build('pdf',[frame('data-steps="1"','<p class="fx" data-step="1" style="font-size:24px">Searchable text for the PDF.</p>')]);
  for(const [args,pages] of [[[],1],[['--steps'],2]]){
    const pdf=path.join(tmp,`fixture${args.length?'-steps':''}.pdf`);
    const r=spawnSync('node',[path.join(SCRIPTS,'export_pdf.js'),deck,pdf,...args],{encoding:'utf8',cwd:process.cwd()});
    const count=fs.existsSync(pdf)?(fs.readFileSync(pdf,'latin1').match(/\/Type\s*\/Page[^s]/g)||[]).length:0;
    ok(r.status===0&&count===pages,`${pages} page${pages>1?'s':''}${args.length?' with --steps':''} (got ${count}${r.status?', '+r.stderr.trim():''})`);
  }
}

console.log(failed?`${failed} check(s) failed; fixtures and reports in ${tmp}`:'all checker regressions pass');
if(failed)process.exitCode=1;else fs.rmSync(tmp,{recursive:true,force:true});
