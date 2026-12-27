# YuE2 Studio i ACE Music Studio

Edytory muzyki w grafie ComfyUI. **YuE2 Studio** i **ACE Music Studio • V1 Flash** mają wspólną siatkę nut, kafelki, opisy brzmień i montaż nagrań. **Kompozytor** udostępnia parametry YuE2 jako osobne wyjścia, a **Mikser** obrabia sygnał audio z obu modeli.

## Zanuć melodię

1. Obok **Motyw** kliknij **Zanuć melodię → Nagraj**. Zezwól przeglądarce na dostęp do mikrofonu. Zanuć pojedynczą melodię na „ta” lub „mmm” przez 3–8 sekund, bez podkładu. Kliknij **Zatrzymaj**. Nagrywanie kończy się też po 12 sekundach lub po ukryciu karty.
2. Możesz też wybrać **Wybierz plik** (do minuty i 16 MiB, np. WAV z dyktafonu) lub **Z wybranej ścieżki**. Studio analizuje pierwsze 12 sekund od początku pliku lub od miejsca **Od** w klipie. Do rozpoznawania używa samego nagrania przed zmianą głośności i efektami. Jeśli plik WebM nie ma informacji o czasie trwania, zapisz krótki fragment jako WAV.
3. Porównaj **Nagranie** i **Rozpoznane nuty**. Studio dopasowuje motyw do dwóch taktów, czyli 32 pól siatki. Domyślnie zachowuje tempo projektu. Opcja **Dopasuj tempo do nagrania** szacuje je z długości frazy bez skrajnej ciszy w zakresie 40–210 uderzeń na minutę. Dłuższy dźwięk zajmuje kilka połączonych pól.
4. **Wstaw i wybierz brzmienie** włącza tryb **Moja melodia** i otwiera kafelki. Wybierz brzmienia, kliknij **Zastosuj** i **Generuj na ścieżkę** lub uruchom graf. Wybierz **Wstaw nuty** lub **Wstaw z akordami**, aby najpierw poprawić melodię na siatce. **Cofnij** nad siatką przywraca poprzedni motyw. Jeśli graf zwracał zapisany miks, wstawienie melodii przełącza go na nowe wykonanie.

Rozpoznawanie działa lokalnie w przeglądarce w obu studiach, bez dodatkowych wag i bez kolejki GPU. Mikrofon wymaga [bezpiecznego kontekstu przeglądarki](https://developer.mozilla.org/en-US/docs/Web/API/MediaDevices/getUserMedia#privacy_and_security), np. HTTPS lub adresu lokalnego 127.0.0.1. Na zwykłym HTTP przez sieć użyj pliku albo ścieżki. Oryginał nagrania z mikrofonu znika po zamknięciu okna. Studio zapisuje rozpoznane nuty i ich długości w projekcie oraz workflow. Przy generowaniu model dostaje partyturę i ustawienia brzmienia.

Najlepiej sprawdza się jeden głos bez pogłosu. Program zaokrągla rytm do siatki i przesuwa całą frazę o pełne oktawy. Strzałki ↑ i ↓ na siatce oznaczają nuty grane odpowiednio wyżej i niżej od podpisu po lewej. Zmiana wysokości w tym samym polu czasu zachowuje oktawę. Nowa nuta w pustym polu trafia do oktawy z podpisów siatki. Przy powtarzaniu tej samej nuty wyraźnie oddziel sylaby. Szybki śpiew lub wiele instrumentów może utrudnić rozpoznawanie. Odsłuch nut gra syntezator, a ostateczne wykonanie zależy od modelu.

### Automatyczne akordy w ACE Music Flash

Po zanuceniu lub wczytaniu melodii Flash od razu proponuje tonację i cztery akordy. Wystarczy wybrać na słuch. Kliknij **Rozpoznane nuty**, a potem **Z akordami**, żeby usłyszeć tę samą melodię z podkładem.

- **Auto** dopasowuje akordy do długości i położenia dźwięków. Przy włączonej opcji **Pod pętlę** dodatkowo uwzględnia przejście od ostatniego akordu do pierwszego.
- **Jaśniej** i **Ciemniej** podpowiadają dwa inne podkłady. Zmień wariant podczas odsłuchu z akordami, a przykład zagra od początku. Nuty melodii pozostają te same.
- **Zostaw moje** pozwala odsłuchać i zachować obecną tonację oraz akordy. Zamknięcie okna bez wstawienia zostawia projekt bez zmian.

**Wstaw z akordami** i **Wstaw i wybierz brzmienie** przenoszą wybór do edytora. **Cofnij** nad siatką przywraca poprzedni motyw i jego akordy. Jeśli zmienisz później ręcznie akordy lub tonację, cofnięcie motywu zachowa te ustawienia. Po poprawieniu nut na siatce lub zmianie opcji **Pod pętlę** użyj **Dopasuj do nut**, aby ponownie dobrać akordy. Możesz też zmienić każdy z czterech akordów osobno.

To propozycje do odsłuchu. Krótkie lub nietypowe melodie mogą pasować do kilku tonacji. Studio liczy propozycje w przeglądarce, a do modelu wysyła zatwierdzone ustawienia z partyturą. Wykonanie Flash może odbiegać od odsłuchu na syntezatorze.

## Posłuchaj i wybierz brzmienie

W obu edytorach kliknij **Jak to brzmi?**. Porównaj **Krótko, z przerwami** (staccato) i **Płynnie, bez przerw** (legato). Usłyszysz tę samą melodię zagraną na dwa sposoby. Wśród 23 krótkich przykładów znajdziesz też drżenie smyczków, szarpanie strun, akordy i rytmy.

1. Kliknij **▶** przy opisie, by posłuchać. Przykłady gra prosty syntezator w przeglądarce. Odsłuch nie zmienia projektu i nie uruchamia modelu.
2. Wybierz **Cały utwór**, **Wstęp**, **Rozwinięcie** lub **Finał**. Kliknij tekst kafelka, by dodać brzmienie. Możesz wyszukiwać po polsku, np. „krótko” lub „szarpanie”.
3. Kliknij **Zastosuj**. Studio dopisze wybrane wskazówki do opisu dla modelu. Rzeczywiste brzmienie i czas zmian zależą od modelu.

## [ACE Music](https://acemusic.ai) V1 Flash

Otwórz [ACE-Music-Flash.json](workflows/ACE-Music-Flash.json) lub kliknij dwukrotnie puste miejsce w grafie i wyszukaj **ACE Music Studio**. Połącz wyjście AUDIO z mikserem i zapisem dźwięku. Gotowy workflow już zawiera te połączenia. Możesz używać samego Flash bez wag YuE2.

1. Wybierz styl i instrumenty. Kliknij **Wstęp**, **Rozwinięcie** lub **Finał**, żeby przypisać słowa kluczowe wybranej części. Liczba przy nazwie pokazuje, ile haseł dodano. Dla śpiewu wybierz głos, wpisz tekst i opcjonalnie ustaw język. Wokaliza i chór bez słów dostają frazę „Ah, ooh, ah”, ponieważ Flash traktuje same znaczniki sekcji jak muzykę instrumentalną. Łączny limit opisu z dodanymi wskazówkami, tekstu ze znacznikami i nagłówków silnika wynosi 4096 znaków.
2. Ustaw **Długość** od 20 do 600 sekund. Przyciski nad siatką obejmują 30 sekund, 90 sekund, 3, 5 i 10 minut. Czas jest docelowy. Model może zakończyć wcześniej. Pasek części pomaga zaplanować utwór, a ich proporcje i zmiany w czasie zależą od modelu.
3. **Flash** tworzy muzykę bezpośrednio z opisu. Zaznacz **Partytura AI**, jeśli model ma najpierw rozpisać melodię i akordy. Akordy z edytora w obu tych trybach są sugestią. **Nowa wersja** zmienia losowanie wykonania, w automacie może zmienić również melodię.
4. Wybierz progresję lub cztery własne akordy. Kliknij **Ułóż motyw**, by wypełnić siatkę dźwiękami akordów, albo narysuj melodię. W trybie **Moja melodia** do modelu trafia partytura z siatki i akordów. Jeden akord zajmuje pół taktu. Po zmianie akordów możesz ułożyć nowy motyw albo zachować swoje nuty. Tonacja ustawia tonację planu i zapis partytury. Nuty na siatce mają bezwzględne wysokości. **Odsłuch** gra motyw i akordy prostym syntezatorem. Ręczna partytura ma do 128 taktów, a dalszy przebieg długiego nagrania zależy od Flash.
5. Domyślna forma ma wstęp, rozwinięcie i zakończenie. **Pod pętlę** sugeruje stały puls i pomija automatyczne skrajne sekcje oraz podpowiedzi zaczynające się od `intro with` i `outro with`. Własne znaczniki sekcji w tekście zostają. Aby połączyć końce nagrania, wybierz również **Pętla** w Mikserze.
6. **Run** wykonuje graf. **Generuj na ścieżkę** dodaje niezależną wersję do edytora. **Wyślij miks do grafu** po potwierdzeniu zapisuje WAV w katalogu input serwera, a następny Run używa tej kopii. Po zmianach wyślij miks ponownie lub wybierz **Wróć do Flash**. Gotowy graf zapisuje nagranie w `output/audio/ACE-Flash`.
7. **Zapisz projekt** pobiera plik `.aceflash` wraz z klipami. Zrób to przed przełączaniem grafów lub odświeżaniem strony. Workflow przechowuje parametry, format zapisu, nuty, akordy i ewentualnie nazwę przesłanego WAV. Projekty `.yue2` i `.aceflash` są odrębne. Nagrania można przenosić przez WAV.

### Instalacja Flash

W katalogu `custom_nodes` umieść ten pakiet i zainstaluj jego `requirements.txt` w środowisku ComfyUI. FLAC, MP3 i Opus korzystają z PyAV dostarczanego z ComfyUI. Do OGG Vorbis potrzebny jest również program `ffmpeg` z koderem `libvorbis` w PATH procesu ComfyUI. Zrestartuj ComfyUI i odśwież przeglądarkę.

Osobno na komputerze z ComfyUI zainstaluj [oficjalny program i silnik ACE Music](https://github.com/ACE-Music/ACE-Music-V1-Flash/blob/main/docs/INSTALL.md). Wagi są dostępne na [Hugging Face](https://huggingface.co/ACE-Music/ACE-Music-V1-Flash) na warunkach [licencji społecznościowej](https://huggingface.co/ACE-Music/ACE-Music-V1-Flash/blob/main/LICENSE). Repozytorium nie zawiera modeli. Silnik i jego zależności instaluj w oddzielnym środowisku. Po instalacji wykonaj te polecenia.

```sh
acemusic download
acemusic service start --model flash
```

Węzeł korzysta z [lokalnego HTTP API](https://github.com/ACE-Music/ACE-Music-V1-Flash/blob/main/docs/API.md) na 127.0.0.1. Domyślny port to 23765. Jeżeli `acemusic ps` pokazuje inny, ustaw zmienną środowiskową `ACE_FLASH_PORT` przed startem ComfyUI. Zatrzymanie generacji w ComfyUI zgłasza przerwanie sesji. Współdzielona usługa ACE 0.4.1 może mimo to uruchomić zadanie oczekujące jeszcze w swojej kolejce. Wstrzymaną sesję można wznowić w ACE. Przycisk **Przestań czekać** tylko odłącza edytor. Ukończone wykonanie można dodać ręcznie z pliku FLAC.

Na Linux lub macOS można zamiast stałej usługi ustawić `ACE_FLASH_LAUNCHER` na pełną ścieżkę do własnego wykonywalnego skryptu. Węzeł zwolni modele ComfyUI z pamięci, przekaże skryptowi wolny port jako pierwszy argument i zakończy swoją grupę procesów po zadaniu. Skrypt powinien uruchamiać `exec acemusic serve --model flash --port "$1"` z odpowiednimi ścieżkami do modeli i środowiska ACE. Ten tryb oszczędza VRAM kosztem ponownego rozgrzewania modeli. Ścieżka do programu i port usługi są konfiguracją administratora, niezależną od importowanego workflow.

## Format zapisu w obu studiach

Wybierz **Format** obok przycisku **Eksport miksu**. Gotowe grafy ACE-Music-Flash i YuE2-Studio zaczynają od FLAC. Edytor dodany ręcznie oraz starsze projekty bez tej opcji otwierają się z WAV. **Zapisz projekt** zachowuje wybór i wszystkie klipy w pliku `.aceflash` albo `.yue2`.

| Format | Zastosowanie |
| --- | --- |
| WAV · PCM 16 bit | Dalszy montaż i lokalny eksport |
| FLAC | Bezstratne archiwum zajmujące mniej miejsca |
| MP3 · 320 kb/s | Udostępnianie nagrania |
| OGG · Vorbis, jakość 6 | Muzyka w grze |
| Opus · 192 kb/s | Mniejszy plik do odsłuchu, 48 kHz |

- **Eksport miksu** pobiera słyszalne ścieżki z osi czasu, bez dodatkowego miksera grafu. Studio przygotowuje miks stereo 16 bit / 44,1 kHz i zmniejsza szczyty przekraczające zakres. WAV powstaje w przeglądarce. Pozostałe formaty po potwierdzeniu wysyłają próbki miksu do tego samego ComfyUI. Serwer odsyła plik bez zapisywania go w `input` ani `output`.
- **Run** zapisuje wyjście grafu w `output`. Węzeł **Zapis audio • Studio** w trybie **Studio** przyjmuje wybór z połączonego edytora, także przez dołączone miksery YuE2. Po wstawieniu innego procesora dźwięku między edytor i zapis tryb **Studio** użyje FLAC. Możesz wskazać inny format w samym węźle. Zmieni to tylko zapis po **Run**. W starszych grafach zastąp dotychczasowy węzeł zapisu nowym, jeśli chcesz powiązać te ustawienia. Żeby przepuścić nagrania z osi czasu przez mikser grafu, najpierw użyj **Wyślij miks do grafu**.
- **Generuj na ścieżkę** zachowuje oryginalny FLAC. Wybór formatu nie zmienia melodii ani ustawień syntezy.
- Przy domyślnym limicie wysyłania 100 MiB na serwer zmieści się niecałe 10 minut miksu. Administrator może zwiększyć limit opcją `--max-upload-size 200`. Konwersja miksu w **Eksporcie** obsługuje maksymalnie 15 minut. Lokalny WAV i zapis wygenerowanego audio przez **Run** nie wymagają wysyłania miksu.
- W API węzeł `PLZapisStudio` przyjmuje `wav`, `flac`, `mp3`, `ogg` lub `opus`. Bez rozpoznanego edytora lub przy bezpośrednim wywołaniu API wartość `Studio` daje FLAC. Węzeł obsługuje mono i stereo. Tak jak przy eksporcie, gdy szczyty przekraczają zakres, zmniejsza głośność całego nagrania na potrzeby zapisu. Przy włączonych metadanych w plikach FLAC, MP3 i Opus umieszcza parametry grafu, które mogą zawierać tekst utworu.

### Eksport osobnych ścieżek

- **↓** obok nazwy ścieżki pobiera tylko ten klip w formacie wybranym u góry. Zachowuje przycięcie, głośność, panoramę, narastanie i zanik. Pomija ciszę przed pozycją klipu. Działa również dla wyciszonej ścieżki.
- **Ścieżki ZIP** otwiera listę nagrań. Domyślnie zaznaczone są wszystkie, w tym wyciszone. **Słyszalne** wybiera ścieżki zgodnie z przyciskami M i S. W paczce każdy plik ma numer i nazwę. Zatwierdzony format staje się też bieżącym formatem studia.
- Zaznacz **Wyrównaj pliki do wspólnej osi czasu**, aby w innym programie wstawić wszystkie pliki od 0:00. Początkowa i końcowa cisza odtwarza pozycję klipów do końca najdłużej grającej wybranej ścieżki. Do oddzielnego zapisu krótkich pętli zostaw tę opcję wyłączoną. Do montażu wybierz WAV lub FLAC. Niektóre programy dodają krótkie opóźnienie podczas odczytu MP3.
- WAV i pakowanie ZIP działają lokalnie. Inne formaty wymagają potwierdzenia wysyłki próbek wybranych ścieżek do ComfyUI. Studio mierzy szczyty przed eksportem kilku plików. Jeśli trzeba, ścisza wszystkie o tyle samo, żeby zachować proporcje. Serwer koduje nagrania kolejno. Limit konwersji dotyczy każdego pliku osobno i uwzględnia dodaną ciszę. **Anuluj ZIP** przerywa przygotowywanie paczki. Wysłane wcześniej próbki mogły już trafić na serwer. Archiwum musi mieć mniej niż 2 GiB i wymaga miejsca w przeglądarce.
- Eksport obejmuje oddzielne nagrania na osi czasu. Wokal i instrumenty nagrane razem pozostają w jednym pliku.

## Instalacja YuE2

1. Użyj ComfyUI z węzłami YuE2GenerateABC, YuE2GenerateMusic i EmptyYuE2LatentAudio. W katalogu models/checkpoints umieść model `yue2_3b_int8_convrot.safetensors`. Repozytorium nie zawiera wag.
2. Sklonuj repozytorium do `custom_nodes/ComfyUI-YuE2-Studio`. W środowisku Python ComfyUI uruchom `python -m pip install -r requirements.txt`. Wymagany jest też PyTorch z ComfyUI.
3. Uruchom ponownie ComfyUI, odśwież przeglądarkę i otwórz [workflow](workflows/YuE2-Studio.json). Węzły znajdziesz w kategorii Muzyka / YuE2.

## YuE2 Studio w grafie

Otwórz [YuE2-Studio.json](workflows/YuE2-Studio.json). W grafie zobaczysz **YuE2 Studio → Mikser → Zapis audio • Studio**. Jeśli masz otwartą starszą wersję, zapisz swoją pracę i wczytaj plik ponownie. Aby dodać samo studio, kliknij dwukrotnie puste miejsce w grafie, wpisz **YuE2 Studio** i naciśnij Enter. Połącz wyjście **AUDIO** z mikserem lub węzłem zapisu.

- **Run** uruchamia graf z bieżącymi ustawieniami kompozytora i wybranym trybem melodii. Zmień numer melodii lub wykonania, jeśli chcesz inny rezultat.
- **Generuj na ścieżkę** wysyła osobne zadanie YuE2 i dodaje nagranie do edytora. Możesz dołożyć własne pliki i zmiksować je na osi czasu.
- **Wyślij miks do grafu** po potwierdzeniu zapisuje bieżący miks jako WAV w katalogu `input` serwera. Od tej chwili **Run** podaje tę kopię na wyjście AUDIO. Po zmianach wyślij miks ponownie lub kliknij **Wróć do YuE2**, aby generować z modelu. Wczytanie projektu .yue2 również przywraca tryb generowania.

**Przed przełączaniem workflow, cofaniem zmian w grafie lub odświeżeniem strony kliknij Zapisz projekt**. Przy szybkim odtworzeniu węzła po cofnięciu studio próbuje zachować bieżącą oś czasu w pamięci. Historia grafu nie przywraca wcześniejszych wersji nagrań. Plik `.yue2` przechowuje ścieżki i nagrania. Workflow zapisuje tytuł, ustawienia, motyw i ewentualnie nazwę wysłanego miksu. Przy przenoszeniu grafu z miksem na inny serwer skopiuj też plik `YuE2-mix-….wav` do jego katalogu `input`.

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
4. **Zapisz projekt** pobiera lokalny plik .yue2 z ustawieniami, siatką i nagraniami. Zapisuj przed zamknięciem karty. Przycisk **Eksport miksu** pobiera słyszalny miks w wybranym formacie. Długie nagrania wymagają pamięci RAM w przeglądarce.

Importowane pliki pozostają lokalne. Próbki miksu lub poszczególnych ścieżek trafią na serwer po potwierdzeniu konwersji do FLAC, MP3, OGG lub Opus. Osobną opcją jest wysyłka miksu do grafu. Generowanie wysyła do ComfyUI opis, tekst i ustawienia muzyczne. Korzystaj z zaufanego serwera.

## Testy

W środowisku ComfyUI uruchom `python -m unittest discover tests`. Testy partytury, grafu i WAV działają przez `node --test tests/*.mjs`. Interfejs nie wymaga kompilacji.
