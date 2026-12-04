# Highlightly — zużycie API

Raport wygenerowany: **04.12.2026 22:09:00 CET**. Uzupełniono ręcznie na podstawie logów nieudanego Re-run o 22:08.

## Limit RapidAPI

- Plan Basic: **100 zapytań na okres dzienny**. Nie ma wspólnej puli miesięcznej.
- Ostatni odczyt: **44/100 pozostało**, 56 wykorzystano w okresie limitu.
- Czas odczytu: 04.12.2026 22:09:00 CET. To nie jest odczyt na żywo między aktualizacjami.
- Przewidywane odnowienie limitu wg nagłówka: 05.12.2026 12:52:00 CET.

## Statystyki naszego kolektora

- Dzisiaj (2026-12-04, czas polski): **18** zarejestrowanych prób zapytań.
- Miesiąc 2026-12: **18** zarejestrowanych prób zapytań.
- Teoretyczna pojemność 31 pełnych okresów dziennych: **3100**.
- Po dzisiejszym dniu pozostaje 27 dni kalendarzowych (orientacyjnie 2700 zapytań w kolejnych pełnych okresach; nie jest to saldo RapidAPI).

Historia obejmuje zapisany snapshot z 04.12.2026 15:33:41 CET i kolejne zarejestrowane uruchomienia. Wcześniejsze zapytania, testy poza kolektorem i przerwane przed zapisem zadania nie są w pełni ujęte. Sumy liczą próby wysłania zapytania, nie gwarantują liczby rozliczonej przez dostawcę. Dni i miesiące grupujemy wg zakończenia uruchomienia w strefie Europe/Warsaw; okres dzienny RapidAPI może mieć inną godzinę resetu. Niewykorzystany limit nie przechodzi na kolejny okres.

## Podsumowanie miesięcy

| Miesiąc | Zarejestrowane zapytania |
|---|---:|
| 2026-12 | 18 |

## Dni bieżącego miesiąca

| Data | Zarejestrowane zapytania |
|---|---:|
| 2026-12-04 | 18 |

## Ostatnie 30 uruchomień

| Zakończenie (PL) | Zapytania | Pozostało wg API w tym uruchomieniu | Status | Tryb |
|---|---:|---:|---|---|
| 04.12.2026 22:09:00 CET | 6 | 44/100 | OK | [workflow_dispatch](https://github.com/darekpe79/lks-dashboard/actions/runs/47425693965) |
| 04.12.2026 22:08:22 CET | 6 | 50/100 | Błąd zapisu (odtworzono z logów) | [workflow_dispatch](https://github.com/darekpe79/lks-dashboard/actions/runs/47355196839) |
| 04.12.2026 15:33:41 CET | 6 | 56/100 | Odtworzono ze snapshotu | snapshot |

Pełna historia: [data/api_usage_history.json](data/api_usage_history.json). Raport aktualizuje się po każdej zakończonej aktualizacji, również nieudanej, jeśli workflow zdoła zapisać zmiany.
