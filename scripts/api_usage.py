"""Local API usage ledger and Markdown report; no network requests."""
import calendar
import json
import os
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from zoneinfo import ZoneInfo

ROOT = Path(__file__).resolve().parents[1]
HISTORY = ROOT / "data" / "api_usage_history.json"
REPORT = ROOT / "API_USAGE.md"
WARSAW = ZoneInfo("Europe/Warsaw")

def local(value):
    return datetime.fromisoformat(value.replace("Z", "+00:00")).astimezone(WARSAW)

def atomic_write(path, content):
    tmp = path.with_suffix(path.suffix + ".tmp")
    tmp.write_text(content, encoding="utf-8")
    tmp.replace(path)

def record(requests, quota, status, started):
    history = json.loads(HISTORY.read_text(encoding="utf-8"))
    ended = datetime.now(timezone.utc).isoformat()
    run_id = os.getenv("GITHUB_RUN_ID")
    attempt = os.getenv("GITHUB_RUN_ATTEMPT", "1")
    key = f"{run_id}:{attempt}" if run_id else ended
    entry = {
        "id": key, "started": started, "ended": ended,
        "requests": requests, "quota": quota, "status": status,
        "trigger": os.getenv("GITHUB_EVENT_NAME", "local"),
        "run_id": run_id,
    }
    # Rewriting the same job attempt must not double count it.
    history["runs"] = [r for r in history["runs"] if r["id"] != key] + [entry]
    history["runs"].sort(key=lambda r: r["ended"])
    atomic_write(HISTORY, json.dumps(history, ensure_ascii=False, indent=2) + "\n")
    atomic_write(REPORT, render(history, ended))

def render(history, now):
    runs = history["runs"]
    today = local(now).date()
    month = today.strftime("%Y-%m")
    daily = Counter()
    monthly = Counter()
    for r in runs:
        day = local(r["ended"]).date().isoformat()
        daily[day] += r["requests"]
        monthly[day[:7]] += r["requests"]
    observations = [r["quota"] for r in runs if r.get("quota", {}).get("observed_at")]
    q = max(observations, key=lambda x: x["observed_at"]) if observations else {}
    fmt = lambda x: local(x).strftime("%d.%m.%Y %H:%M:%S %Z")
    days = calendar.monthrange(today.year, today.month)[1]
    future_days = days - today.day
    future_capacity = future_days * 100
    lines = [
        "# Highlightly — zużycie API",
        "",
        f"Raport wygenerowany: **{fmt(now)}**.",
        "",
        "## Limit RapidAPI",
        "",
        "- Plan Basic: **100 zapytań na okres dzienny**. Nie ma wspólnej puli miesięcznej.",
    ]
    if q:
        lines += [
            f"- Ostatni odczyt: **{q['remaining']}/{q['limit']} pozostało**, "
            f"{q['limit'] - q['remaining']} wykorzystano w okresie limitu.",
            f"- Czas odczytu: {fmt(q['observed_at'])}. To nie jest odczyt na żywo między aktualizacjami.",
        ]
        if q.get("reset_at"):
            lines.append(f"- Przewidywane odnowienie limitu wg nagłówka: {fmt(q['reset_at'])}.")
        else:
            lines.append("- Godzina odnowienia: brak potwierdzonego odczytu nagłówka resetu.")
    else:
        lines.append("- Brak potwierdzonego odczytu limitu.")
    lines += [
        "",
        "## Statystyki naszego kolektora",
        "",
        f"- Dzisiaj ({today.isoformat()}, czas polski): **{daily[today.isoformat()]}** zarejestrowanych prób zapytań.",
        f"- Miesiąc {month}: **{monthly[month]}** zarejestrowanych prób zapytań.",
        f"- Teoretyczna pojemność {days} pełnych okresów dziennych: **{days * 100}**.",
        f"- Po dzisiejszym dniu pozostaje {future_days} dni kalendarzowych (orientacyjnie {future_capacity} zapytań w kolejnych pełnych okresach; nie jest to saldo RapidAPI).",
        "",
        f"Historia obejmuje zapisany snapshot z {fmt(history['coverage_start'])} i kolejne zarejestrowane uruchomienia. "
        "Wcześniejsze zapytania, testy poza kolektorem i przerwane przed zapisem zadania nie są w pełni ujęte. "
        "Sumy liczą próby wysłania zapytania, nie gwarantują liczby rozliczonej przez dostawcę. "
        "Dni i miesiące grupujemy wg zakończenia uruchomienia w strefie Europe/Warsaw; okres dzienny RapidAPI może mieć inną godzinę resetu. Niewykorzystany limit nie przechodzi na kolejny okres.",
        "",
        "## Podsumowanie miesięcy",
        "",
        "| Miesiąc | Zarejestrowane zapytania |",
        "|---|---:|",
    ]
    lines.extend(f"| {m} | {monthly[m]} |" for m in sorted(monthly, reverse=True))
    lines += ["", "## Dni bieżącego miesiąca", "", "| Data | Zarejestrowane zapytania |", "|---|---:|"]
    lines.extend(f"| {day} | {daily[day]} |" for day in sorted(daily, reverse=True) if day.startswith(month))
    lines += ["", "## Ostatnie 30 uruchomień", "", "| Zakończenie (PL) | Zapytania | Pozostało wg API w tym uruchomieniu | Status | Tryb |", "|---|---:|---:|---|---|"]
    labels = {"success": "OK", "failure": "Błąd", "snapshot": "Odtworzono ze snapshotu"}
    for r in reversed(runs[-30:]):
        rq = r.get("quota", {})
        rem = f"{rq['remaining']}/{rq['limit']}" if "remaining" in rq else "—"
        trigger = r.get("trigger", "—")
        if r.get("run_id"):
            trigger = f"[{trigger}](https://github.com/darekpe79/lks-dashboard/actions/runs/{r['run_id']})"
        lines.append(f"| {fmt(r['ended'])} | {r['requests']} | {rem} | {labels.get(r['status'], r['status'])} | {trigger} |")
    lines += ["", "Pełna historia: [data/api_usage_history.json](data/api_usage_history.json). Raport aktualizuje się po każdej zakończonej aktualizacji, również nieudanej, jeśli workflow zdoła zapisać zmiany.", ""]
    return "\n".join(lines)
