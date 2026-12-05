# ŁKS Dashboard

Niezależny, nieoficjalny dashboard poświęcony ŁKS Łódź. Wyniki, terminarz, tabela ligowa i statystyki drużyny w jednym miejscu.

**Sezon 2026/2027**

[**Otwórz dashboard**](https://darekpe79.github.io/lks-dashboard/)

## Funkcje

- **Pulpit** – najważniejsze informacje o drużynie i jej sytuacji w rozgrywkach.
- **Najbliższy mecz** – informacje o nadchodzącym spotkaniu i formie przeciwnika.
- **Mecze** – terminarz, wyniki i dostępne szczegóły spotkań.
- **Tabela** – klasyfikacja ligowa.
- **Zawodnicy** – statystyki i rankingi na podstawie dostępnych wydarzeń meczowych.
- **Analityka** – forma drużyny oraz zestawienia wyników u siebie i na wyjeździe.

## Dane i aktualizacje

Dane pochodzą z Highlightly (RapidAPI) i są automatycznie aktualizowane kilka razy dziennie, częściej w okresie od piątku do poniedziałku. Zakres statystyk zależy od dostępności danych źródłowych. Rankingi zawodników nie są oficjalnymi statystykami rozgrywek.

## Technologia

Statyczna aplikacja publikowana w GitHub Pages. Pobieranie i walidacja danych odbywają się za pomocą GitHub Actions, niezależnie od interfejsu użytkownika. Klucz API pozostaje po stronie procesu aktualizacji i nie jest udostępniany przeglądarce.

Raport techniczny: [zużycie API](API_USAGE.md).

Projekt kibicowski, niezwiązany oficjalnie z klubem ŁKS Łódź.
