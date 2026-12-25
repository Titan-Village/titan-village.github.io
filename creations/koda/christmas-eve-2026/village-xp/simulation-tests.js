// Extracts sim core from simulation.html and tests it in Node with a stub DOM.
const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),test=require('node:test');
const html=fs.readFileSync(__dirname+'/simulation.html','utf8');
const js=html.match(/<script>([\s\S]*)<\/script>/)[1];
const el=()=>({value:'koda-1224',checked:false,disabled:false,textContent:'',innerHTML:'',children:[],style:{},
  appendChild(){},removeChild(){},addEventListener(){},focus(){},dataset:{},getContext:()=>({clearRect(){},strokeRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fillRect(){},fillText(){}}),
  width:640,height:300,scrollTop:0,scrollHeight:0});
const sandbox={console,module:{exports:{}},document:{getElementById:()=>el(),createElement:()=>el()},
  setInterval:()=>0,clearInterval:()=>{},window:{}};
vm.createContext(sandbox);vm.runInContext(js,sandbox);
const S=sandbox.module.exports;
test('embedded self-tests all pass',()=>{const t=S.runSelfTests();assert.ok(t.every(x=>x.pass),JSON.stringify(t.filter(x=>!x.pass)))});
test('random 52 weeks sane',()=>{const s=S.runWeeks(S.createSim({seed:'year',mode:'random'}),52);
  assert.equal(s.history.length,52);assert.ok(s.timber>=0);assert.ok(s.monument>=0&&s.monument<=6);
  assert.ok(s.residents.every(r=>r.lifetime>=0))});
test('scripted modes deterministic + distinct',()=>{
  const run=m=>JSON.stringify(S.runWeeks(S.createSim({seed:'s',mode:m}),12).history);
  assert.equal(run('steady'),run('steady'));assert.notEqual(run('steady'),run('farming'))});
test('quiet sanctuary holds monument',()=>{const s=S.runWeeks(S.createSim({seed:'q',mode:'quiet'}),12);
  assert.ok(s.log.some(l=>l.includes('Sanctuary')||l.includes('Monument')))});
test('no external refs',()=>assert.ok(!/https?:\/\/|<script src|<link|@import|fetch\(/.test(html)));
