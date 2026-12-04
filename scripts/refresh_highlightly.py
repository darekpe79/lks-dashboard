"""Highlightly data collector; writes only after core validation."""
import json, os, re
from pathlib import Path
from datetime import datetime, timezone
from urllib.request import Request, urlopen
from urllib.parse import urlencode

ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/"data"/"highlightly.json"
HOST="football-highlights-api.p.rapidapi.com"
SEASON=int(os.getenv("FOOTBALL_SEASON","2026"))
TEAM=2977582
LEAGUE=91841
calls=0
def get(path, **params):
    global calls
    if calls>=35: raise RuntimeError("Run request budget exceeded")
    calls+=1
    req=Request("https://"+HOST+path+("?"+urlencode(params) if params else ""), headers={"x-rapidapi-key":os.environ["HIGHLIGHTLY_API_KEY"],"x-rapidapi-host":HOST})
    with urlopen(req, timeout=30) as r: return json.load(r)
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
def validate(table, games):
    rows=[r for g in table["groups"] for r in g["standings"]]
    if len(rows)!=18 or len({r["team"]["id"] for r in rows})!=18: raise ValueError("Incomplete standings")
    lks=next(r for r in rows if r["team"]["id"]==TEAM)
    for side in ("home","away"):
        scores=[score(m) if side=="home" else score(m)[::-1] for m in games if finished(m) and m[side+"Team"]["id"]==TEAM]
        vals=(len(scores),sum(a>b for a,b in scores),sum(a==b for a,b in scores),sum(a<b for a,b in scores),sum(a for a,b in scores),sum(b for a,b in scores))
        r=lks[side]
        if vals!=tuple(r[k] for k in ("games","wins","draws","loses","scoredGoals","receivedGoals")): raise ValueError("Standings and results disagree: "+side)
    return rows
def main():
    old=json.loads(OUT.read_text()) if OUT.exists() else {}
    table=get("/standings",leagueId=LEAGUE,season=SEASON)
    games=matches(TEAM)
    validate(table,games)
    done=[m for m in games if finished(m)]
    future=[m for m in games if m["state"]["description"]=="Not started" and datetime.fromisoformat(m["date"].replace("Z","+00:00"))>=datetime.now(timezone.utc)]
    cache=old.get("details",{}) if old.get("season")==SEASON else {}
    details={}
    warnings=[]
    targets=done+future[:1]
    for m in targets:
        key=str(m["id"])
        prior=cache.get(key)
        if finished(m) and prior and finished(prior) and prior.get("events") and prior.get("statistics") and prior["state"]["score"]["current"]==m["state"]["score"]["current"]:
            details[key]=prior
            continue
        try:
            rows=get("/matches/"+key)
            d=rows[0]
            if d["id"]!=m["id"] or d["state"]["score"]["current"]!=m["state"]["score"]["current"]: raise ValueError("Detail mismatch")
            details[key]=d
        except Exception as e:
            warnings.append("Brak aktualnych szczegółów meczu "+key)
    opponent=[]
    if future:
        m=future[0]
        oid=m["awayTeam"]["id"] if m["homeTeam"]["id"]==TEAM else m["homeTeam"]["id"]
        try: opponent=matches(oid)
        except Exception: warnings.append("Brak aktualnej formy rywala")
    data={"provider":"Highlightly","season":SEASON,"teamId":TEAM,"leagueId":LEAGUE,"updated":datetime.now(timezone.utc).isoformat(),"standings":table,"matches":games,"details":details,"opponentMatches":opponent,"warnings":warnings}
    OUT.parent.mkdir(exist_ok=True)
    tmp=OUT.with_suffix(".tmp")
    tmp.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding="utf-8")
    tmp.replace(OUT)
    print("Requests:",calls,"Finished:",len(done),"Details:",len(details))
if __name__=="__main__": main()
