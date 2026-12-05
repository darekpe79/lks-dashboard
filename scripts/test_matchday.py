"""Offline matchday tests: no network or credentials."""
import copy
import json
import tempfile
import unittest
from datetime import timedelta
from pathlib import Path
from unittest.mock import patch
import refresh_highlightly as r

class MatchdayTests(unittest.TestCase):
    def setUp(self):
        self.old=json.loads(r.OUT.read_text(encoding="utf-8"))
        self.m=next(m for m in self.old["matches"] if m["state"]["description"]=="Not started")
        self.start=r.kickoff(self.m)
        self.old["updated"]=(self.start-timedelta(hours=1)).isoformat()
        # Fixture is deterministic even if the repository is updated during a live match.
        for m in self.old["matches"]:
            if m["id"]!=self.m["id"] and not r.finished(m):
                m["state"]={"description":"Not started","clock":None,"score":{"current":None,"penalties":None}}
        row=next(x for g in self.old["standings"]["groups"] for x in g["standings"] if x["team"]["id"]==r.TEAM)
        for side in ("home","away"):
            scores=[r.score(m) if side=="home" else r.score(m)[::-1] for m in self.old["matches"] if r.finished(m) and m[side+"Team"]["id"]==r.TEAM]
            row[side].update(games=len(scores),wins=sum(a>b for a,b in scores),draws=sum(a==b for a,b in scores),loses=sum(a<b for a,b in scores),scoredGoals=sum(a for a,b in scores),receivedGoals=sum(b for a,b in scores))
        self.key=str(self.m["id"])+"@"+self.m["date"]
        self.detail=copy.deepcopy(self.m)
        self.detail["state"]={"description":"Half Time","clock":45,"score":{"current":"1 - 1","penalties":None}}
        self.detail["events"]=[]
        self.detail["statistics"]=[]
        self.tmp=tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        root=Path(self.tmp.name)
        self.out=root/"highlightly.json"
        self.state=root/"matchday_state.json"
        self.out.write_text(json.dumps(self.old),encoding="utf-8")
        for p in (patch.object(r,"OUT",self.out),patch.object(r,"MATCHDAY_STATE",self.state),patch.object(r,"HISTORY",root/"history.json"),patch.object(r,"calls",0),patch.object(r,"quota",{})):
            p.start(); self.addCleanup(p.stop)
    def at(self,mins): return self.start+timedelta(minutes=mins)
    def due(self,mins,state=None): return r.matchday_due(self.old,state or {},self.at(mins))
    def test_schedule(self):
        self.assertIsNone(self.due(54))
        self.assertEqual(self.due(55)[2],"half")
        self.assertIsNone(self.due(100))
        self.assertEqual(self.due(115)[2],"final")
        self.assertIsNone(self.due(181))
        state={self.key:{"half":{"done":True},"final":{"attempts":1,"last":self.at(115).isoformat()}}}
        self.assertIsNone(self.due(70,state))
        self.assertIsNone(self.due(125,state))
        self.assertEqual(self.due(130,state)[2],"final")
        state[self.key]["final"]["attempts"]=5
        self.assertIsNone(self.due(175,state))
    def test_validation(self):
        games=[{**x,"state":self.detail["state"]} if x["id"]==self.m["id"] else x for x in self.old["matches"]]
        r.validate(self.old["standings"],games,allow_live=True,now=self.at(55))
        table=copy.deepcopy(self.old["standings"])
        row=next(x for g in table["groups"] for x in g["standings"] if x["team"]["id"]==r.TEAM)
        side="home" if self.m["homeTeam"]["id"]==r.TEAM else "away"
        for k in ("games","draws","scoredGoals","receivedGoals"): row[side][k]+=1
        r.validate(table,games,allow_live=True,now=self.at(55))
        with self.assertRaises(ValueError): r.validate(table,games,now=self.at(55))
        row[side]["wins"]+=1
        with self.assertRaises(ValueError): r.validate(table,games,allow_live=True,now=self.at(55))
    def test_half_and_no_duplicate(self):
        def fake(path,**params):
            r.calls+=1
            return self.old["standings"] if path=="/standings" else [self.detail]
        with patch.object(r,"utcnow",return_value=self.at(55)),patch.object(r,"get",side_effect=fake):
            r.matchday()
            self.assertEqual(r.calls,2)
            saved=json.loads(self.out.read_text())
            self.assertEqual(saved["matches"][-1],self.old["matches"][-1])
            self.assertEqual(saved["details"][str(self.m["id"])]["state"]["score"]["current"],"1 - 1")
            r.matchday()
            self.assertEqual(r.calls,2)
    def test_final_retry(self):
        def fake(path,**params):
            r.calls+=1
            return [self.detail]
        with patch.object(r,"utcnow",return_value=self.at(115)),patch.object(r,"get",side_effect=fake):
            r.matchday()
            self.assertEqual(r.calls,1)
            self.assertEqual(json.loads(self.out.read_text()),self.old)
            r.matchday()
            self.assertEqual(r.calls,1)
    def test_idle(self):
        with patch.object(r,"utcnow",return_value=self.at(10)),patch.object(r,"get") as get:
            r.matchday()
            get.assert_not_called()
            self.assertFalse(self.state.exists())
    def test_final_prefetch(self):
        final=copy.deepcopy(self.detail)
        final["state"]["description"]="Finished"
        with patch.object(r,"utcnow",return_value=self.at(115)),patch.object(r,"get",return_value=[final]),patch.object(r,"main") as main:
            r.matchday()
            main.assert_called_once_with(prefetched=final)

    def test_quota_guard(self):
        r.HISTORY.write_text(json.dumps({"runs":[{"quota":{"observed_at":self.at(40).isoformat(),"reset_at":self.at(200).isoformat(),"remaining":9}}]}))
        with patch.object(r,"utcnow",return_value=self.at(55)),patch.object(r,"get") as get:
            r.matchday()
            get.assert_not_called()
            self.assertFalse(self.state.exists())
    def test_full_refresh_and_dedup(self):
        final=copy.deepcopy(self.detail)
        final["state"]["description"]="Finished"
        final["events"]=[{"type":"Goal"}]
        final["statistics"]=[{"team":{"id":r.TEAM},"statistics":[]}]
        games=[{**m,"state":final["state"]} if m["id"]==self.m["id"] else m for m in self.old["matches"]]
        table=copy.deepcopy(self.old["standings"])
        row=next(x for g in table["groups"] for x in g["standings"] if x["team"]["id"]==r.TEAM)
        side="home" if self.m["homeTeam"]["id"]==r.TEAM else "away"
        for k in ("games","draws","scoredGoals","receivedGoals"): row[side][k]+=1
        def fake(path,**params):
            r.calls+=1
            if path=="/standings": return table
            if path=="/matches/"+str(self.m["id"]): return [final]
            m=next(x for x in games if str(x["id"])==path.rsplit("/",1)[1])
            return [self.old["details"].get(str(m["id"]),m)]
        def match_list(team): return games if team==r.TEAM else []
        with patch.object(r,"utcnow",return_value=self.at(115)),patch.object(r,"get",side_effect=fake),patch.object(r,"matches",side_effect=match_list):
            r.matchday()
            saved=json.loads(self.out.read_text())
            self.assertEqual(saved["details"][str(self.m["id"])]["state"]["description"],"Finished")
            self.assertEqual(saved["standings"],table)
            self.assertTrue(r.recent_matchday_full(self.at(120)))
            self.assertFalse(r.recent_matchday_full(self.at(126)))
            self.assertIsNone(r.matchday_due(saved,{},self.at(130)))
            self.assertEqual(sum(call.args[0]=="/matches/"+str(self.m["id"]) for call in r.get.call_args_list),1)

if __name__=="__main__": unittest.main()
