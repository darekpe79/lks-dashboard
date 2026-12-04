# ŁKS Dashboard 2.0

Statyczna aplikacja GitHub Pages z danymi Highlightly (RapidAPI). Sezon 2026/27.

## Aktualizacja
Sekret repozytorium: HIGHLIGHTLY_API_KEY. Nie umieszczaj klucza w JavaScript ani JSON.
Workflow **Refresh ŁKS dashboard data** pobiera tabelę, mecze, szczegóły i formę rywala. Harmonogram: 07:17 i 13:13 codziennie, 22:30 w piątki, soboty i niedziele (Europe/Warsaw). Dane zakończonych meczów są buforowane. Limit lokalny: 35 zapytań na uruchomienie, nie jest to gwarancja dziennego limitu konta (100).
Workflow **Deploy dashboard to GitHub Pages** publikuje statyczny interfejs i ostatni zapisany snapshot.
Błąd walidacji tabeli lub wyników zatrzymuje zapis. Braki szczegółów są sygnalizowane w danych.

## Zakładki
Pulpit, Najbliższy mecz, Mecze, Tabela, Zawodnicy, Analityka.
Rankingi zawodników są wyliczane z wydarzeń, nie zastępują oficjalnych statystyk. Dane domowe i wyjazdowe są sortowane według punktów, bilansu i bramek. H2H oraz dalsze wykresy pozostają do rozbudowy.

## Archiwum
Gałąź archive-v1-creativesdev zawiera kompletną poprzednią wersję. Stare skrypty i dane w main nie są używane przez aktualne workflows. Nie uruchamiaj starych workflow z gałęzi archiwalnej.

## Zużycie API
[API_USAGE.md](API_USAGE.md) — aktualizowany automatycznie raport dzienny, miesięczny i historia uruchomień. Liczy próby zapytań kolektora; saldo RapidAPI pochodzi z ostatniego odczytu nagłówków. Raport nie jest publikowany w statycznej aplikacji. Repozytorium pozostaje publiczne.
