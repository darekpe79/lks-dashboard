"""Download club crests on demand, retaining valid cached files.
PNG data URIs in v2.js work with the existing Cloudflare build.
No API key or RapidAPI requests are used by this script.
"""
import argparse
import base64
import hashlib
import json
import re
import struct
import zlib
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / "assets" / "logos"
SNAPSHOT = ROOT / "data" / "highlightly.json"
JS = ROOT / "v2.js"
HTML = ROOT / "index.html"
MAX_BYTES = 512 * 1024
PREFIX = "https://highlightly.net/soccer/images/teams/"

def valid_png(data):
    if not (data.startswith(b"\x89PNG\r\n\x1a\n") and len(data) <= MAX_BYTES):
        return False
    pos = 8
    has_header = has_data = False
    while pos + 12 <= len(data):
        size, tag = struct.unpack_from(">I4s", data, pos)
        end = pos + 12 + size
        if end > len(data):
            return False
        payload = data[pos+8:end-4]
        if zlib.crc32(tag+payload) & 0xffffffff != struct.unpack_from(">I", data, end-4)[0]:
            return False
        if tag == b"IHDR":
            if pos != 8 or size != 13:
                return False
            w,h = struct.unpack_from(">II", payload)
            if not (0 < w <= 2048 and 0 < h <= 2048):
                return False
            has_header = True
        if tag == b"IDAT" and size:
            has_data = True
        if tag == b"IEND":
            return has_header and has_data and size == 0 and end == len(data)
        pos = end
    return False

def teams_from(snapshot):
    teams = {}
    def add(team):
        if not isinstance(team, dict) or type(team.get("id")) is not int or team["id"] <= 0:
            return
        tid = str(team["id"])
        previous = teams.get(tid, {})
        teams[tid] = {"name":team.get("name") or previous.get("name") or tid,
                      "logo":team.get("logo") or previous.get("logo")}
    for group in snapshot["standings"]["groups"]:
        for row in group["standings"]:
            add(row["team"])
    for m in snapshot.get("matches", []) + snapshot.get("opponentMatches", []):
        add(m.get("homeTeam"))
        add(m.get("awayTeam"))
    return teams

def fetch_one(item, replace=False):
    tid, team = item
    path = CACHE / (tid+".png")
    old = path.read_bytes() if path.exists() else b""
    if valid_png(old) and not replace:
        return tid, "cached", None
    # Use the provider's canonical URL; Stal's official website supplies
    # its current crest when the provider has no image.
    canonical = PREFIX+tid+".png"
    url = team["logo"] or canonical
    official = {"5921191":"https://stalrzeszow.pl/wp-content/uploads/2019/07/STAL-RZESZOW.png"}
    candidates = [url] if url == canonical else []
    if tid in official:
        candidates.append(official[tid])
    errors = []
    for url in candidates:
        try:
            req = Request(url, headers={"User-Agent":"LKS-Stats/1.0 (club crest cache)","Accept":"image/png"})
            with urlopen(req, timeout=15) as response:
                if response.geturl() != url:
                    raise ValueError("Unexpected redirect")
                if response.headers.get_content_type() not in ("image/png","application/octet-stream"):
                    raise ValueError("Not a PNG response")
                data = response.read(MAX_BYTES+1)
            if not valid_png(data):
                raise ValueError("Invalid PNG")
            tmp = path.with_suffix(".tmp")
            tmp.write_bytes(data)
            tmp.replace(path)
            return tid, "downloaded", url
        except Exception as exc:
            errors.append(str(exc))
    return tid, "retained" if valid_png(old) else "missing", "; ".join(errors) or "Unexpected logo URL"

def bundle():
    encoded = {}
    for path in sorted(CACHE.glob("*.png")):
        if not path.stem.isdigit():
            continue
        data = path.read_bytes()
        if valid_png(data):
            encoded[path.stem] = "data:image/png;base64,"+base64.b64encode(data).decode("ascii")
    payload = json.dumps(encoded, separators=(",",":"), sort_keys=True)
    js = JS.read_text(encoding="utf-8")
    new, n = re.subn(r"(?s)// BEGIN GENERATED TEAM LOGOS\n.*?\n// END GENERATED TEAM LOGOS",
        lambda _: "// BEGIN GENERATED TEAM LOGOS\nconst TEAM_LOGOS="+payload+";\n// END GENERATED TEAM LOGOS", js)
    if n != 1:
        raise RuntimeError("Missing or duplicate bundle marker")
    if js != new:
        JS.write_text(new,encoding="utf-8")
        html = HTML.read_text(encoding="utf-8")
        version = hashlib.sha256(new.encode("utf-8")).hexdigest()[:12]
        html,n = re.subn(r"v2\.js\?v=[^\"']+", "v2.js?v=logos-"+version, html)
        if n != 1:
            raise RuntimeError("Unexpected JS reference")
        HTML.write_text(html,encoding="utf-8")
    return encoded

def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--replace",action="store_true",help="Re-download valid existing images; keep old on error")
    args = parser.parse_args()
    snapshot = json.loads(SNAPSHOT.read_text(encoding="utf-8"))
    teams = teams_from(snapshot)
    CACHE.mkdir(parents=True,exist_ok=True)
    manifest_path = CACHE/"manifest.json"
    manifest = json.loads(manifest_path.read_text(encoding="utf-8")) if manifest_path.exists() else {}
    with ThreadPoolExecutor(max_workers=4) as executor:
        results = list(executor.map(lambda item: fetch_one(item,args.replace),sorted(teams.items())))
    for tid,status,info in results:
        print(f"LOGO {tid} {teams[tid]['name']}: {status} {info or ''}",flush=True)
        if status=="downloaded":
            manifest[tid]={"name":teams[tid]["name"],"source":info,"sha256":hashlib.sha256((CACHE/(tid+".png")).read_bytes()).hexdigest()}
    encoded=bundle()
    manifest = {tid:row for tid,row in manifest.items() if tid in encoded}
    manifest_path.write_text(json.dumps(manifest,ensure_ascii=False,indent=2,sort_keys=True)+"\n",encoding="utf-8")
    print(f"LOGO COVERAGE {sum(tid in encoded for tid in teams)}/{len(teams)}; total stored {len(encoded)}",flush=True)

if __name__=="__main__":
    main()
