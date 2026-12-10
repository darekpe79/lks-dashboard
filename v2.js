const el=id=>document.getElementById(id);
const esc=v=>String(v??"—").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const date=v=>v?new Date(v).toLocaleString("pl-PL",{timeZone:"Europe/Warsaw",day:"numeric",month:"short",year:"numeric",hour:"2-digit",minute:"2-digit"}):"—";
let d,tab=0,mode="total",selected=null;
const tabs=["Pulpit","Ostatni mecz","Najbliższy mecz","Terminarz","Tabela","Kadra","Analityka"];

/* Client-side routing; GitHub project Pages uses hash URLs. */
const routePaths=["/","/ostatni-mecz","/najblizszy-mecz","/terminarz","/tabela","/kadra","/analityka"];
const hashRoutes=location.hostname.endsWith(".github.io");
const appBase=new URL(document.baseURI).pathname;
let routeMissing=false;
function routeHref(index,matchId=null){
  const path=matchId==null?routePaths[index]:"/mecz/"+matchId;
  return hashRoutes?appBase+(path==="/"?"":"#"+path):appBase+path.slice(1);
}
function readRoute(loc=location){
  let path=hashRoutes?(loc.hash.slice(1)||"/"):"/"+loc.pathname.slice(appBase.length);
  path=path.replace(/\/+$/,"")||"/";
  if(path==="/index.html")path="/";
  const index=routePaths.indexOf(path);
  if(index>=0)return {index,matchId:null,missing:false};
  const match=path.match(/^\/mecz\/([1-9]\d*)$/);
  if(match&&Number.isSafeInteger(Number(match[1])))return {index:3,matchId:Number(match[1]),missing:false};
  return {index:0,matchId:null,missing:true};
}
function loadRoute(){
  const r=readRoute();
  tab=r.index;selected=r.matchId;routeMissing=r.missing;
  render();
}
function navigate(index,matchId=null){
  if(!routePaths[index])return;
  const href=routeHref(index,matchId);
  if(routeMissing||tab!==index||selected!==matchId)history.pushState(null,"",href);
  tab=index;selected=matchId;routeMissing=false;
  render();
  window.scrollTo({top:0,behavior:"auto"});
}
function unavailableRoute(message){
  return card("Nie znaleziono",'<p>'+esc(message)+'</p><button class="link" data-tab="0">Wróć do pulpitu →</button><button class="link" data-tab="3">Przejdź do terminarza →</button>');
}

const card=(title,body)=>'<article class="card"><h2>'+esc(title)+'</h2>'+body+'</article>';
const grid=(...s)=>'<div class="grid">'+s.join("")+'</div>';
const table=(heads,rows)=>'<div class="scroll"><table><thead><tr>'+heads.map(h=>'<th>'+esc(h)+'</th>').join("")+'</tr></thead><tbody>'+rows.join("")+'</tbody></table></div>';
const tr=(a,cls="")=>'<tr class="'+cls+'">'+a.map(v=>'<td>'+esc(v)+'</td>').join("")+'</tr>';
// BEGIN GENERATED TEAM LOGOS
const TEAM_LOGOS={};
// END GENERATED TEAM LOGOS
const logo=t=>{
  const id=String(t?.id??""),src=Object.prototype.hasOwnProperty.call(TEAM_LOGOS,id)?TEAM_LOGOS[id]:null;
  if(src)return '<img class="team-logo" loading="lazy" decoding="async" src="'+esc(src)+'" alt="">';
  const name=String(t?.name??"").trim(),abbr=id==="2977582"?"ŁKS":name.split(/\s+/).slice(0,3).map(w=>w[0]).join("").toUpperCase();
  return '<span class="team-logo logo-fallback" aria-hidden="true">'+esc(abbr||"–")+'</span>';
};
const team=t=>'<div class="team">'+logo(t)+esc(t?.name)+'</div>';
const done=m=>m.state.description==="Finished";
const score=m=>m.state.score.current;
const result=(m,id=d.teamId)=>{let [a,b]=score(m).split("-").map(Number);if(m.awayTeam.id===id)[a,b]=[b,a];return a>b?"W":a===b?"D":"L"};
const form=(ms,id=d.teamId)=>'<div class="form">'+ms.filter(done).slice(-5).map(m=>{let r=result(m,id);return '<span class="'+r+'" title="'+esc(m.homeTeam.name+" "+score(m)+" "+m.awayTeam.name)+'">'+({W:"Z",D:"R",L:"P"}[r])+'</span>'}).join("")+'</div>';
const match=(m,showLink=true)=>m?'<small>'+esc(date(m.date))+' · '+esc(m.round.replace("Regular Season - ","Kolejka "))+'</small><div class="match">'+team(m.homeTeam)+'<div class="score">'+esc(score(m)||"– : –")+'</div>'+team(m.awayTeam)+'</div>'+(showLink?'<button class="link" data-match="'+m.id+'">Szczegóły →</button>':""):'<p class="muted">Brak danych</p>';
const rows=()=>d.standings.groups.flatMap(g=>g.standings);
const completed=()=>d.matches.filter(done);
const next=()=>d.matches.find(m=>!done(m)&&!["not started","postponed","cancelled","canceled","abandoned","suspended","awarded","walkover"].includes(m.state.description.toLowerCase())&&score(m)!=null&&Math.abs(Date.now()-Date.parse(m.date))<4*3600000)||d.matches.find(m=>m.state.description==="Not started"&&Date.parse(m.date)>=Date.now()-3*3600000);
const prev=()=>completed().at(-1);
const stats=(m,id)=>Object.fromEntries((m?.statistics||[]).find(s=>s.team.id===id)?.statistics?.map(s=>[s.displayName,s.value])||[]);
const labels={"Attacks":"Ataki","Free Kicks":"Rzuty wolne","Throw-Ins":"Auty","Goal Kicks":"Wykopy od bramki","Shots accuracy":"Celność strzałów","Possession":"Posiadanie piłki","Shots on target":"Strzały celne","Corners":"Rzuty rożne","Offsides":"Spalone","Red cards":"Czerwone kartki","Shots off target":"Strzały niecelne","Blocked shots":"Strzały zablokowane","Yellow cards":"Żółte kartki"};
const events={"Goal":"Bramka","Own Goal":"Bramka samobójcza","Penalty":"Gol z karnego","Missed Penalty":"Niewykorzystany karny","VAR Goal Cancelled":"Bramka anulowana przez VAR","Yellow Card":"Żółta kartka","Red Card":"Czerwona kartka","Substitution":"Zmiana"};
const display=(k,v)=>v==null?"—":["Possession","Shots accuracy"].includes(k)?Math.round(v*100)+"%":v;
function prediction(m){return compactPrediction(m)}
function renderEvent(e){
  const goal=["Goal","Penalty","Own Goal"].includes(e.type),cancelled=e.type==="VAR Goal Cancelled",missed=e.type==="Missed Penalty";
  const cls=goal?" event-goal":cancelled?" event-cancelled":missed?" event-missed":"";
  const mark=goal?'<span class="event-mark" aria-hidden="true">⚽</span>':cancelled?'<span class="event-mark event-var" aria-hidden="true">VAR</span>':missed?'<span class="event-mark" aria-hidden="true">×</span>':"";
  return '<div class="event'+cls+'"><b class="event-time">'+esc(e.time)+'′'+mark+'</b><div><small>'+esc(e.team?.name)+' · '+esc(events[e.type]||e.type)+'</small><br><b>'+esc(e.player)+'</b>'+(e.assist&&["Goal","Penalty"].includes(e.type)?' · asysta: '+esc(e.assist):"")+(e.substituted?' / '+esc(e.substituted):"")+'</div></div>';
}
function detail(m){if(!m)return "";let x=d.details[String(m.id)];if(!x)return card("Szczegóły",match(m,false)+'<p class="notice">Szczegóły jeszcze niepobrane.</p>');let a=stats(x,m.homeTeam.id),b=stats(x,m.awayTeam.id);let ev=(x.events||[]).map(renderEvent).join("");return card("Szczegóły meczu",match(m,false))+grid(card("Wydarzenia",ev||'<p class="muted">Brak wydarzeń</p>'),card("Statystyki",table([m.homeTeam.name,"Statystyka",m.awayTeam.name],Object.keys({...a,...b}).map(k=>tr([display(k,a[k]),labels[k]||k,display(k,b[k])]))))+card("Prognoza przedmeczowa",prediction(x)))}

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
  if(options.search===false)s.query="";
  activeGrid=g;
  const visible=gridRows(g);
  return '<div class="grid-tools'+(options.search===false?' no-search':'')+'">'+(options.search===false?"":'<label class="grid-field"><span>'+esc(options.searchLabel||"Szukaj")+'</span><input type="search" data-grid-query placeholder="'+esc(options.placeholder||"Wpisz nazwę…")+'" value="'+esc(s.query)+'"></label>')+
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
  if(activeGrid.key.startsWith("analytics-")&&el("analytics-extras"))el("analytics-extras").innerHTML=analyticsExtras(visible);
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
  return card("Wyniki i terminarz",interactiveTable("fixtures",[{label:"Data",dir:1},{label:"Mecz",dir:1},{label:"Wynik",sortable:false}],items,{search:false,filters:[{key:"status",label:"Status",options:[["all","Wszystkie"],["done","Zakończone"],["future","Pozostałe"]]},venueFilter,resultFilter]}));
}
function standings(){
  let rs=rows().slice();const pts=r=>mode==="total"?r.points:3*r[mode].wins+r[mode].draws;
  rs.sort((a,b)=>mode==="total"?a.position-b.position:pts(b)-pts(a)||(b[mode].scoredGoals-b[mode].receivedGoals)-(a[mode].scoredGoals-a[mode].receivedGoals)||b[mode].scoredGoals-a[mode].scoredGoals||a.team.name.localeCompare(b.team.name));
  const items=rs.map((r,i)=>{const t=r[mode],position=mode==="total"?r.position:i+1,values=[position,r.team.name,t.games,t.wins,t.draws,t.loses,t.scoredGoals,t.receivedGoals,t.scoredGoals-t.receivedGoals,pts(r)];return {values,sort:[position,r.team.name,t.games,t.wins,t.draws,t.loses,t.scoredGoals,t.receivedGoals,t.scoredGoals-t.receivedGoals,pts(r)],cells:{1:logo(r.team)+esc(r.team.name)},search:r.team.name,cls:r.team.id===d.teamId?"lks":""}});
  return card("Tabela I ligi",'<div class="controls">'+[["total","Ogólna"],["home","Domowa"],["away","Wyjazdowa"]].map(([k,v])=>'<button data-mode="'+k+'" class="'+(mode===k?"active":"")+'">'+v+'</button>').join("")+'</div><p class="muted">'+(mode==="total"?"Pozycje dostawcy":"Klasyfikacja własna: punkty, bilans i bramki")+' · BZ: bramki zdobyte · BS: bramki stracone.</p>'+interactiveTable("standings",[{label:"Poz.",dir:1,title:"Sortuj według pozycji w wybranej tabeli"},{label:"Drużyna",dir:1},"M","Z","R","P",{label:"BZ",title:"Sortuj według bramek zdobytych"},{label:"BS",title:"Sortuj według bramek straconych",dir:1},"+/-","PKT"],items,{search:false}));
}
/* Squad: roster from https://lkslodz.pl/mecze/kadra/, consulted 2026-12-05; manual snapshot. */
const squadRoster=[
  [
    1,
    "Łukasz Bomba",
    "BR"
  ],
  [
    12,
    "Mikołaj Ćwikliński",
    "BR"
  ],
  [
    40,
    "James Rhodes",
    "BR"
  ],
  [
    77,
    "Damian Węglarz",
    "BR"
  ],
  [
    3,
    "Krzysztof Fałowski",
    "OBR"
  ],
  [
    4,
    "Bartosz Farbiszewski",
    "OBR"
  ],
  [
    5,
    "Łukasz Wiech",
    "OBR"
  ],
  [
    6,
    "Sebastian Rudol",
    "OBR"
  ],
  [
    7,
    "Dominik Sokół",
    "OBR"
  ],
  [
    11,
    "Marcel Błachewicz",
    "OBR"
  ],
  [
    14,
    "Szymon Frakowski",
    "OBR"
  ],
  [
    22,
    "Artur Crăciun",
    "OBR"
  ],
  [
    37,
    "Julian Keiblinger",
    "OBR"
  ],
  [
    38,
    "Szymon Karasiński",
    "OBR"
  ],
  [
    8,
    "Kōki Hinokio",
    "POM"
  ],
  [
    10,
    "Igor Strzałek",
    "POM"
  ],
  [
    19,
    "Kacper Nowakowski",
    "POM"
  ],
  [
    20,
    "Mateusz Wysokiński",
    "POM"
  ],
  [
    21,
    "Mateusz Kupczak",
    "POM"
  ],
  [
    27,
    "Serhij Krykun",
    "POM"
  ],
  [
    28,
    "Michał Kaput",
    "POM"
  ],
  [
    33,
    "Lenard Szczygieł",
    "POM"
  ],
  [
    34,
    "Sebastian Sopel",
    "POM"
  ],
  [
    88,
    "Kacper Terlecki",
    "POM"
  ],
  [
    9,
    "Andreu Arasa",
    "NAP"
  ],
  [
    13,
    "Karol Podliński",
    "NAP"
  ],
  [
    17,
    "Kacper Prusiński",
    "NAP"
  ],
  [
    18,
    "Alan Siwek",
    "NAP"
  ],
  [
    32,
    "Fabian Olejniczak",
    "NAP"
  ],
  [
    99,
    "Fabian Piasecki",
    "NAP"
  ]
];

const squadPositions={BR:"Bramkarz",OBR:"Obrońca",POM:"Pomocnik",NAP:"Napastnik"};
const squadName=v=>normalizeSearch(v).replace(/[.]/g," ").replace(/\s+/g," ").trim();
const squadAliases=new Map();
for(const [nr,name] of squadRoster){
  const words=squadName(name).split(" ");
  for(const alias of [words.join(" "),words[0][0]+" "+words.slice(1).join(" ")]){
    if(!squadAliases.has(alias))squadAliases.set(alias,new Set());
    squadAliases.get(alias).add(nr);
  }
}
function squadMatch(name){const c=squadAliases.get(squadName(name));return c?.size===1?[...c][0]:null}
function seasonPlayerEvents(){
  const records=new Map(squadRoster.map(([nr,name,pos])=>["roster:"+nr,{nr,name,pos,g:0,a:0,y:0,r:0,seen:false}]));
  const games=completed(),observations=[];
  let covered=0,unassigned=0;
  for(const m of games){
    const events=d.details[String(m.id)]?.events;
    if(!Array.isArray(events)||!events.length)continue;
    covered++;
    for(const e of events)if(e.team?.id===d.teamId)observations.push(e);
  }
  const idCandidates=new Map();
  function observe(id,name){
    const nr=squadMatch(name);
    if(id==null||nr==null)return;
    const k=String(id);
    if(!idCandidates.has(k))idCandidates.set(k,new Set());
    idCandidates.get(k).add(nr);
  }
  for(const e of observations){
    observe(e.playerId,e.player);
    if(["Goal","Penalty"].includes(e.type))observe(e.assistingPlayerId,e.assist);
    if(e.type==="Substitution")observe(e.assistingPlayerId,e.substituted);
  }
  function lookup(id,name){
    const byName=squadMatch(name);
    if(byName!=null)return "roster:"+byName;
    if(!name&&id!=null){const ids=idCandidates.get(String(id));if(ids?.size===1)return "roster:"+[...ids][0]}
    if(!name)return null;
    return "outside:"+squadName(name);
  }
  function add(id,name,kind){
    const key=lookup(id,name);
    if(!key){if(kind)unassigned++;return null}
    if(!records.has(key))records.set(key,{nr:null,name,pos:null,g:0,a:0,y:0,r:0,seen:false});
    const p=records.get(key);p.seen=true;if(kind)p[kind]++;return key;
  }
  for(const e of observations){
    const isGoal=["Goal","Penalty"].includes(e.type);
    const kind=isGoal?"g":e.type==="Yellow Card"?"y":e.type==="Red Card"?"r":null;
    const scorer=add(e.playerId,e.player,kind);
    if(isGoal&&e.assist){
      const assist=lookup(e.assistingPlayerId,e.assist);
      if(assist!==scorer&&(e.assistingPlayerId==null||e.playerId==null||e.assistingPlayerId!==e.playerId))add(e.assistingPlayerId,e.assist,"a");
    }
    if(e.type==="Substitution")add(e.assistingPlayerId,e.substituted,null);
  }
  return {players:[...records.values()],covered,total:games.length,unassigned};
}
const playerTags=p=>[...(p.g?["goals"]:[]),...(p.a?["assists"]:[]),...(p.y?["yellow"]:[]),...(p.r?["red"]:[])];
const playerEventFilter={key:"event",label:"Zdarzenia",options:[["all","Wszyscy"],["goals","Strzelcy"],["assists","Asystujący"],["yellow","Żółte kartki"],["red","Czerwone kartki"]]};
function squad(){
  const data=seasonPlayerEvents(),listed=data.players.filter(p=>p.nr!=null),outside=data.players.filter(p=>p.nr==null);
  const items=[...listed,...outside].map(p=>({values:[p.nr,p.name,p.pos??"—",...["g","a","y","r"].map(k=>p.seen?p[k]:null)],search:p.name,tags:{position:p.pos??"outside",event:playerTags(p)}}));
  const counts=Object.keys(squadPositions).map(k=>'<span><b>'+listed.filter(p=>p.pos===k).length+'</b> '+esc(k)+'</span>').join("");
  const positionFilter={key:"position",label:"Pozycja",options:[["all","Wszyscy"],["BR","Bramkarze"],["OBR","Obrońcy"],["POM","Pomocnicy"],["NAP","Napastnicy"],...(outside.length?[["outside","Poza wykazem kadry"]]:[])]};
  const tableHtml=interactiveTable("squad",[{label:"Nr",dir:1},{label:"Zawodnik",dir:1},{label:"Poz.",dir:1},"Bramki","Asysty","ŻK","CK"],items,{search:false,filters:[positionFilter,playerEventFilter]});
  const note='<p class="muted">BR – bramkarz, OBR – obrońca, POM – pomocnik, NAP – napastnik. Numery i pozycje: <a href="https://lkslodz.pl/mecze/kadra/" target="_blank" rel="noopener noreferrer">oficjalny wykaz klubu</a> (odczyt 05.12.2026). Statystyki: wydarzenia Highlightly z '+data.covered+' / '+data.total+' zakończonych meczów ligowych. „—” oznacza brak dopasowanego wydarzenia zawodnika, a 0 – brak danego rodzaju zdarzenia w zapisanych danych. Nie jest to informacja o liczbie występów ani minutach.</p>';
  const outsideNote=outside.length?'<p class="muted">W tabeli uwzględniamy także osoby z wydarzeń sezonowych spoza aktualnego wykazu kadry: '+esc(outside.map(p=>p.name).sort(collator.compare).join(", "))+'. Ich statystyki sezonowe pozostają dostępne. Nie przypisujemy im numerów ani pozycji bez potwierdzenia.</p>':"";
  return card("Kadra ŁKS · sezon 2026/27",'<div class="squad-summary"><strong>'+listed.length+' zawodników</strong>'+counts+'</div>'+tableHtml+note+outsideNote+(data.unassigned?'<p class="notice">Zdarzenia bez dopasowania osoby: '+data.unassigned+'.</p>':""));
}
/* Season analytics: all measurements are derived from the existing snapshot. */
let analyticsMode="overview";
const analyticsModes=[["overview","Ogólne"],["attack","Atak"],["defense","Obrona"],["discipline","Dyscyplina"]];
const metric=(key,label,unit="",dir=-1)=>({key,label,unit,dir});
const analyticsMetrics={
  overview:[metric("points","Punkty"),metric("cumulative","Pkt narastająco"),metric("gf","BZ"),metric("ga","BS","",1),metric("gd","Bilans"),metric("Possession","Posiadanie","%")],
  attack:[metric("gf","Bramki"),metric("Attacks","Ataki"),metric("Shots on target","Strzały celne"),metric("Shots off target","Strzały niecelne"),metric("Blocked shots","Strzały zablokowane"),metric("Shots accuracy","Celność","%"),metric("Corners","Rożne"),metric("Offsides","Spalone")],
  defense:[metric("ga","Bramki stracone","",1),metric("clean","Czyste konto"),metric("opp:Shots on target","Celne rywala","",1),metric("opp:Shots off target","Niecelne rywala"),metric("opp:Blocked shots","Zablokowane rywala"),metric("opp:Attacks","Ataki rywala","",1),metric("opp:Possession","Posiadanie rywala","%",1),metric("opp:Corners","Rożne rywala","",1),metric("Goal Kicks","Wykopy od bramki")],
  discipline:[metric("Yellow cards","Żółte kartki","",1),metric("Red cards","Czerwone kartki","",1),metric("Offsides","Spalone","",1),metric("Free Kicks","Rzuty wolne"),metric("Throw-Ins","Auty"),metric("opp:Yellow cards","ŻK rywala"),metric("opp:Red cards","CK rywala")]
};
const analyticsComparisons={
  overview:[metric("gf","Bramki"),metric("Possession","Posiadanie","%"),metric("Shots on target","Strzały celne"),metric("Corners","Rożne")],
  attack:[metric("gf","Bramki"),...analyticsMetrics.attack.filter(m=>m.key!=="gf")],
  defense:[metric("opp:Shots on target","Strzały celne"),metric("opp:Shots off target","Strzały niecelne"),metric("opp:Attacks","Ataki"),metric("opp:Possession","Posiadanie","%"),metric("opp:Corners","Rożne"),metric("Goal Kicks","Wykopy od bramki")],
  discipline:[metric("Yellow cards","Żółte kartki"),metric("Red cards","Czerwone kartki"),metric("Offsides","Spalone"),metric("Free Kicks","Rzuty wolne"),metric("Throw-Ins","Auty")]
};
const analyticsFmt=(v,unit="",digits=0)=>v==null?"—":Number(v).toLocaleString("pl-PL",{maximumFractionDigits:digits})+unit;
function analyticsRecords(){
  let cumulative=0;
  return completed().slice().sort((a,b)=>Date.parse(a.date)-Date.parse(b.date)).map((m,i)=>{
    const home=matchVenue(m)==="home",opp=home?m.awayTeam:m.homeTeam,x=d.details[String(m.id)],r=result(m);
    let [gf,ga]=score(m).split("-").map(Number);
    if(!home)[gf,ga]=[ga,gf];
    const points=({W:3,D:1,L:0})[r];
    cumulative+=points;
    const values={gf,ga,gd:gf-ga,points,cumulative,clean:ga===0?1:0};
    for(const [prefix,s] of [["",stats(x,d.teamId)],["opp:",stats(x,opp.id)]]){
      for(const key of Object.keys(labels)){
        const v=numberOrNull(s[key]);
        values[prefix+key]=v===null?null:["Possession","Shots accuracy"].includes(key)?v*100:v;
      }
    }
    return {match:m,index:i+1,opp:opp.name,home,values,tags:{venue:home?"home":"away",result:r}};
  });
}
function analyticsMean(records,key){
  const values=records.map(r=>r.values[key]).filter(v=>v!=null&&Number.isFinite(v));
  return {value:values.length?values.reduce((a,b)=>a+b,0)/values.length:null,n:values.length};
}
const analyticsSum=(records,key)=>records.reduce((a,r)=>a+r.values[key],0);
function analyticsMeanCell(records,m){
  const a=analyticsMean(records,m.key);
  return analyticsFmt(a.value,m.unit,2)+(a.n!==records.length&&records.length?" ("+a.n+"/"+records.length+")":"");
}
function analyticsOpponentKey(key){
  if(key==="gf")return "ga";
  if(key==="ga")return "gf";
  return key.startsWith("opp:")?key.slice(4):"opp:"+key;
}
function analyticsSummary(records){
  if(!records.length)return '<p class="muted">Brak meczów spełniających filtry.</p>';
  const n=records.length,home=records.filter(r=>r.home),away=records.filter(r=>!r.home);
  const own=analyticsMetrics[analyticsMode].filter(m=>m.key!=="cumulative");
  const totals=[["Mecze",n],["Punkty",analyticsSum(records,"points")],["Pkt / mecz",analyticsFmt(analyticsSum(records,"points")/n,"",2)],["Bramki",analyticsSum(records,"gf")+":"+analyticsSum(records,"ga")],["Czyste konta",analyticsSum(records,"clean")]];
  const kpis='<div class="analytics-kpis">'+totals.map(([k,v])=>'<div class="kpi"><small>'+esc(k)+'</small><b>'+esc(v)+'</b></div>').join("")+'</div>';
  const homeAway=table(["Średnia / mecz","Wszystkie ("+n+")","Dom ("+home.length+")","Wyjazd ("+away.length+")"],own.map(m=>tr([m.key==="clean"?"Czyste konta / mecz":m.label,analyticsMeanCell(records,m),analyticsMeanCell(home,m),analyticsMeanCell(away,m)])));
  const compare=table(["Średnia / mecz","ŁKS","Rywale"],analyticsComparisons[analyticsMode].map(m=>{
    const key=m.key.startsWith("opp:")?m.key.slice(4):m.key;
    return tr([m.label,analyticsMeanCell(records,{...m,key}),analyticsMeanCell(records,{...m,key:analyticsOpponentKey(key)})]);
  }));
  return kpis+grid(card("Dom i wyjazd",homeAway),card("ŁKS a przeciwnicy",compare))+'<p class="muted analytics-note">Średnie arytmetyczne z meczów z dostępnymi danymi. Gdy nie wszystkie mecze mają daną statystykę, podajemy pokrycie (np. 13/16). Brak danych nie jest zerem. Porównanie dotyczy rozegranych spotkań ŁKS, nie całej ligi.</p>';
}
const analyticsCharts={
  overview:[{title:"Punkty narastająco w sezonie",series:[["cumulative","Punkty","#c60925"]],kind:"line"},{title:"Bramki zdobyte i stracone",series:[["gf","Zdobyte","#c60925"],["ga","Stracone","#566d8b"]]},{title:"Posiadanie piłki",unit:"%",series:[["Possession","ŁKS","#c60925"],["opp:Possession","Rywal","#566d8b"]],kind:"line"}],
  attack:[{title:"Strzały celne i niecelne",series:[["Shots on target","Celne","#c60925"],["Shots off target","Niecelne","#566d8b"]]},{title:"Celność strzałów",unit:"%",series:[["Shots accuracy","ŁKS","#c60925"],["opp:Shots accuracy","Rywal","#566d8b"]],kind:"line"},{title:"Rzuty rożne",series:[["Corners","ŁKS","#c60925"],["opp:Corners","Rywal","#566d8b"]]}],
  defense:[{title:"Strzały celne przeciwników",series:[["opp:Shots on target","Rywal","#566d8b"]]},{title:"Bramki stracone",series:[["ga","Stracone","#566d8b"]]},{title:"Posiadanie piłki przeciwników",unit:"%",series:[["opp:Possession","Rywal","#566d8b"]],kind:"line"}],
  discipline:[{title:"Żółte kartki",series:[["Yellow cards","ŁKS","#c60925"],["opp:Yellow cards","Rywal","#566d8b"]]},{title:"Czerwone kartki",series:[["Red cards","ŁKS","#c60925"],["opp:Red cards","Rywal","#566d8b"]]},{title:"Rzuty wolne",series:[["Free Kicks","ŁKS","#c60925"],["opp:Free Kicks","Rywal","#566d8b"]]}]
};
function analyticsChart(records,c){
  if(!records.length)return "";
  const available=records.flatMap(r=>c.series.map(([key])=>r.values[key])).filter(v=>v!=null&&Number.isFinite(v));
  if(!available.length)return card(c.title,'<p class="muted">Brak danych.</p>');
  const W=Math.max(360,records.length*30+52),H=190,L=38,R=10,T=12,B=32,plotW=W-L-R,plotH=H-T-B;
  const max=c.unit==="%"?100:Math.max(1,...available);
  const top=c.unit==="%"?100:Math.max(4,Math.ceil(max/4)*4);
  const y=v=>T+plotH*(1-v/top);
  const step=plotW/records.length,px=i=>L+step*(i+.5);
  let svg='<svg class="analytics-chart" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="'+esc(c.title)+'">';
  for(let i=0;i<=4;i++){const v=top*i/4,yy=y(v);svg+='<path d="M'+L+' '+yy+' H'+(W-R)+'" stroke="#e4e6eb"/><text x="'+(L-5)+'" y="'+(yy+4)+'" text-anchor="end">'+analyticsFmt(v,c.unit||"",1)+'</text>'}
  records.forEach((r,i)=>{svg+='<text x="'+px(i)+'" y="'+(H-10)+'" text-anchor="middle">'+r.index+'</text>'});
  c.series.forEach(([key,label,color],j)=>{
    let prev=null;
    records.forEach((r,i)=>{
      const v=r.values[key];if(v==null||!Number.isFinite(v)){prev=null;return}
      const x=px(i),yy=y(v),tip=esc(r.opp+" · "+label+": "+analyticsFmt(v,c.unit||"",2));
      if(c.kind==="line"){
        if(prev)svg+='<path d="M'+prev.x+' '+prev.y+' L'+x+' '+yy+'" fill="none" stroke="'+color+'" stroke-width="2"/>';
        svg+='<circle cx="'+x+'" cy="'+yy+'" r="3" fill="'+color+'"><title>'+tip+'</title></circle>';prev={x,y:yy};
      }else{
        const bw=Math.min(13,step*.76/c.series.length),bx=x+(j-c.series.length/2)*bw;
        svg+='<rect x="'+bx+'" y="'+(v===0?yy-1:yy)+'" width="'+Math.max(1,bw-1)+'" height="'+Math.max(1,y(0)-yy)+'" fill="'+color+'" rx="1"><title>'+tip+'</title></rect>';
      }
    });
  });
  svg+='</svg>';
  return card(c.title,'<div class="analytics-chart-scroll">'+svg+'</div><div class="chart-legend">'+c.series.map(([,label,color])=>'<span><i style="background:'+color+'"></i>'+esc(label)+'</span>').join("")+'</div><p class="muted">Oś X: numer rozegranego meczu w sezonie (chronologicznie). Najedź na słupek lub punkt, aby odczytać wartość.</p>');
}
function analyticsExtras(items){
  const records=items.map(x=>x.record).sort((a,b)=>a.index-b.index);
  return analyticsSummary(records)+(records.length?'<div class="analytics-charts">'+analyticsCharts[analyticsMode].map(c=>analyticsChart(records,c)).join("")+'</div>':"");
}
function analytics(){
  const columns=analyticsMetrics[analyticsMode],records=analyticsRecords();
  const items=records.map(r=>({record:r,values:[r.index,shortDate(r.match.date),matchName(r.match),score(r.match),...columns.map(m=>analyticsFmt(r.values[m.key],m.unit,m.unit==="%"?1:0))],sort:[r.index,Date.parse(r.match.date),matchName(r.match),null,...columns.map(m=>r.values[m.key])],cells:{2:'<button class="link" data-match="'+esc(r.match.id)+'">'+esc(matchName(r.match))+'</button>'},search:matchName(r.match),tags:r.tags}));
  const controls='<div class="controls analytics-tabs">'+analyticsModes.map(([k,v])=>'<button type="button" data-analytics-mode="'+k+'" class="'+(analyticsMode===k?"active":"")+'" aria-pressed="'+(analyticsMode===k)+'">'+v+'</button>').join("")+'</div>';
  const tabular=interactiveTable("analytics-"+analyticsMode,[{label:"Mecz nr",dir:1},{label:"Data",dir:1},{label:"Spotkanie",dir:1},{label:"Wynik",sortable:false},...columns.map(m=>({label:m.label,dir:m.dir}))],items,{search:false,filters:[venueFilter,resultFilter]});
  return card("Analityka sezonu",controls+tabular+'<p class="muted">BZ / BS: bramki zdobyte / stracone przez ŁKS. Punkty narastająco to stan po danym meczu całego sezonu, niezależnie od filtrów. Wynik w kolejności gospodarz – gość.</p>')+'<section id="analytics-extras">'+analyticsExtras(gridRows(activeGrid))+'</section>';
}
function render(){
  activeGrid=null;
  const crest=document.querySelector?.(".crest");if(crest){const t=rows().find(r=>r.team.id===d.teamId)?.team;if(t)crest.innerHTML=logo(t)}
  el("nav").innerHTML=tabs.map((t,i)=>'<a href="'+esc(routeHref(i))+'" data-tab="'+i+'"'+(!routeMissing&&i===tab?' aria-current="page"':'')+'>'+esc(t)+'</a>').join("");
  const match=selected==null?null:d.matches.find(m=>m.id===selected);
  document.title=(routeMissing||selected!=null&&!match?"Nie znaleziono":match?matchName(match):tabs[tab])+" · ŁKS Stats";
  el("view").innerHTML=routeMissing?unavailableRoute("Taki adres nie istnieje."):selected!=null&&!match?unavailableRoute("Tego meczu nie ma w zapisanym terminarzu ŁKS."):[dashboard,lastMatch,opponent,fixtures,standings,squad,analytics][tab]();
}
window.addEventListener("popstate",()=>{if(d){loadRoute();window.scrollTo({top:0,behavior:"auto"})}});
document.addEventListener("click",e=>{let b=e.target.closest("button, a[data-tab]");if(!b||!d)return;if(b.tagName==="A"){if(e.button!==0||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.defaultPrevented)return;e.preventDefault();}if(b.dataset.analyticsMode&&analyticsModes.some(([k])=>k===b.dataset.analyticsMode)){const before=gridState("analytics-"+analyticsMode);analyticsMode=b.dataset.analyticsMode;const after=gridState("analytics-"+analyticsMode);after.query=before.query;after.filters={...before.filters};render();return}if(activeGrid&&b.hasAttribute("data-grid-sort")){const index=Number(b.dataset.gridSort),s=gridState(activeGrid.key);s.sort={index,dir:s.sort?.index===index?-s.sort.dir:(activeGrid.columns[index].dir||-1)};redrawGrid(true,index);return}if(activeGrid&&b.hasAttribute("data-grid-reset")){gridStates.delete(activeGrid.key);const view=el("view");const search=view.querySelector("[data-grid-query]");if(search)search.value="";view.querySelectorAll("[data-grid-filter]").forEach(x=>x.value="all");redrawGrid(true);return}if(b.dataset.tab!==undefined){navigate(Number(b.dataset.tab));return}if(b.dataset.mode){mode=b.dataset.mode;render()}if(b.hasAttribute("data-back-matches")){navigate(3);el("view").scrollIntoView({block:"start"});return}if(b.dataset.match){navigate(3,Number(b.dataset.match));const target=el("match-detail");if(target){target.focus({preventScroll:true});target.scrollIntoView({block:"start"})}}});
document.addEventListener("input",e=>{if(activeGrid&&e.target.matches("[data-grid-query]")){gridState(activeGrid.key).query=e.target.value;redrawGrid()}});
document.addEventListener("change",e=>{if(activeGrid&&e.target.matches("[data-grid-filter]")){gridState(activeGrid.key).filters[e.target.dataset.gridFilter]=e.target.value;redrawGrid()}});
(async()=>{try{let r=await fetch(new URL("data/highlightly.json",document.baseURI),{cache:"no-store"});if(!r.ok)throw Error("HTTP "+r.status);d=await r.json();el("status").textContent="Dane: Highlightly · Ostatnia aktualizacja: "+date(d.updated)+(d.warnings?.length?" · "+d.warnings.join("; "):"");loadRoute()}catch(e){el("status").textContent="Brak danych Highlightly. Uruchom aktualizację po skonfigurowaniu klucza.";console.error(e)}})();
