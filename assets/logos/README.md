# Herby klubów

Pliki PNG są zapisywane według identyfikatora Highlightly. Manifest zawiera źródło i SHA-256 pobranych obrazków. Znaki klubowe należą do ich właścicieli i są wykorzystywane wyłącznie do identyfikacji drużyn w niekomercyjnym projekcie.

Workflow **Cache club logos** pobiera brakujące pliki na żądanie. Opcja replace_existing odświeża również zapisane herby, zachowując poprawną kopię w razie błędu. Przy zmianie sezonu najpierw odśwież dane, potem uruchom workflow. Rutynowe aktualizacje wyników nie pobierają obrazków. Skrypt tworzy osadzoną kopię w v2.js, dzięki czemu istniejąca konfiguracja Cloudflare nie wymaga zmian. Brak pliku oznacza neutralny skrót drużyny, nie zewnętrzne żądanie obrazka.
