(() => {
  "use strict";
  const D = window.GOR_TOME;
  const cover = document.getElementById("cover");
  const reader = document.getElementById("entrance");
  const view = document.getElementById("view");
  const byId = Object.fromEntries(D.con.map(c => [c.id, c]));
  const fT = Object.fromEntries(D.found.map(f => [f.id, f]));
  const K = {"Depends on":"#e6c886","Extends to":"#8fb8ff","Illustrates":"#9fe0b8","Analogy":"#d7a3ff","Investigates":"#ff9f7a"};
  const esc = s => String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const link = (id, label) => '<a href="#'+esc(id)+'">'+esc(label)+'</a>';
  const relationList = id => D.edges.filter(e=>e[0]===id).map(e=>({id:e[1],kind:e[2],label:e[2]}))
    .concat(D.edges.filter(e=>e[1]===id).map(e=>({id:e[0],kind:e[2],label:"Linked from: "+e[2].toLowerCase()})));
  const order = D.con.map(c=>c.id);
  let bellRaf = 0;
  let motionWanted = !matchMedia("(prefers-reduced-motion: reduce)").matches;
  let atlasFocus = "";
  let atlasTerritory = "";
  let atlasMobile = matchMedia("(max-width:600px)").matches;
  const motionToggle = document.getElementById("motionToggle");
  function setCoverMotion(on) {
    // The existing cover renderer owns its shader and animation state.
    if (typeof running === "undefined") return;
    const next = Boolean(on && !cover.hidden);
    if (next === running) return;
    running = next;
    cancelAnimationFrame(raf);
    last = 0;
    const surface = document.getElementById("motion");
    if (surface) surface.hidden = !next;
    if (next && ready) raf = requestAnimationFrame(tick);
  }
  function motionLabel() {
    motionToggle.textContent = motionWanted ? "Pause cover motion" : "Play cover motion";
    motionToggle.setAttribute("aria-pressed", String(!motionWanted));
  }
  motionToggle.addEventListener("click", () => {
    motionWanted = !motionWanted;
    setCoverMotion(motionWanted);
    motionLabel();
  });
  motionLabel();

  function concept(c) {
    const idx = order.indexOf(c.id), p=byId[order[idx-1]], n=byId[order[idx+1]];
    const rel = relationList(c.id);
    return '<p class="kicker">'+esc(fT[c.f].t)+'</p><h2>'+esc(c.t)+'</h2>'+D.pages[c.id]
      + (rel.length ? '<h3>Connections</h3><div class="links">'+rel.map(r=>'<a class="chip" href="#'+esc(r.id)+'" style="border-color:'+K[r.kind]+'"><small style="color:'+K[r.kind]+'">'+esc(r.label)+'</small>'+esc(byId[r.id].t)+'</a>').join("")+'</div>' : '')
      + '<div class="pn"><span>'+(p?link(p.id,"‹ "+p.t):link("contents","‹ Encyclopedia"))+'</span><span>'+(n?link(n.id,n.t+" ›"):link("contents","Encyclopedia ›"))+'</span></div>';
  }
  function contents() {
    return '<h2>Encyclopedia</h2><p>Six foundations, 31 written concepts. Read the plain-language explanation first, then open Examine and Investigate as curiosity leads you. '+link("the-question","Start with the question")+' or '+link("evidence","review the claim labels")+'.</p>'
      +'<label for="concept-filter">Find a concept</label><input class="filter-input" type="search" id="concept-filter" placeholder="e.g. memory, precision" autocomplete="off" style="width:100%;margin:6px 0"><p id="filter-status" class="filter-status" aria-live="polite"></p><div id="concept-groups">'
      +D.found.map(f=>'<section class="found" data-found="'+esc(f.id)+'"><h3>'+esc(f.t)+'</h3><p>'+esc(f.d)+'</p><ul class="clist">'+D.con.filter(c=>c.f===f.id).map(c=>'<li data-concept="'+esc(c.id)+'">'+link(c.id,c.t)+'</li>').join("")+'</ul></section>').join("")+'</div>';
  }
  function wireContents() {
    const input=document.getElementById("concept-filter");
    function filter(){
      const term=input.value.trim().toLowerCase(); let count=0;
      view.querySelectorAll("[data-concept]").forEach(el=>{
        const c=byId[el.dataset.concept];const found=[c.t,c.d,fT[c.f].t].join(" ").toLowerCase().includes(term);
        el.hidden=!found;if(found)count++;
      });
      view.querySelectorAll("[data-found]").forEach(el=>{el.hidden=!el.querySelector("li:not([hidden])")});
      document.getElementById("filter-status").textContent=count+" of "+D.con.length+" concepts"+(count===0?". Try a broader term.":".");
    }
    input.addEventListener("input",filter);filter();
  }
  function journey(){
    return '<h2>The Journey</h2><p>A guided exploration from a familiar rhythm to the scope and limits of inquiry. Follow the seven chapters in order, or enter anywhere.</p><ol class="chap">'+D.chapters.map(c=>'<li>'+link(c.id,c.n+". "+c.t)+'<span>'+esc(c.d)+'</span></li>').join("")+'</ol><p>'+link("evidence","Explore the evidence and research standing ›")+'</p>';
  }
  // Two levels: six-foundation overview and a single-concept relationship map.
  // The list below the graph offers the same navigation without relying on colour or SVG.
  function atlas(){
    const opts=D.found.map(f=>'<option value="'+f.id+'">'+esc(f.t)+'</option>').join("");
    const all=D.found.map(f=>'<optgroup label="'+esc(f.t)+'">'+D.con.filter(c=>c.f===f.id).map(c=>'<option value="'+c.id+'">'+esc(c.t)+'</option>').join("")+'</optgroup>').join("");
    return '<h2>Atlas</h2><p>Start with a foundation, or choose an individual concept to see its connections. The overview groups the links by foundation; the concept view shows the stated, directed relationships.</p><div class="lab-controls"><label for="atlas-found">Foundation</label><select id="atlas-found"><option value="">All foundations</option>'+opts+'</select><label for="atlas-concept">Concept</label><select id="atlas-concept"><option value="">Choose a concept</option>'+all+'</select><button id="atlas-overview" type="button">Overview</button></div><div id="atlas-graph"></div><div id="atlas-detail"></div>';
  }
  function wrapLabel(s,max=19){
    const words=s.split(/\s+/), lines=[];let l="";
    for(const w of words){if(l&&l.length+w.length+1>max){lines.push(l);l=w;}else l+=(l?" ":"")+w;}if(l)lines.push(l);return lines;
  }
  function mapNode(id,label,x,y,w,h,center=false,type="concept"){
    const lines=wrapLabel(label,atlasMobile&&type==="concept"?16:w>135?22:18), top=y-(lines.length-1)*8;
    return '<g class="atlas-node" data-atlas-kind="'+type+'" data-atlas-id="'+esc(id)+'" tabindex="0" role="button" aria-label="'+esc(label)+'"><rect x="'+(x-w/2)+'" y="'+(y-h/2)+'" width="'+w+'" height="'+h+'" rx="8" fill="'+(center?"#57482c":"#171422")+'" stroke="#d9b56c" stroke-width="'+(center?"2":"1.2")+'"/><text x="'+x+'" y="'+top+'" text-anchor="middle" fill="#f2e7d2" font-size="14" font-family="Georgia,serif" dominant-baseline="middle">'+lines.map((l,i)=>'<tspan x="'+x+'" dy="'+(i?16:0)+'">'+esc(l)+'</tspan>').join("")+'</text></g>';
  }
  function atlasOverview(){
    const portrait=[[160,48],[244,140],[244,280],[160,372],[76,280],[76,140]];
    const points=Object.fromEntries(D.found.map((f,i)=>{let a=-Math.PI/2+i*Math.PI/3;return[f.id,atlasMobile?portrait[i]:[340+228*Math.cos(a),215+157*Math.sin(a)]]}));
    let svg='<svg class="map" viewBox="'+(atlasMobile?"0 0 320 420":"0 0 680 430")+'" role="group" aria-label="Six foundations and their cross-foundation relationships">';
    const edges={};
    D.edges.forEach(([a,b])=>{const fa=byId[a].f,fb=byId[b].f;if(fa===fb)return;const key=[fa,fb].sort().join("|");edges[key]=(edges[key]||0)+1;});
    Object.entries(edges).forEach(([key,count])=>{let [a,b]=key.split("|"),[x1,y1]=points[a],[x2,y2]=points[b];svg+='<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="#d9b56c" stroke-opacity=".45" stroke-width="'+Math.min(1+count*.5,5)+'"><title>'+esc(fT[a].t+" — "+fT[b].t+": "+count+" stated links")+'</title></line>';});
    D.found.forEach(f=>{let [x,y]=points[f.id];svg+=mapNode(f.id,f.t,x,y,132,50,atlasTerritory===f.id,"foundation");});
    return svg+'</svg><p class="ex-small">Thicker lines represent more stated links between foundations, not stronger evidence.</p>';
  }
  function drawAtlas(){
    const graph=document.getElementById("atlas-graph"), detail=document.getElementById("atlas-detail"), found=document.getElementById("atlas-found"), select=document.getElementById("atlas-concept");
    found.value=atlasTerritory;select.value=atlasFocus;
    if(atlasFocus){
      const c=byId[atlasFocus],r=relationList(c.id),groups=Object.groupBy?Object.groupBy(r,x=>x.id):r.reduce((o,x)=>((o[x.id]??=[]).push(x),o),{});
      const ids=Object.keys(groups), n=ids.length;
      const height=atlasMobile?Math.max(160,n*88+16):440, cy=height/2, cx=atlasMobile?75:340;
      let svg='<svg class="map" viewBox="0 0 '+(atlasMobile?320:680)+' '+height+'" role="group" aria-label="'+esc("Relationships of "+c.t)+'">';
      let nodes="";
      ids.forEach((id,i)=>{
        const a=-Math.PI/2+i*2*Math.PI/n,x=atlasMobile?241:cx+230*Math.cos(a),y=atlasMobile?height/2+(i-(n-1)/2)*88:cy+165*Math.sin(a),kind=groups[id][0].kind;
        // On narrow screens the hub and its neighbours occupy separate columns.
        // Edges stay within the gutter instead of passing through other nodes.
        svg+='<line x1="'+(atlasMobile?cx+70:cx)+'" y1="'+cy+'" x2="'+(atlasMobile?x-74:x)+'" y2="'+y+'" stroke="'+K[kind]+'" stroke-width="2" opacity=".9"'+(kind==="Analogy"?' stroke-dasharray="5 4"':"")+'><title>'+esc(groups[id].map(v=>v.label).join("; "))+'</title></line>';
        nodes+=mapNode(id,byId[id].t,x,y,atlasMobile?148:142,atlasMobile?76:64);
      });
      graph.innerHTML=svg+nodes+mapNode(c.id,c.t,cx,cy,atlasMobile?140:164,atlasMobile?80:72,true)+'</svg><div class="legend">'+Object.entries(K).map(([k,col])=>'<span><i style="background:'+col+'"></i>'+k+'</span>').join("")+'</div>';
      detail.innerHTML='<div class="panel"><p class="kicker">'+esc(fT[c.f].t)+'</p><h3>'+esc(c.t)+'</h3><p>'+esc(c.d)+'</p><p>'+link(c.id,"Read the concept ›")+'</p><div class="atlas-links">'+ids.map(id=>'<button type="button" data-focus="'+esc(id)+'"><span>'+esc(groups[id].map(v=>v.label).join(" · "))+'</span>'+esc(byId[id].t)+'</button>').join("")+'</div></div>';
    } else {
      graph.innerHTML=atlasOverview();
      const fs=atlasTerritory?[fT[atlasTerritory]]:D.found;
      detail.innerHTML=fs.map(f=>'<section class="found"><h3>'+esc(f.t)+'</h3><p>'+esc(f.d)+'</p><div class="atlas-links">'+D.con.filter(c=>c.f===f.id).map(c=>'<button type="button" data-focus="'+esc(c.id)+'">'+esc(c.t)+'</button>').join("")+'</div></section>').join("");
    }
    function focus(id){atlasFocus=id;atlasTerritory=byId[id].f;drawAtlas();document.getElementById("atlas-concept").focus({preventScroll:true});}
    function activate(el){if(el.dataset.atlasKind==="foundation"){atlasTerritory=el.dataset.atlasId;atlasFocus="";drawAtlas();found.focus({preventScroll:true});}else focus(el.dataset.atlasId);}
    graph.querySelectorAll("[data-atlas-id]").forEach(el=>{
      el.addEventListener("click",()=>activate(el));el.addEventListener("keydown",ev=>{if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();activate(el)}});
    });
    detail.querySelectorAll("[data-focus]").forEach(el=>el.addEventListener("click",()=>focus(el.dataset.focus)));
  }
  function wireAtlas(){
    document.getElementById("atlas-found").addEventListener("change",ev=>{atlasTerritory=ev.target.value;atlasFocus="";drawAtlas()});
    document.getElementById("atlas-concept").addEventListener("change",ev=>{atlasFocus=ev.target.value;if(atlasFocus)atlasTerritory=byId[atlasFocus].f;drawAtlas()});
    document.getElementById("atlas-overview").addEventListener("click",()=>{atlasTerritory="";atlasFocus="";drawAtlas()});
    drawAtlas();
  }
  function initRadix(){
    const b=document.getElementById("radix-base"),k=document.getElementById("radix-step"),out=document.getElementById("radix-output");
    function update(){
      const base=+b.value, step=+k.value, seen=new Map(), seq=[], digits=[];
      let r=1;
      while(r!==0&&!seen.has(r)){seen.set(r,seq.length);seq.push(r);digits.push(Math.floor(r*base/7));r=(r*base)%7;}
      const repeat=r!==0,start=repeat?seen.get(r):digits.length;
      const num=repeat?"0."+digits.slice(0,start).join("")+"("+digits.slice(start).join("")+")":"0."+digits.join("");
      let states=[],s=1,ss=new Set();while(!ss.has(s)){ss.add(s);states.push(s);for(let i=0;i<step;i++)s=(s*base)%7;if(s===0){states.push(0);break;}}
      out.innerHTML="<p><strong>"+num+"</strong> in base "+base+" (parentheses indicate the repeating block).</p><p>Ordinary remainders: "+seq.concat(r).join(" → ")+(repeat?" · period "+(digits.length-start):" · terminates")+"</p><p>Sample every "+step+": "+states.concat(s!==0?[s]:[]).join(" → ")+" · "+(repeat?ss.size+" distinct nonzero states":"reaches zero")+"</p>"+(base===10&&step===5?"<p>The six remainders are all present, in reverse cycle order.</p>":"");
    }
    b.addEventListener("change",update);k.addEventListener("change",update);update();
  }
  function initCycles(){
    const select=document.getElementById("cycle-pair"),grid=document.getElementById("cycle-grid"),out=document.getElementById("cycle-output");let t=0;
    const gcd=(a,b)=>b?gcd(b,a%b):a;
    function update(){
      const [a,b]=select.value.split(",").map(Number),period=a*b/gcd(a,b);let html="";
      grid.className="cycle-grid";grid.style.gridTemplateColumns="repeat("+b+",minmax(0,1fr))";
      for(let i=0;i<a;i++)for(let j=0;j<b;j++){const visited=(i-j)%gcd(a,b)===0,current=i===t%a&&j===t%b;html+='<div class="cycle-cell'+(visited?" visited":"")+(current?" current":"")+'" aria-label="'+i+", "+j+(visited?", accessible":", inaccessible")+(current?", current":"")+'">'+i+","+j+'</div>';}
      grid.innerHTML=html;
      out.innerHTML="<p>Step "+t+" · current pair ("+t%a+", "+t%b+")</p><p><strong>"+period+" of "+a*b+" pairs accessible.</strong> First positive joint return: "+period+". "+(period===a*b?"All combinations are reachable.":"Uniform component cycles do not imply a uniform joint product along this trajectory.")+"</p>";
    }
    select.addEventListener("change",()=>{t=0;update()});document.getElementById("cycle-next").addEventListener("click",()=>{t++;update()});document.getElementById("cycle-reset").addEventListener("click",()=>{t=0;update()});update();
  }
  function initCapacity(){
    const a=document.getElementById("load-a"),b=document.getElementById("load-b"),extra=document.getElementById("load-extra"),out=document.getElementById("load-output");
    const accept=n=>n<=12?"accept":"reject";
    function update(){
      const x=+a.value,y=+b.value,legacy=2*x+y,revised=x+2*y,sum=x+y;
      document.getElementById("load-a-value").textContent=x;document.getElementById("load-b-value").textContent=y;
      a.setAttribute("aria-valuetext",String(x));b.setAttribute("aria-valuetext",String(y));
      out.innerHTML="<p>Legacy instrument: 2a+b = <strong>"+legacy+" · "+accept(legacy)+"</strong></p><p>Reference (visible in this demonstration): a+2b = <strong>"+revised+" · "+accept(revised)+"</strong></p><p>"+(accept(legacy)===accept(revised)?"Both decisions agree for this case.":"The decisions disagree.")+"</p>"+(extra.checked?"<p>Complementary measurement S = "+sum+". Recover revised load as 3S − legacy = "+(3*sum-legacy)+".</p>":"<p>The legacy total alone cannot always recover the new load.</p>");
    }
    [a,b,extra].forEach(el=>el.addEventListener("input",update));document.getElementById("load-mirror").onclick=()=>{a.value=2;b.value=6;update()};document.getElementById("load-diagonal").onclick=()=>{a.value=b.value=4;update()};update();
  }
  function initBell(){
    const $=id=>document.getElementById(id);if(!$("bell"))return;
    let reduced=matchMedia("(prefers-reduced-motion: reduce)").matches, paused=reduced, elapsed=0, lastTime=null, precise=false, alternate=false, hist=[];
    const period=y=>0.5*(1+0.004*Math.pow(Math.max(0,y-1840)/186,1.3));
    const fmt=n=>n>=1e9?(n/1e9).toFixed(2)+" billion":n>=1e6?(n/1e6).toFixed(1)+" million":Math.round(n).toLocaleString();
    const pause=document.createElement("button");pause.type="button";pause.id="bell-pause";$("precise").parentElement.prepend(pause);
    function label(){pause.textContent=paused?"Play bell":"Pause bell";pause.setAttribute("aria-pressed",String(paused));}
    function plot(){
      if(!hist.length)return;
      const yMax=Math.max(1,hist.at(-1)[0]-1840),pm=Math.max(1e-9,hist.at(-1)[1]-0.5);
      const s=hist.map(([y,p])=>[(y-1840)/yMax*580+10,128-(p-0.5)/pm*100].map(v=>v.toFixed(1)).join(",")).join(" ");
      $("driftline").setAttribute("points",s);$("driftalt").setAttribute("points",s);
    }
    function frame(now){
      if(!$("bell"))return;
      if(!paused&&lastTime!==null)elapsed+=Math.min((now-lastTime)/1000,.1);
      lastTime=now;
      const y=Math.min(2026,1840+elapsed*4),p=period(y);
      if(!hist.length||y-hist.at(-1)[0]>=1)hist.push([y,p]);if(precise)plot();
      const x=300+105*Math.sin(elapsed/.5*Math.PI);
      $("ball").setAttribute("cx",x.toFixed(1));$("thread").setAttribute("x2",x.toFixed(1));
      $("flash").setAttribute("cx",x>300?412:188);$("flash").setAttribute("opacity",!paused&&Math.abs(Math.sin(elapsed/.5*Math.PI))>.985?.5:0);
      $("years").textContent="Year "+Math.floor(y);$("strikes").textContent=fmt((y-1840)*365.25*86400*2);
      $("period").textContent=precise?p.toFixed(6)+" s":p.toFixed(1)+" s";
      if(!paused)bellRaf=requestAnimationFrame(frame);
    }
    pause.onclick=()=>{paused=!paused;label();cancelAnimationFrame(bellRaf);lastTime=null;frame(performance.now());};
    $("precise").onclick=()=>{precise=!precise;$("precise").setAttribute("aria-pressed",String(precise));$("driftsvg").hidden=!precise;$("driftalt").hidden=!alternate;$("exnote").textContent=precise?"Measured precisely, the illustrative time between strikes creeps upward as years pass.":"To the eye, every swing is the same.";frameWhenPaused();};
    $("why").onclick=()=>{precise=true;alternate=true;$("driftsvg").hidden=false;$("precise").setAttribute("aria-pressed","true");$("driftalt").hidden=false;$("exnote").textContent="Two hypothetical causes — fading batteries (gold) and a slowly dampening room (blue, dashed) — produce identical drift in this illustration. The swing alone cannot distinguish them.";frameWhenPaused();};
    $("open").onclick=()=>{$("exnote").textContent="Opening them could reveal what is inside — and could end the experiment. This button illustrates the cost of an examination; it does not model a real opening.";};
    function frameWhenPaused(){if(paused)frame(performance.now());}
    label();frame(performance.now());
  }
  function route(){
    cancelAnimationFrame(bellRaf);
    let id=location.hash.slice(1);
    if(!id){
      reader.hidden=true;cover.hidden=false;setCoverMotion(motionWanted);
      document.title="GoR — The Geography of Repetition";
      window.scrollTo(0,0);return;
    }
    cover.hidden=true;setCoverMotion(false);reader.hidden=false;
    let h,title;
    if(id==="contents"){h=contents();title="Encyclopedia"}
    else if(id==="atlas"){h=atlas();title="Atlas"}
    else if(id==="journey"){h=journey();title="The Journey"}
    else if(D.chapterPages[id]){h=D.chapterPages[id];title=D.chapters.find(c=>c.id===id).t}
    else if(id==="the-question"){h="<h2>The question, closer</h2>"+D.question;title="The question, closer"}
    else if(id==="evidence"){h=D.evidence;title="Evidence and standing"}
    else if(byId[id]){h=concept(byId[id]);title=byId[id].t}
    else {id="entrance";title="Entering GoR";h="<h2>Entering GoR</h2>"+D.entrance;}
    view.innerHTML=h;
    document.title="GoR — "+title;
    const current=byId[id]?"contents":id.startsWith("chapter-")?"journey":id==="the-question"?"entrance":id;
    reader.querySelectorAll("nav a").forEach(a=>{if(a.getAttribute("href")==="#"+current)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current");});
    if(id==="contents")wireContents();
    if(id==="atlas")wireAtlas();
    if(id==="chapter-1")initBell();
    if(id==="chapter-2")initRadix();
    if(id==="chapter-3")initCycles();
    if(id==="chapter-4")initCapacity();
    window.scrollTo(0,0);view.focus({preventScroll:true});
  }
  for(const id of ["enterCrystal","enterText"])document.getElementById(id).addEventListener("click",()=>{location.hash="entrance"});
  document.getElementById("back").addEventListener("click",()=>{location.hash=""});
  window.addEventListener("hashchange",route);
  window.addEventListener("resize",()=>{
    const narrow=matchMedia("(max-width:600px)").matches;
    if(narrow===atlasMobile)return;
    atlasMobile=narrow;
    if(location.hash==="#atlas")drawAtlas();
  });
  route();
})();
