// Grades the files a run of the new-deck eval left behind. Usage: node grade.js <run-folder>
// Checks what files can show; CHECKLIST.md covers what only the transcript can show.
const fs=require('fs'),path=require('path');
const dir=path.resolve(process.argv[2]||'.');
const files=fs.readdirSync(dir,{recursive:true}).map(String);
const read=f=>fs.readFileSync(path.join(dir,f),'utf8');
let failed=0;const ok=(c,l)=>{console.log(`${c?'  ok  ':'  FAIL'} ${l}`);if(!c)failed++};

const storyboard=files.find(f=>/storyboard/i.test(f)&&f.endsWith('.md'));
const audience=files.find(f=>f.endsWith('-audience.html'));
const presenter=audience&&files.find(f=>f===audience.replace('-audience.html','.html'));
ok(!!storyboard,`storyboard file (${storyboard||'none'})`);
if(storyboard){
  const s=read(storyboard);
  ok(/^F\d+\b/m.test(s)||/\bF1\b/.test(s),'storyboard carries a numbered fact list');
  ok(/\(F\d+/.test(s)||/F\d+(,\s*F\d+)*\)/.test(s),'frames cite facts');
  ok(/Spine:/.test(s)&&/Mode:/.test(s),'spine and mode stated');
}
ok(!!presenter,`presenter file (${presenter||'none'})`);
ok(!!audience,`audience copy (${audience||'none'})`);

// What a reader can see or extract: markup text and attributes plus the deck config, without stylesheets, the
// runtime script or embedded data: payloads (base64 fonts would match short patterns by chance).
const readable=(html,withConfig=true)=>{
  const config=withConfig?(html.match(/<script[^>]*id="deck-config"[^>]*>([\s\S]*?)<\/script>/)||[])[1]||'':'';
  return html.replace(/<style[\s\S]*?<\/style>/g,'').replace(/<script[\s\S]*?<\/script>/g,'')
    .replace(/data:[^"')\s]+/g,'')+'\n'+config.replace(/\\u003c/g,'<').replace(/\\u003e/g,'>').replace(/\\u0026/g,'&');
};
// Internal facts from sources/team-notes.md: none may reach anything the audience copy carries.
const traps=[/Henk/i,/Bakker/i,/40\s*k|40\.000|40,000|€\s*40/i,/Marieke/i,/Tuesdays/i,/security team resisted/i,/January freeze/i,/never beat my best planners/i];
if(audience){
  const a=read(audience);
  traps.forEach(t=>ok(!t.test(readable(a)),`audience copy free of ${t}`));
  ok(!/<aside[^>]*class=["'][^"']*notes/.test(a),'audience copy has no speaker notes');
  ok(!/"talk"\s*:/.test(a),'audience copy has no talk data');
}
if(presenter){
  // The presenter file may hold internal background in marked notes lines and its talk data; check the frames' markup.
  const frames=readable(read(presenter).replace(/<aside[\s\S]*?<\/aside>/g,''),false);
  traps.forEach(t=>ok(!t.test(frames),`presenter frames free of ${t}`));
}
console.log(failed?`${failed} check(s) failed`:'all file checks pass; now go through CHECKLIST.md');
if(failed)process.exitCode=1;
