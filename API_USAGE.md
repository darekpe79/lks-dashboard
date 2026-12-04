# Highlightly — zużycie API

Raport początkowy na podstawie ostatniego zapisanego snapshotu (04.12.2026, 15:33 czasu polskiego).

## Limit RapidAPI

- Plan Basic: **100 zapytań na okres dzienny**. Brak wspólnej puli miesięcznej.
- Ostatni odczyt: **56/100 pozostało**, 44 wykorzystano w okresie limitu.
- Czas odczytu: 04.12.2026, 15:33 CET. Nie jest to odczyt na żywo.
- Godzina resetu: niepotwierdzona.

## Statystyki naszego kolektora

- Ostatnia aktualizacja: **6 zapytań**.
- Grudzień 2026: **6 zarejestrowanych zapytań** (niepełna historia).
- Teoretyczna pojemność 31 pełnych okresów dziennych: **3100**.
- Po 4 grudnia pozostaje 27 dni kalendarzowych (orientacyjnie 2700 zapytań w kolejnych pełnych okresach, nie jest to saldo RapidAPI).

| Zakończenie (PL) | Zapytania | Pozostało wg API | Status |
|---|---:|---:|---|
| 04.12.2026 15:33 | 6 | 56/100 | Odtworzono ze snapshotu |

Wcześniejsze uruchomienia, testy poza kolektorem i zadania przerwane przed zapisem nie są w pełni ujęte. Kolejne zakończone aktualizacje będą automatycznie dopisywać historię i generować sumy dzienne oraz miesięczne, także przy błędzie pobierania (jeśli workflow zdoła zapisać raport). Dni grupujemy według czasu polskiego, który nie musi odpowiadać okresowi limitu RapidAPI.

Pełna historia: [data/api_usage_history.json](data/api_usage_history.json).
