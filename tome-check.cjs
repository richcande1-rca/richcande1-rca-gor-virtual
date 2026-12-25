// Run with: node tome-check.cjs
// Structural/content and exhibit-logic checks. The lightweight DOM stub is
// not a browser, so these checks do not establish visual layout or WCAG compliance.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const root = __dirname;
const read = name => fs.readFileSync(path.join(root, name), "utf8");
let elements = new Map();
let narrow = false;
const windowHandlers = {};
const make = (id = "") => ({
  id, hidden:false, value:"", checked:false, textContent:"", style:{}, dataset:{},
  attributes:{}, handlers:{}, parentElement:{prepend(el){elements.set(el.id,el);}},
  setAttribute(k,v){this.attributes[k]=String(v);}, removeAttribute(k){delete this.attributes[k];},
  getAttribute(k){return this.attributes[k] ?? null;}, addEventListener(k,fn){this.handlers[k]=fn;},
  focus(){}, querySelectorAll(){return [];}, querySelector(){return null;}
});
const get = id => {if(!elements.has(id)) elements.set(id,make(id));return elements.get(id);};
["cover","entrance","view","motionToggle","enterCrystal","enterText","back"].forEach(get);
const view = get("view");
let displayed = "";
Object.defineProperty(view,"innerHTML",{get(){return displayed;},set(h){
  displayed=h;
  // Initial form values in the public markup.
  for(const x of h.matchAll(/\bid="([^"]+)"/g))elements.set(x[1],make(x[1]));
  const values={"radix-base":"10","radix-step":"1","cycle-pair":"6,6","load-a":"4","load-b":"2"};
  Object.entries(values).forEach(([id,value])=>{if(elements.has(id))get(id).value=value;});
}});
const sandbox = {document:{getElementById:get,createElement:()=>make(),title:""},
  console,location:{hash:""},matchMedia:q=>({matches:q.includes("max-width")?narrow:true}),performance:{now:()=>0},
  requestAnimationFrame:()=>1,cancelAnimationFrame(){},setTimeout,
  addEventListener(k,fn){windowHandlers[k]=fn;},scrollTo(){}};
sandbox.window=sandbox;
vm.createContext(sandbox);
vm.runInContext(read("tome-content.js"),sandbox);
const D=sandbox.GOR_TOME;
// Expose route only in this isolated test context; the published JS is unmodified.
vm.runInContext(read("tome.js").replace(/\s*route\(\);\s*\}\)\(\);\s*$/, "\nwindow.testRoute=route; route();})();"),sandbox);
const visit = id=>{sandbox.location.hash="#"+id;sandbox.testRoute();assert.match(displayed,/<h2>/);};
const routes=["entrance","the-question","contents","atlas","journey","evidence",
  ...D.chapters.map(c=>c.id),...D.con.map(c=>c.id)];
const ids=new Set(routes);
assert.equal(D.con.length,31);assert.equal(D.chapters.length,7);
assert.ok(D.con.every(c=>c.live && D.pages[c.id]));
assert.ok(D.chapters.every(c=>c.live && D.chapterPages[c.id]));
assert.equal(ids.size,routes.length);
assert.equal(D.edges.length,60);
for(const [a,b,k] of D.edges){assert.ok(D.pages[a]&&D.pages[b]);assert.ok(["Depends on","Extends to","Illustrates","Analogy","Investigates"].includes(k));}
for(const c of D.con){assert.ok(D.edges.some(e=>e[0]===c.id||e[1]===c.id));}
for(const id of routes){
  visit(id);
  for(const m of displayed.matchAll(/href="#([^"]+)"/g))assert.ok(ids.has(m[1]),id+": "+m[1]);
  if(D.pages[id]){assert.equal((displayed.match(/<summary>Examine<\/summary>/g)||[]).length,1);assert.equal((displayed.match(/<summary>Investigate<\/summary>/g)||[]).length,1);}
}
const change=(id,value,key="change")=>{const el=get(id);el.value=value;el.handlers[key]({target:el});};
visit("atlas");
for(const mobile of [false,true]){
  narrow=mobile;windowHandlers.resize();
  get("atlas-overview").handlers.click();
  assert.match(get("atlas-graph").innerHTML,mobile?/viewBox="0 0 320 420"/:/viewBox="0 0 680 430"/);
  assert.equal((get("atlas-graph").innerHTML.match(/data-atlas-kind="foundation"/g)||[]).length,6);
  for(const c of D.con){
    change("atlas-concept",c.id);
    assert.match(get("atlas-graph").innerHTML,mobile?/viewBox="0 0 320 \d+"/:/viewBox="0 0 680 440"/);
    assert.match(get("atlas-graph").innerHTML,/data-atlas-id/);
    assert.match(get("atlas-detail").innerHTML,/Read the concept/);
    const neighbours=new Set(D.edges.filter(e=>e[0]===c.id||e[1]===c.id).map(e=>e[0]===c.id?e[1]:e[0]));
    assert.equal((get("atlas-graph").innerHTML.match(/data-atlas-id=/g)||[]).length,neighbours.size+1);
  }
}
// Resizing retains the currently selected concept.
const selected=get("atlas-concept").value;
narrow=false;windowHandlers.resize();
assert.equal(get("atlas-concept").value,selected);
assert.match(get("atlas-graph").innerHTML,/viewBox="0 0 680 440"/);
get("atlas-overview").handlers.click();
visit("chapter-2");change("radix-step","5");assert.match(get("radix-output").innerHTML,/reverse cycle order/);
change("radix-base","7");assert.match(get("radix-output").innerHTML,/terminates/);
change("radix-base","2");assert.match(get("radix-output").innerHTML,/period 3/);
visit("chapter-3");assert.match(get("cycle-output").innerHTML,/6 of 36/);
change("cycle-pair","2,3");assert.match(get("cycle-output").innerHTML,/6 of 6/);
get("cycle-next").handlers.click();assert.match(get("cycle-output").innerHTML,/current pair \(1, 1\)/);
get("cycle-reset").handlers.click();assert.match(get("cycle-output").innerHTML,/Step 0/);
visit("chapter-4");assert.match(get("load-output").innerHTML,/8 · accept/);
get("load-mirror").onclick();assert.match(get("load-output").innerHTML,/14 · reject/);
get("load-extra").checked=true;get("load-extra").handlers.input();assert.match(get("load-output").innerHTML,/3S − legacy = 14/);
get("load-diagonal").onclick();assert.match(get("load-output").innerHTML,/Both decisions agree/);
const counts=[[0,0],[0,0]];
for(let a=0;a<=12;a++)for(let b=0;b<=12;b++)counts[+(2*a+b>12)][+(a+2*b>12)]++;
assert.deepEqual(counts,[[33,16],[16,104]]);
visit("chapter-1");assert.equal(get("bell-pause").textContent,"Play bell");
get("precise").onclick();assert.equal(get("driftsvg").hidden,false);
get("why").onclick();assert.match(get("exnote").textContent,/hypothetical causes/);
get("open").onclick();assert.match(get("exnote").textContent,/cost of an examination/);
for(const file of ["assets/resonant-crystal-cover.png","assets/cosmic-accessibility.jpg","assets/quantum-recoverability.jpg"]) assert.ok(fs.statSync(path.join(root,file)).size>0);
assert.ok(!read("tome-content.js").includes("github.com/richcande1-rca/GoR"));
console.log("PASS: "+routes.length+" rendered routes; 31 concept views and desktop/mobile atlas selections; 60 links; base, cycle, capacity and bell exhibit checks; D-01 enumeration. DOM-stub tests only; no browser layout certification.");
