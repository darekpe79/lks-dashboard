const el=id=>document.getElementById(id);
const esc=v=>String(v??"—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const date=v=>v?new Date(v).toLocaleString("pl-PL",{timeZone:"Europe/Warsaw",day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"}):"—";
let d,tab=0,mode="total",selected=null;
const tabs=["Pulpit","Ostatni mecz","Najbliższy mecz","Terminarz","Tabela","Zawodnicy","Analityka"];
const card=(title,body)=>'<article class="card"><h2>'+esc(title)+'</h2>'+body+'</article>';
const grid=(...s)=>'<div class="grid">'+s.join("")+'</div>';
const table=(heads,rows)=>'<div class="scroll"><table><thead><tr>'+heads.map(h=>'<th>'+esc(h)+'</th>').join("")+'</tr></thead><tbody>'+rows.join("")+'</tbody></table></div>';
const tr=(a,cls="")=>'<tr class="'+cls+'">'+a.map(v=>'<td>'+esc(v)+'</td>').join("")+'</tr>';
const logo=t=>t?.logo&&/^https:\/\/highlightly\.net\//.test(t.logo)?'<img loading="lazy" src="'+esc(t.logo)+'" alt="">':"";
const team=t=>'<div class="team">'+logo(t)+esc(t?.name)+'</div>';
const done=m=>m.state.description==="Finished";
const score=m=>m.state.score.current;
const result=(m,id=d.teamId)=>{let [a,b]=score(m).split("-").map(Number);if(m.awayTeam.id===id)[a,b]=[b,a];return a>b?"W":a===b?"D":"L"};
const form=(ms,id=d.teamId)=>'<div class="form">'+ms.filter(done).slice(-5).map(m=>{let r=result(m,id);return '<span class="'+r+'" title="'+esc(m.homeTeam.name+" "+score(m)+" "+m.awayTeam.name)+'">'+({W:"Z",D:"R",L:"P"}[r])+'</span>'}).join("")+'</div>';
const match=(m,showLink=true)=>m?'<small>'+esc(date(m.date))+' · '+esc(m.round.replace("Regular Season - ","Kolejka "))+'</small><div class="match">'+team(m.homeTeam)+'<div class="score">'+esc(score(m)||"– : –")+'</div>'+team(m.awayTeam)+'</div>'+(showLink?'<button class="link" data-match="'+m.id+'">Szczegóły →</button>':""):'<p class="muted">Brak danych</p>';
const rows=()=>d.standings.groups.flatMap(g=>g.standings);
const completed=()=>d.matches.filter(done);
const next=()=>d.matches.find(m=>m.state.description==="Not started"&&Date.parse(m.date)>=Date.now());
const prev=()=>completed().at(-1);
const stats=(m,id)=>Object.fromEntries((m?.statistics||[]).find(s=>s.team.id===id)?.statistics?.map(s=>[s.displayName,s.value])||[]);
const labels={"Attacks":"Ataki","Free Kicks":"Rzuty wolne","Throw-Ins":"Auty","Goal Kicks":"Wykopy od bramki","Shots accuracy":"Celność strzałów","Possession":"Posiadanie piłki","Shots on target":"Strzały celne","Corners":"Rzuty rożne","Offsides":"Spalone","Red cards":"Czerwone kartki","Shots off target":"Strzały niecelne","Blocked shots":"Strzały zablokowane","Yellow cards":"Żółte kartki"};
const events={"Goal":"Bramka","Penalty":"Gol z karnego","Missed Penalty":"Niewykorzystany karny","VAR Goal Cancelled":"Bramka anulowana przez VAR","Yellow Card":"Żółta kartka","Red Card":"Czerwona kartka","Substitution":"Zmiana"};
const display=(k,v)=>v==null?"—":["Possession","Shots accuracy"].includes(k)?Math.round(v*100)+"%":v;
function prediction(m){return compactPrediction(m)}
function detail(m){if(!m)return "";let x=d.details[String(m.id)];if(!x)return card("Szczegóły",match(m,false)+'<p class="notice">Szczegóły jeszcze niepobrane.</p>');let a=stats(x,m.homeTeam.id),b=stats(x,m.awayTeam.id);let ev=(x.events||[]).map(e=>'<div class="event"><b>'+esc(e.time)+'′</b><div><small>'+esc(e.team?.name)+' · '+esc(events[e.type]||e.type)+'</small><br><b>'+esc(e.player)+'</b>'+ (e.assist&&["Goal","Penalty"].includes(e.type)?' · asysta: '+esc(e.assist):"")+(e.substituted?' / '+esc(e.substituted):"")+'</div></div>').join("");return card("Szczegóły meczu",match(m,false))+grid(card("Wydarzenia",ev||'<p class="muted">Brak wydarzeń</p>'),card("Statystyki",table([m.homeTeam.name,"Statystyka",m.awayTeam.name],Object.keys({...a,...b}).map(k=>tr([display(k,a[k]),labels[k]||k,display(k,b[k])]))))+card("Prognoza przedmeczowa",prediction(x)))}

const pct=n=>Number.isFinite(n)?n.toLocaleString("pl-PL",{minimumFractionDigits:2,maximumFractionDigits:2})+"%":"—";
const shortDate=v=>new Date(v).toLocaleDateString("pl-PL",{timeZone:"Europe/Warsaw",day:"2-digit",month:"2-digit"});
const predRows=m=>(m?.predictions?.prematch||[]).filter(p=>p.modelType==="three-way"&&Date.parse(p.generatedAt)<Date.parse(m.date)&&["home","draw","away"].every(k=>{let v=parseFloat(p.probabilities?.[k]);return Number.isFinite(v)&&v>=0&&v<=100})).sort((a,b)=>Date.parse(a.generatedAt)-Date.parse(b.generatedAt));
function predItems(m){return ["home","draw","away"].map(k=>({key:k,name:k==="draw"?"Remis":m[k+"Team"].name,color:k==="draw"?"#737985":m[k+"Team"].id===d.teamId?"#bc102b":"#294b74"}))}
function compactPrediction(m){const p=predRows(m).at(-1);if(!p)return '<p class="muted">Brak prognozy przedmeczowej w API.</p>';const items=predItems(m),max=Math.max(...items.map(x=>parseFloat(p.probabilities[x.key]))),leaders=items.filter(x=>parseFloat(p.probabilities[x.key])===max);const summary=leaders.length!==1?"Model nie wskazuje jednoznacznego faworyta.":leaders[0].key==="draw"?"Według modelu najbardziej prawdopodobny jest remis.":"Według modelu największe szanse na zwycięstwo ma "+leaders[0].name+".";return '<div class="forecast-mini"><div class="eyebrow">PROGNOZA MODELU HIGHLIGHTLY</div><div class="prob-grid">'+items.map(x=>'<div><small>'+esc(x.name)+'</small><b style="color:'+x.color+'">'+pct(parseFloat(p.probabilities[x.key]))+'</b></div>').join("")+'</div><p class="forecast-explanation">'+esc(summary)+' Są to szacowane prawdopodobieństwa wyniku, nie kursy bukmacherskie ani gwarancja rezultatu.</p><small>Prognoza z: '+esc(date(p.generatedAt))+'</small></div>'}
function hero(m,upcoming){let title=upcoming?"NAJBLIŻSZY MECZ":"OSTATNI MECZ";return '<article class="match-hero '+(upcoming?'next-hero':'last-hero')+'"><div class="eyebrow">'+title+'</div>'+ (m?'<div class="hero-date">'+esc(date(m.date))+' · '+esc(m.round.replace("Regular Season - ","Kolejka "))+'</div><div class="match">'+team(m.homeTeam)+'<div class="score">'+esc(score(m)||"VS")+'</div>'+team(m.awayTeam)+'</div><button class="hero-button" '+(upcoming?'data-tab="2"':'data-tab="1"')+'>'+(upcoming?'Zapowiedź i analiza →':'Relacja i statystyki →')+'</button>':'<p>Brak danych</p>')+'</article>'}
function formCards(ms,id=d.teamId){return '<div class="form-cards">'+ms.filter(done).slice(-5).map(m=>{let r=result(m,id),home=m.homeTeam.id===id,o=home?m.awayTeam:m.homeTeam;return '<button class="form-match" data-match="'+m.id+'"><span class="result-pill '+r+'">'+({W:"Z",D:"R",L:"P"}[r])+'</span>'+logo(o)+'<strong>'+esc(o.name)+'</strong><b>'+esc(score(m))+'</b><small>'+shortDate(m.date)+' · '+(home?"DOM":"WYJAZD")+'</small></button>'}).join("")+'</div>'}
function dashboard(){let r=rows().find(r=>r.team.id===d.teamId),t=r.total,n=next(),p=prev(),games=completed();let clean=games.filter(m=>{let s=score(m).split("-").map(Number);return s[m.homeTeam.id===d.teamId?1:0]===0}).length;let league=rows().slice().sort((a,b)=>a.position-b.position),near=league.slice(Math.max(0,r.position-3),Math.min(league.length,Math.max(3,r.position+2)));return '<div class="hero-grid">'+hero(p,false)+hero(n,true)+'</div><div class="kpis">'+[["Miejsce",r.position+"."],["Punkty",r.points],["Mecze",t.games],["Z–R–P",[t.wins,t.draws,t.loses].join("–")],["Bramki",t.scoredGoals+":"+t.receivedGoals],["Czyste konta",clean]].map(([k,v])=>'<div class="kpi"><small>'+k+'</small><b>'+esc(v)+'</b></div>').join("")+'</div><div class="dashboard-grid">'+card("Forma ŁKS",formCards(games))+card("Najbliższy mecz · szanse",compactPrediction(n?d.details[String(n.id)]:null)+'<button class="link" data-tab="2">Analiza najbliższego meczu →</button>')+'</div>'+card("Sytuacja w lidze",table(["#","Drużyna","M","BR","PKT"],near.map(x=>tr([x.position,x.team.name,x.total.games,x.total.scoredGoals+":"+x.total.receivedGoals,x.points],x.team.id===d.teamId?"lks":"")))+'<button class="link" data-tab="4">Pełna tabela →</button>')}

function lastMatch(){const m=prev();return m?detail(m)+ '<button class="link" data-tab="3">Zobacz cały terminarz →</button>':card("Ostatni mecz","Brak zakończonych spotkań")}
function opponent(){let m=next();if(!m)return card("Najbliższy mecz","Brak zaplanowanego spotkania");let id=m.homeTeam.id===d.teamId?m.awayTeam.id:m.homeTeam.id,rs=rows(),a=rs.find(r=>r.team.id===d.teamId),b=rs.find(r=>r.team.id===id),x=d.details[String(m.id)];let f=(d.opponentMatches||[]).filter(done).slice(-5).reverse();return '<div class="hero-grid single-hero">'+hero(m,true).replace('data-tab="2"','data-match="'+m.id+'"').replace('Zapowiedź i analiza →','Szczegóły spotkania →')+'</div>'+card("Prognoza przedmeczowa",compactPrediction(x))+grid(card("Forma ligowa rywala",form(d.opponentMatches||[],id)+table(["Data","Przeciwnik","Wynik","R"],f.map(g=>tr([shortDate(g.date),g.homeTeam.id===id?g.awayTeam.name:g.homeTeam.name,score(g),({W:"Z",D:"R",L:"P"})[result(g,id)]])))),card("Porównanie drużyn",b?table([a.team.name,"Statystyka",b.team.name],[tr([a.position,"Miejsce",b.position]),tr([a.points,"Punkty",b.points]),tr([a.total.games,"Mecze",b.total.games]),tr([a.total.scoredGoals,"Bramki zdobyte",b.total.scoredGoals]),tr([a.total.receivedGoals,"Bramki stracone",b.total.receivedGoals]),tr([a.total.wins+"–"+a.total.draws+"–"+a.total.loses,"Z–R–P",b.total.wins+"–"+b.total.draws+"–"+b.total.loses])]):"Brak danych"))}

/* Interactive tables only on the list/statistics tabs. */
const gridStates=new Map();
const collator=new Intl.Collator("pl",{numeric:true,sensitivity:"base"});
let activeGrid=null;
const normalizeSearch=v=>String(v??"").toLocaleLowerCase("pl").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/ł/g,"l");
const missing=v=>v==null||v===""||v==="—"||(typeof v==="number"&&!Number.isFinite(v));
const numberOrNull=v=>missing(v)||!Number.isFinite(Number(v))?null:Number(v);
function gridState(key){
  if(!gridStates.has(key))gridStates.set(key,{query:"",filters:{},sort:null});
  return gridStates.get(key);
}
function gridRows(g){
  const s=gridState(g.key),query=normalizeSearch(s.query.trim());
  let result=g.items.filter(r=>(!query||normalizeSearch(r.search).includes(query))&&g.filters.every(f=>!s.filters[f.key]||s.filters[f.key]==="all"||String(r.tags?.[f.key]??"")===s.filters[f.key]||(Array.isArray(r.tags?.[f.key])&&r.tags[f.key].includes(s.filters[f.key]))));
  if(s.sort){
    const {index,dir}=s.sort;
    result.sort((a,b)=>{
      const x=(a.sort||a.values)[index],y=(b.sort||b.values)[index];
      if(missing(x)||missing(y))return missing(x)===missing(y)?0:missing(x)?1:-1;
      return dir*(typeof x==="number"&&typeof y==="number"?x-y:collator.compare(String(x),String(y)));
    });
  }
  return result;
}
// Competition ranks are based on the full league, not just filtered rows.
function gridRanking(g){
  const sort=gridState(g.key).sort;
  if(g.key!=="standings"||!sort||sort.index<2)return null;
  const {index,dir}=sort;
  const value=r=>numberOrNull((r.sort||r.values)[index]);
  const all=g.items.filter(r=>value(r)!==null);
  return new Map(g.items.map(r=>[r,value(r)===null?"—":1+all.filter(other=>dir*(value(other)-value(r))<0).length]));
}
function gridHint(g){
  const sort=gridState(g.key).sort;
  return gridRanking(g)?"Rank. = miejsce wg "+g.columns[sort.index].label+(sort.dir===1?" ↑":" ↓")+" (ex aequo, cała tabela).":"Kliknij nagłówek, aby sortować.";
}
function gridHead(g){
  const s=gridState(g.key);
  return (gridRanking(g)?'<th scope="col" title="Miejsce w klasyfikacji według bieżącego sortowania">Rank.</th>':"")+g.columns.map((c,i)=>{
    if(c.sortable===false)return '<th scope="col">'+esc(c.label)+'</th>';
    const current=s.sort?.index===i,dir=current?s.sort.dir:0;
    return '<th scope="col" aria-sort="'+(dir===1?"ascending":dir===-1?"descending":"none")+'"><button type="button" class="sort-head'+(current?" sorted":"")+'" data-grid-sort="'+i+'" title="'+esc(c.title||("Sortuj: "+c.label))+'">'+esc(c.label)+' <span aria-hidden="true">'+(dir===1?"↑":dir===-1?"↓":"↕")+'</span></button></th>';
  }).join("");
}
function gridBody(g,items){
  const ranks=gridRanking(g);
  return items.length?items.map(r=>'<tr'+(r.cls?' class="'+esc(r.cls)+'"':'')+'>'+(ranks?'<td>'+esc(ranks.get(r))+'</td>':"")+r.values.map((v,i)=>'<td>'+(r.cells?.[i]??esc(v))+'</td>').join("")+'</tr>').join(""):'<tr><td class="muted" colspan="'+(g.columns.length+(ranks?1:0))+'">Brak wyników dla wybranych filtrów.</td></tr>';
}
function gridCount(g,items){return "Widoczne: "+items.length+" / "+g.items.length}
function interactiveTable(key,columns,items,options={}){
  const g={key,columns:columns.map(c=>typeof c==="string"?{label:c}:c),items,filters:options.filters||[]},s=gridState(key);
  activeGrid=g;
  const visible=gridRows(g);
  return '<div class="grid-tools"><label class="grid-field"><span>'+esc(options.searchLabel||"Szukaj")+'</span><input type="search" data-grid-query placeholder="'+esc(options.placeholder||"Wpisz nazwę…")+'" value="'+esc(s.query)+'"></label>'+
    g.filters.map(f=>'<label class="grid-field"><span>'+esc(f.label)+'</span><select data-grid-filter="'+esc(f.key)+'">'+f.options.map(([v,label])=>'<option value="'+esc(v)+'"'+((s.filters[f.key]||"all")===v?" selected":"")+'>'+esc(label)+'</option>').join("")+'</select></label>').join("")+
    '<button type="button" class="grid-reset" data-grid-reset>Wyczyść filtry i sortowanie</button></div><p class="grid-hint"><span data-grid-count aria-live="polite">'+gridCount(g,visible)+'</span><span data-grid-hint>'+esc(gridHint(g))+'</span></p><div class="scroll"><table class="interactive-grid"><thead><tr data-grid-head>'+gridHead(g)+'</tr></thead><tbody data-grid-body>'+gridBody(g,visible)+'</tbody></table></div>';
}
function redrawGrid(updateHead=false,focusIndex=null){
  if(!activeGrid)return;
  const view=el("view"),visible=gridRows(activeGrid),body=view.querySelector("[data-grid-body]");
  if(!body)return;
  body.innerHTML=gridBody(activeGrid,visible);
  view.querySelector("[data-grid-count]").textContent=gridCount(activeGrid,visible);
  view.querySelector("[data-grid-hint]").textContent=gridHint(activeGrid);
  if(updateHead){
    view.querySelector("[data-grid-head]").innerHTML=gridHead(activeGrid);
    if(focusIndex!==null)view.querySelector('[data-grid-sort="'+focusIndex+'"]')?.focus({preventScroll:true});
  }
}
const venueFilter={key:"venue",label:"Miejsce",options:[["all","Wszystkie"],["home","Dom"],["away","Wyjazd"]]};
const resultFilter={key:"result",label:"Rezultat ŁKS",options:[["all","Wszystkie"],["W","Zwycięstwa"],["D","Remisy"],["L","Porażki"]]};
const matchName=m=>m.homeTeam.name+" – "+m.awayTeam.name;
const matchVenue=m=>m.homeTeam.id===d.teamId?"home":"away";

function fixtures(){
  if(selected!==null){const m=d.matches.find(m=>m.id===selected);if(m)return '<div class="controls"><button data-back-matches>← Wróć do terminarza</button></div><div id="match-detail" tabindex="-1">'+detail(m)+'</div>';selected=null}
  const items=d.matches.map(m=>({values:[date(m.date),matchName(m),score(m)],sort:[Date.parse(m.date),matchName(m),null],cells:{1:'<button class="link" data-match="'+esc(m.id)+'">'+esc(matchName(m))+'</button>'},search:matchName(m),tags:{status:done(m)?"done":"future",venue:matchVenue(m),result:done(m)?result(m):""}}));
  return card("Wyniki i terminarz",interactiveTable("fixtures",[{label:"Data",dir:1},{label:"Mecz",dir:1},{label:"Wynik",sortable:false}],items,{searchLabel:"Szukaj meczu",placeholder:"Nazwa drużyny…",filters:[{key:"status",label:"Status",options:[["all","Wszystkie"],["done","Zakończone"],["future","Pozostałe"]]},venueFilter,resultFilter]}));
}
function standings(){
  let rs=rows().slice();const pts=r=>mode==="total"?r.points:3*r[mode].wins+r[mode].draws;
  rs.sort((a,b)=>mode==="total"?a.position-b.position:pts(b)-pts(a)||(b[mode].scoredGoals-b[mode].receivedGoals)-(a[mode].scoredGoals-a[mode].receivedGoals)||b[mode].scoredGoals-a[mode].scoredGoals||a.team.name.localeCompare(b.team.name));
  const items=rs.map((r,i)=>{const t=r[mode],position=mode==="total"?r.position:i+1,values=[position,r.team.name,t.games,t.wins,t.draws,t.loses,t.scoredGoals,t.receivedGoals,t.scoredGoals-t.receivedGoals,pts(r)];return {values,sort:[position,r.team.name,t.games,t.wins,t.draws,t.loses,t.scoredGoals,t.receivedGoals,t.scoredGoals-t.receivedGoals,pts(r)],cells:{1:logo(r.team)+esc(r.team.name)},search:r.team.name,cls:r.team.id===d.teamId?"lks":""}});
  return card("Tabela I ligi",'<div class="controls">'+[["total","Ogólna"],["home","Domowa"],["away","Wyjazdowa"]].map(([k,v])=>'<button data-mode="'+k+'" class="'+(mode===k?"active":"")+'">'+v+'</button>').join("")+'</div><p class="muted">'+(mode==="total"?"Pozycje dostawcy":"Klasyfikacja własna: punkty, bilans i bramki")+' · BZ: bramki zdobyte · BS: bramki stracone.</p>'+interactiveTable("standings",[{label:"Poz.",dir:1,title:"Sortuj według pozycji w wybranej tabeli"},{label:"Drużyna",dir:1},"M","Z","R","P",{label:"BZ",title:"Sortuj według bramek zdobytych"},{label:"BS",title:"Sortuj według bramek straconych",dir:1},"+/-","PKT"],items,{searchLabel:"Szukaj drużyny",placeholder:"Nazwa drużyny…"}));
}
function players(){let map=new Map(),covered=0;const add=(id,name,k)=>{if(!name)return;let key=id?"id:"+id:"name:"+name.toLowerCase();let p=map.get(key)||{name,g:0,a:0,y:0,r:0};if(name.length>p.name.length)p.name=name;p[k]++;map.set(key,p)};for(let m of completed()){let x=d.details[String(m.id)];if(!x?.events?.length)continue;covered++;for(let e of x.events){if(e.team.id!==d.teamId)continue;if(["Goal","Penalty"].includes(e.type)){add(e.playerId,e.player,"g");if(e.assist&&e.assistingPlayerId!==e.playerId)add(e.assistingPlayerId,e.assist,"a")}if(e.type==="Yellow Card")add(e.playerId,e.player,"y");if(e.type==="Red Card")add(e.playerId,e.player,"r")}}
  const items=[...map.values()].sort((a,b)=>b.g-a.g||b.a-a.a||a.name.localeCompare(b.name)).map(p=>({values:[p.name,p.g,p.a,p.y,p.r],search:p.name,tags:{event:[...(p.g?["goals"]:[]),...(p.a?["assists"]:[]),...(p.y?["yellow"]:[]),...(p.r?["red"]:[])]}}));
  return card("Zawodnicy ŁKS",'<p class="notice">Ranking z zarejestrowanych wydarzeń: '+covered+' / '+completed().length+' meczów. Nie zastępuje oficjalnych statystyk; brak pełnych składów i minut.</p>'+interactiveTable("players",[{label:"Zawodnik",dir:1},"Bramki","Asysty","ŻK","CK"],items,{searchLabel:"Szukaj zawodnika",placeholder:"Imię lub nazwisko…",filters:[{key:"event",label:"Zdarzenia",options:[["all","Wszyscy"],["goals","Strzelcy"],["assists","Asystujący"],["yellow","Żółte kartki"],["red","Czerwone kartki"]]}]}));
}
function analytics(){
  let sum=0;
  const items=completed().map(m=>{const r=result(m);sum+=({W:3,D:1,L:0})[r];const s=stats(d.details[String(m.id)],d.teamId);return {values:[matchName(m),sum,display("Possession",s.Possession),s["Shots on target"],s.Corners],sort:[matchName(m),sum,numberOrNull(s.Possession),numberOrNull(s["Shots on target"]),numberOrNull(s.Corners)],search:matchName(m),tags:{venue:matchVenue(m),result:r}}});
  return card("Analityka sezonu",interactiveTable("analytics",[{label:"Mecz",dir:1},"Punkty narastająco","Posiadanie","Strzały celne","Rożne"],items,{searchLabel:"Szukaj meczu",placeholder:"Nazwa drużyny…",filters:[venueFilter,resultFilter]})+'<p class="muted">Punkty narastająco oznaczają stan po danym meczu w kolejności sezonu; sortowanie i filtrowanie nie zmieniają tych wartości.</p>');
}
function render(){activeGrid=null;const crest=document.querySelector?.(".crest");if(crest){const t=rows().find(r=>r.team.id===d.teamId)?.team;if(t?.logo)crest.innerHTML=logo(t)}el("nav").innerHTML=tabs.map((t,i)=>'<button data-tab="'+i+'" aria-selected="'+(i===tab)+'">'+t+'</button>').join("");el("view").innerHTML=[dashboard,lastMatch,opponent,fixtures,standings,players,analytics][tab]();}
document.addEventListener("click",e=>{let b=e.target.closest("button");if(!b||!d)return;if(activeGrid&&b.hasAttribute("data-grid-sort")){const index=Number(b.dataset.gridSort),s=gridState(activeGrid.key);s.sort={index,dir:s.sort?.index===index?-s.sort.dir:(activeGrid.columns[index].dir||-1)};redrawGrid(true,index);return}if(activeGrid&&b.hasAttribute("data-grid-reset")){gridStates.delete(activeGrid.key);const view=el("view");view.querySelector("[data-grid-query]").value="";view.querySelectorAll("[data-grid-filter]").forEach(x=>x.value="all");redrawGrid(true);return}if(b.dataset.tab!==undefined){tab=Number(b.dataset.tab);selected=null;render();window.scrollTo({top:0,behavior:"auto"});return}if(b.dataset.mode){mode=b.dataset.mode;render()}if(b.hasAttribute("data-back-matches")){selected=null;render();el("view").scrollIntoView({block:"start"});return}if(b.dataset.match){selected=Number(b.dataset.match);tab=3;render();const target=el("match-detail");if(target){target.focus({preventScroll:true});target.scrollIntoView({block:"start"})}}});
document.addEventListener("input",e=>{if(activeGrid&&e.target.matches("[data-grid-query]")){gridState(activeGrid.key).query=e.target.value;redrawGrid()}});
document.addEventListener("change",e=>{if(activeGrid&&e.target.matches("[data-grid-filter]")){gridState(activeGrid.key).filters[e.target.dataset.gridFilter]=e.target.value;redrawGrid()}});
(async()=>{try{let r=await fetch("data/highlightly.json",{cache:"no-store"});if(!r.ok)throw Error("HTTP "+r.status);d=await r.json();el("status").textContent="Dane: Highlightly · Ostatnia aktualizacja: "+date(d.updated)+(d.warnings?.length?" · "+d.warnings.join("; "):"");render()}catch(e){el("status").textContent="Brak danych Highlightly. Uruchom aktualizację po skonfigurowaniu klucza.";console.error(e)}})();
