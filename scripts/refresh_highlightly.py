"""Highlightly data collector; writes only after core validation."""
import json, os, re, sys
from pathlib import Path
from datetime import datetime, timezone, timedelta
from api_usage import record
from urllib.request import Request, urlopen
from urllib.parse import urlencode
from urllib.error import HTTPError

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/"data"/"highlightly.json"
MATCHDAY_STATE=ROOT/"data"/"matchday_state.json"
HISTORY=ROOT/"data"/"api_usage_history.json"
HOST="football-highlights-api.p.rapidapi.com"
SEASON=int(os.getenv("FOOTBALL_SEASON","2026"))
TEAM=2977582
LEAGUE=91841
calls=0
quota={}
observed_quota={}
def capture_quota(headers):
    limit=headers.get('x-ratelimit-requests-limit')
    remaining=headers.get('x-ratelimit-requests-remaining')
    quota.clear()
    if limit is not None and remaining is not None and limit.isdigit() and remaining.isdigit() and int(limit)==100 and 0<=int(remaining)<=100:
        now=datetime.now(timezone.utc)
        quota.update(limit=int(limit),remaining=int(remaining),observed_at=now.isoformat())
        reset=headers.get('x-ratelimit-requests-reset')
        if reset and reset.isdigit() and int(reset)<=172800:
            quota["reset_at"]=(now+timedelta(seconds=int(reset))).isoformat()
        observed_quota.clear()
        observed_quota.update(quota)
def get(path, **params):
    global calls
    if calls>=35: raise RuntimeError("Run request budget exceeded")
    if quota.get("remaining")==0: raise RuntimeError("RapidAPI quota exhausted")
    calls+=1
    print(f"API request {calls}: {path}",flush=True)
    req=Request("https://"+HOST+path+("?"+urlencode(params) if params else ""), headers={"x-rapidapi-key":os.environ["HIGHLIGHTLY_API_KEY"],"x-rapidapi-host":HOST})
    try:
        with urlopen(req, timeout=30) as r:
            capture_quota(r.headers)
            return json.load(r)
    except HTTPError as e:
        capture_quota(e.headers)
        raise
def matches(team):
    result={}
    for side in ("homeTeamId","awayTeamId"):
        offset=0
        while True:
            p=get("/matches",leagueId=LEAGUE,season=SEASON,limit=100,offset=offset,timezone="Etc/UTC",**{side:team})
            rows=p["data"]
            for m in rows:
                if m["league"]["id"]!=LEAGUE or m["league"]["season"]!=SEASON or team not in (m["homeTeam"]["id"],m["awayTeam"]["id"]): raise ValueError("Unexpected match")
                result[m["id"]]=m
            offset+=len(rows)
            if offset>=p["pagination"]["totalCount"]: break
            if not rows: raise ValueError("Incomplete pagination")
    return sorted(result.values(),key=lambda m:m["date"])
def finished(m): return m["state"]["description"]=="Finished"
def score(m):
    s=m["state"]["score"]["current"]
    if not isinstance(s,str) or not re.fullmatch(r"\s*\d+\s*-\s*\d+\s*",s): raise ValueError("Invalid finished score")
    return tuple(map(int,s.split("-")))
def utcnow(): return datetime.now(timezone.utc)
def parse_time(value): return datetime.fromisoformat(value.replace("Z","+00:00"))
def kickoff(m): return parse_time(m["date"])
def active(m, now=None):
    now=now or utcnow()
    state=m["state"]["description"].strip().lower()
    if state in ("finished","not started","postponed","cancelled","canceled","abandoned","suspended","awarded","walkover"):
        return False
    if not timedelta(minutes=-10)<=now-kickoff(m)<=timedelta(hours=4):
        return False
    try: score(m)
    except (ValueError,TypeError,KeyError): return False
    return True
def validate(table, games, allow_live=False, now=None):
    rows=[r for g in table["groups"] for r in g["standings"]]
    if len(rows)!=18 or len({r["team"]["id"] for r in rows})!=18: raise ValueError("Incomplete standings")
    lks=next(r for r in rows if r["team"]["id"]==TEAM)
    def totals(selected, side):
        scores=[score(m) if side=="home" else score(m)[::-1] for m in selected if m[side+"Team"]["id"]==TEAM]
        return (len(scores),sum(a>b for a,b in scores),sum(a==b for a,b in scores),sum(a<b for a,b in scores),sum(a for a,b in scores),sum(b for a,b in scores))
    keys=("games","wins","draws","loses","scoredGoals","receivedGoals")
    actual=tuple(tuple(lks[side][k] for k in keys) for side in ("home","away"))
    done=[m for m in games if finished(m)]
    candidates=[done]
    live=[m for m in games if active(m,now)] if allow_live else []
    if len(live)==1: candidates.append(done+live)
    if not any(tuple(totals(group,s) for s in ("home","away"))==actual for group in candidates):
        raise ValueError("Standings and results disagree")
    return rows
def write_snapshot(data):
    data["updated"]=utcnow().isoformat()
    data["apiUsage"]={"lastRunRequests":calls,"quota":quota.copy()}
    OUT.parent.mkdir(exist_ok=True)
    tmp=OUT.with_suffix(".tmp")
    tmp.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding="utf-8")
    tmp.replace(OUT)
def read_json(path, default):
    return json.loads(path.read_text(encoding="utf-8")) if path.exists() else default
def write_state(state):
    tmp=MATCHDAY_STATE.with_suffix(".tmp")
    tmp.write_text(json.dumps(state,ensure_ascii=False,indent=2),encoding="utf-8")
    tmp.replace(MATCHDAY_STATE)
def same_match(detail,m):
    return (detail["id"]==m["id"] and detail["homeTeam"]["id"]==m["homeTeam"]["id"]
            and detail["awayTeam"]["id"]==m["awayTeam"]["id"]
            and detail["league"]["id"]==LEAGUE and detail["league"]["season"]==SEASON)
def final_saved(old,m):
    prior=old.get("details",{}).get(str(m["id"]))
    return bool(finished(m) and prior and finished(prior) and prior.get("events") and prior.get("statistics")
                and prior["state"]["score"]["current"]==m["state"]["score"]["current"])
def matchday_due(old,state,now):
    if old.get("season")!=SEASON: return None
    for m in old.get("matches",[]):
        if m["state"]["description"].lower() in ("postponed","cancelled","canceled","abandoned","awarded","walkover"): continue
        if final_saved(old,m): continue
        age=(now-kickoff(m)).total_seconds()/60
        if 55<=age<90 and not finished(m): phase,limit="half",2
        elif 115<=age<=180: phase,limit="final",5
        else: continue
        key=str(m["id"])+"@"+m["date"]
        entry=state.get(key,{}).get(phase,{})
        if entry.get("done") or entry.get("attempts",0)>=limit: continue
        if entry.get("last") and now-parse_time(entry["last"])<timedelta(minutes=14): continue
        if phase=="half" and active(m,now) and old.get("updated") and parse_time(old["updated"])>=kickoff(m)+timedelta(minutes=55):
            continue
        return m,key,phase
    return None
def reserve_available(now):
    history=read_json(HISTORY,{"runs":[]})
    observations=[r.get("quota",{}) for r in history.get("runs",[]) if r.get("quota",{}).get("observed_at")]
    if not observations: return True
    q=max(observations,key=lambda x:x["observed_at"])
    if q.get("reset_at"): current=now<parse_time(q["reset_at"])
    else: current=now-parse_time(q["observed_at"])<timedelta(hours=24)
    return not current or q.get("remaining",100)>=10
def matchday():
    now=utcnow()
    old=read_json(OUT,{})
    state=read_json(MATCHDAY_STATE,{})
    due=matchday_due(old,state,now)
    if not due:
        print("Matchday: no update due (0 API calls)")
        return
    if not reserve_available(now):
        print("Matchday: preserving remaining daily quota (0 API calls)")
        return
    m,key,phase=due
    entry=state.setdefault(key,{}).setdefault(phase,{})
    entry["attempts"]=entry.get("attempts",0)+1
    entry["last"]=now.isoformat()
    print("Matchday:",phase,m["id"],"attempt",entry["attempts"],flush=True)
    try:
        detail=get("/matches/"+str(m["id"]))[0]
        if not same_match(detail,m): raise ValueError("Unexpected matchday detail")
        if kickoff(detail)!=kickoff(m):
            print("Kickoff changed; regular refresh will update schedule")
            entry["done"]=True
            return
        if finished(detail):
            if quota.get("remaining",100)<8: raise RuntimeError("Insufficient reserve for full refresh")
            main(prefetched=detail)
            saved=read_json(OUT,{})
            updated=next(x for x in saved["matches"] if x["id"]==m["id"])
            entry["done"]=final_saved(saved,updated)
            if entry["done"]: entry["full_saved"]=True
            return
        if phase=="final":
            print("Match not Finished; retry at next eligible check")
            return
        if not active(detail,now):
            print("Match not confirmed in progress; retaining previous snapshot")
            return
        # Merge only the current match, keeping all historical details and opponent data.
        games=[{**x,"state":detail["state"]} if x["id"]==m["id"] else x for x in old["matches"]]
        table=get("/standings",leagueId=LEAGUE,season=SEASON)
        validate(table,games,allow_live=True,now=now)
        data={**old,"standings":table,"matches":games,"details":{**old["details"],str(m["id"]):detail}}
        write_snapshot(data)
        entry["done"]=True
    finally:
        if calls: write_state(state)
def recent_matchday_full(now):
    old=read_json(OUT,{})
    if not old.get("updated"): return False
    updated=parse_time(old["updated"])
    if not timedelta(0)<=now-updated<timedelta(minutes=10): return False
    state=read_json(MATCHDAY_STATE,{})
    return any(entry.get("full_saved") and entry.get("last") and
               timedelta(0)<=updated-parse_time(entry["last"])<timedelta(minutes=10)
               for item in state.values() for entry in item.values())
def main(prefetched=None):
    old=json.loads(OUT.read_text()) if OUT.exists() else {}
    table=get("/standings",leagueId=LEAGUE,season=SEASON)
    games=matches(TEAM)
    validate(table,games,allow_live=True)
    if prefetched is not None:
        confirmed=next((m for m in games if m['id']==prefetched['id']),None)
        if not confirmed or not finished(confirmed) or confirmed['state']['score']['current']!=prefetched['state']['score']['current']:
            raise ValueError('Finished detail not yet confirmed by match list')
    done=[m for m in games if finished(m)]
    future=[m for m in games if m["state"]["description"]=="Not started" and datetime.fromisoformat(m["date"].replace("Z","+00:00"))>=utcnow()]
    cache=old.get("details",{}) if old.get("season")==SEASON else {}
    details={}
    warnings=[]
    live=[m for m in games if active(m)]
    upcoming=live[:1] or future[:1]
    targets=done+upcoming
    for m in targets:
        key=str(m["id"])
        prior=cache.get(key)
        if finished(m) and prior and finished(prior) and prior.get("events") and prior.get("statistics") and prior["state"]["score"]["current"]==m["state"]["score"]["current"]:
            details[key]=prior
            continue
        try:
            d=prefetched if prefetched is not None and prefetched["id"]==m["id"] else get("/matches/"+key)[0]
            if not same_match(d,m) or d["state"]["score"]["current"]!=m["state"]["score"]["current"] or (finished(m) and not finished(d)): raise ValueError("Detail mismatch")
            details[key]=d
        except Exception as e:
            warnings.append("Brak aktualnych szczegółów meczu "+key)
    opponent=[]
    if upcoming:
        m=upcoming[0]
        oid=m["awayTeam"]["id"] if m["homeTeam"]["id"]==TEAM else m["homeTeam"]["id"]
        try: opponent=matches(oid)
        except Exception: warnings.append("Brak aktualnej formy rywala")
    data={"provider":"Highlightly","season":SEASON,"teamId":TEAM,"leagueId":LEAGUE,"updated":datetime.now(timezone.utc).isoformat(),"standings":table,"matches":games,"details":details,"opponentMatches":opponent,"warnings":warnings}
    write_snapshot(data)
    print("Requests:",calls,"Finished:",len(done),"Details:",len(details))
if __name__=="__main__":
    started=datetime.now(timezone.utc).isoformat()
    status="failure"
    matchday_only="--matchday" in sys.argv
    skip_regular="--scheduled" in sys.argv and recent_matchday_full(utcnow())
    try:
        if skip_regular:
            print("Regular update already covered by recent full matchday refresh (0 API calls)")
        elif matchday_only: matchday()
        else: main()
        status="success"
    finally:
        print("API requests attempted:",calls,"Quota:",json.dumps(quota),flush=True)
        if calls or not (matchday_only or skip_regular):
            record(calls, observed_quota.copy(), status, started)

