# YuE2 Studio

Trzy polskie węzły ComfyUI do komponowania i montażu muzyki. **YuE2 Studio** zawiera cały edytor w grafie, **Kompozytor** udostępnia parametry jako osobne wyjścia, a **Mikser** obrabia sygnał audio. Partytura ABC powstaje w tle.

## Instalacja

1. Użyj ComfyUI z węzłami YuE2GenerateABC, YuE2GenerateMusic i EmptyYuE2LatentAudio. W katalogu models/checkpoints umieść model `yue2_3b_int8_convrot.safetensors`. Repozytorium nie zawiera wag.
2. Sklonuj repozytorium do `custom_nodes/ComfyUI-YuE2-Studio`. W środowisku Python ComfyUI uruchom `python -m pip install -r requirements.txt`. Wymagany jest też PyTorch z ComfyUI.
3. Uruchom ponownie ComfyUI, odśwież przeglądarkę i otwórz [workflow](workflows/YuE2-Studio.json). Węzły znajdziesz w kategorii Muzyka / YuE2.

## Studio w grafie

Otwórz [YuE2-Studio.json](workflows/YuE2-Studio.json). W grafie zobaczysz **YuE2 Studio → Mikser → Odsłuch • FLAC**. Jeśli masz otwartą starszą wersję, zapisz swoją pracę i wczytaj plik ponownie. Aby dodać samo studio, kliknij dwukrotnie puste miejsce w grafie, wpisz **YuE2 Studio** i naciśnij Enter. Połącz wyjście **AUDIO** z mikserem lub węzłem zapisu.

- **Run** uruchamia graf z bieżącymi ustawieniami kompozytora i wybranym trybem melodii. Zmień numer melodii lub wykonania, jeśli chcesz inny rezultat.
- **Generuj na ścieżkę** wysyła osobne zadanie YuE2 i dodaje nagranie do edytora. Możesz dołożyć własne pliki i zmiksować je na osi czasu.
- **Wyślij miks do grafu** po potwierdzeniu zapisuje bieżący miks jako WAV w katalogu `input` serwera. Od tej chwili **Run** podaje tę kopię na wyjście AUDIO. Po zmianach wyślij miks ponownie lub kliknij **Wróć do YuE2**, aby generować z modelu. Wczytanie projektu .yue2 również przywraca tryb generowania.

**Przed przełączaniem workflow, cofaniem zmian w grafie lub odświeżeniem strony kliknij Zapisz projekt**. Przy szybkim odtworzeniu węzła po cofnięciu studio próbuje zachować bieżącą oś czasu w pamięci. Historia grafu nie przywraca wcześniejszych wersji nagrań. Plik `.yue2` przechowuje ścieżki i nagrania. Workflow zapisuje tytuł, ustawienia, motyw i ewentualnie nazwę wysłanego miksu. Przy przenoszeniu grafu z miksem na inny serwer skopiuj też plik `YuE2-mix-….wav` do jego katalogu `input`.

Przy domyślnym limicie wysyłania 100 MiB na serwer zmieści się niecałe 10 minut miksu WAV. Studio sprawdza limit zgłaszany przez ComfyUI. Dłuższy miks możesz zapisać lokalnie przez **Eksport WAV**. Administrator może zwiększyć limit serwera, np. uruchamiając ComfyUI z opcją `--max-upload-size 200` dla miksów do 15 minut.

Poprzedni graf z osobnymi węzłami generowania jest dostępny jako [YuE2-Kompozytor.json](workflows/YuE2-Kompozytor.json).

## Pierwszy utwór

- Ustaw styl, instrumenty, głos i tempo w **Kompozytorze**. Przy śpiewie wpisz słowa. Oddziel zwrotkę od refrenu pustą linią. Własne znaczniki sekcji, np. `[verse]`, przejmują kontrolę nad całą formą. Bez nich kompozytor dopisuje wstęp i zakończenie.
- **Limit sekund** to górna granica od 20 do 900. Workflow zaczyna od 300 sekund. Samodzielne studio zaczyna od 180. Na próbę wybierz 30. Model może zakończyć wcześniej, szczególnie przy długiej partyturze. Tempo, forma, głos i nuty są sugestiami.
- **Nowa melodia** zmienia numer kompozycji w trybie automatycznym. Zmień tylko **wykonanie**, by zachować tę samą partyturę przy niezmienionych pozostałych ustawieniach.
- Uruchom workflow, aby przepuścić wynik przez **Mikser** z korekcją, pogłosem, szerokością stereo i zakończeniem. Opcja **Pętla** nakłada początek na koniec i skraca nagranie o czas przejścia, maksymalnie o połowę. Sprawdź rytm łączenia na słuch.

## Brzmienie z kafelków

W węźle **Kompozytor • YuE2** kliknij **Wybierz brzmienie**. W studiu przy polu **Opis brzmienia** znajdziesz cztery gotowe sceny oraz przyciski **Kafelki** i **Słowa kluczowe**.

1. Wypróbuj **Walkę z bossem**. Kafelki podświetlą wybraną barwę, przestrzeń, ruch, warstwy i akcenty. Scena zmienia tylko opis brzmienia. Styl, głos, tempo i pozostałe pola ustawiasz osobno.
2. Dołóż **Mroczny korytarz**. Obie sceny połączą się w jeden opis. Możesz wybierać kilka kafelków z każdej grupy. Powtórzone składniki trafią do opisu tylko raz. W sekcji **Moja kompozycja** kliknij składnik, żeby go usunąć. Ponowne kliknięcie całej zaznaczonej sceny usuwa wszystkie jej składniki, także wspólne z innymi zestawami.
3. Opcjonalnie kliknij **Zapisz zestaw** i nadaj mu nazwę. **Moje zestawy** przechowują same kafelki w tej przeglądarce pod bieżącym adresem serwera. Można je łączyć tak jak sceny. Zapisany zestaw zostaje także po anulowaniu zmian opisu.
4. Sprawdź angielski podgląd i kliknij **Zastosuj**. Skróty scen na pasku bocznym działają od razu. Projekt i workflow przechowują pełny opis. YuE2 interpretuje go jako wskazówki do jednego wykonania. Aby niezależnie regulować głośność różnych brzmień, wygeneruj je na osobnych ścieżkach.

Opis można edytować ręcznie. Oddzielaj frazy przecinkami. Po ponownym otwarciu projektu lub workflow studio rozpoznaje jako kafelki frazy dokładnie odpowiadające podpowiedziom po angielsku. **Wyczyść cały wybór** usuwa te frazy i zostawia pozostały tekst.

## Dwa sposoby komponowania

W oknie **Wybierz brzmienie** przełączaj się między trybami **Szybki** i **Słowa kluczowe**. Używają jednej kompozycji. W trybie szybkim dodajesz sceny i kafelki do całego utworu. W drugim masz 92 hasła z polskimi podpowiedziami i angielskimi odpowiednikami. Zapisane zestawy znajdziesz w trybie szybkim.

1. Wybierz **Cały utwór**, **Wstęp**, **Rozwinięcie** lub **Finał**. Każdy wybór dotyczy wskazanej części. Możesz użyć tej samej frazy w różnych częściach.
2. Przejrzyj kategorie lub wyszukaj hasło po polsku albo po angielsku. Możesz też wpisać listę, np. `harfa, tremolo, synkopy`. Gdy każde hasło pasuje do jednej pozycji, kliknij **Dodaj** albo naciśnij Enter. Pozostałe wskazówki wpisz bezpośrednio w polu opisu.
3. Wypróbuj **Przykład · Mroczna wyprawa**. We wstępie gra wiolonczela, w rozwinięciu dochodzą drżące smyczki i bębny taiko, a w finale wraca początkowy temat i wybrzmiewa ostatnia nuta.
4. Odłącz pojedyncze składniki w **Mojej kompozycji**. Przycisk obok wyszukiwarki czyści tylko wybraną część. **Usuń ogólne** zachowuje hasła wstępu, rozwinięcia i finału. **Wyczyść cały wybór** obejmuje wszystkie części. **Zapisz zestaw** zapamięta również podział na części. Kliknij **Zastosuj**, aby zatwierdzić opis.

YuE2 dostaje sugestie w jednym opisie stylu. Model sam decyduje o czasie i wykonaniu zmian. Wybór słów nie edytuje partytury ABC, słów piosenki, tempa ani pól instrumentów i głosu. Przy wyborze haseł wokalnych dopasuj pole **Głos** osobno.

## Edycja nagrań

W starszym grafie przycisk **Otwórz studio** przenosi ustawienia Kompozytora do osobnej karty. Możesz też otworzyć ścieżkę `/extensions/ComfyUI-YuE2-Studio/studio.html` na tym samym serwerze. Osobna karta wysyła własny graf do kolejki ComfyUI. Zmiany w tej karcie nie aktualizują otwartego workflow i nie używają jego Miksera.

1. Kliknij siatkę, aby włączyć własny motyw. Każda kolumna to jedna szesnastka. Możesz wpisać jeden dźwięk lub pauzę. Ponowne kliknięcie usuwa nutę. **Odsłuch** gra siatkę prostym syntezatorem. **Na ścieżkę** dodaje tę wersję do miksu. W trybie automatycznym YuE2 ignoruje siatkę.
2. **Generuj na ścieżkę** (w osobnej karcie **Generuj z YuE2**) dodaje całe wykonanie jako nową ścieżkę. Własny motyw jest powtarzany w partyturze z końcowym długim dźwiękiem w sekcji outro. Przy śpiewie motyw trafia do głosu. Partytura ręczna ma maksymalnie 128 taktów, aby zostawić miejsce na dźwięk w kontekście modelu. Pełne 900 sekund nie jest gwarantowane. Zostaw kartę otwartą do końca renderu. Cofnięcie zmian w grafie podczas generowania na ścieżkę może odłączyć edytor od zadania. Gotowy FLAC można wtedy dodać ręcznie. Serwer zapisuje FLAC w `output/audio/YuE2-Studio`. Przycisk **Przestań czekać** odłącza kartę od zadania i pozostawia je w kolejce. W razie rozłączenia dodaj plik ręcznie.
3. Przeciągnij nagranie lub kliknij jego nazwę i wpisz pozycję w sekundach. **Od** i **Do** określają fragment źródła. Ustaw zanik i narastanie na nachodzących ścieżkach. Każdy z tych czasów jest ograniczony do połowy klipu. M wycisza, S włącza solo. Pętla transportu powtarza odsłuch, może mieć krótką przerwę. Model zwraca gotowy miks bez osobnych instrumentów.
4. **Zapisz projekt** pobiera lokalny plik .yue2 z ustawieniami, siatką i nagraniami. Zapisuj przed zamknięciem karty. **Eksport WAV** zapisuje słyszalny miks stereo PCM 16 bit / 44,1 kHz i zmniejsza szczyty przekraczające zakres. Długie nagrania wymagają pamięci RAM w przeglądarce.

Importowane pliki pozostają lokalne. Miks trafi na serwer tylko po potwierdzeniu wysyłki do grafu. Generowanie wysyła do ComfyUI opis, tekst i ustawienia muzyczne. Korzystaj z zaufanego serwera.

## Testy

W środowisku ComfyUI uruchom `python -m unittest discover tests`. Testy partytury, grafu i WAV działają przez `node --test tests/*.mjs`. Interfejs nie wymaga kompilacji.
