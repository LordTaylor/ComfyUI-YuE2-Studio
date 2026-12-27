"""Polish composition controls and a separate, deterministic audio mix for ComfyUI."""

import json
import re

import numpy as np
import torch
from scipy.signal import butter, sosfilt

STYLE = {
    "Mroczne fantasy": "dark fantasy, cinematic orchestral game score",
    "Ambient": "atmospheric ambient, evolving textures, subtle pulse",
    "Epicka orkiestra": "epic symphonic film score, full orchestra",
    "Słowiański folk": "slavic folk, medieval acoustic ensemble",
    "Muzyka celtycka": "celtic folk, acoustic fantasy soundtrack",
    "Horror": "psychological horror soundtrack, unsettling dissonance",
    "Rock": "melodic rock, live band",
    "Metal": "symphonic metal, heavy riffs",
    "Pop": "modern melodic pop",
    "Ballada": "intimate acoustic ballad",
    "Hip-hop": "hip hop, deep groove",
    "Jazz": "noir jazz, small ensemble",
    "Synthwave": "synthwave, retro analogue synthesizers",
    "Elektronika": "melodic electronic, cinematic electronica",
    "Lo-fi": "lo-fi chill beats",
    "Klasyczna": "classical chamber music",
    "Własny opis": "",
}
MOOD = dict(
    zip(
        [
            "Napięcie",
            "Tajemnica",
            "Groza",
            "Melancholia",
            "Spokój",
            "Nadzieja",
            "Triumf",
            "Radość",
            "Tęsknota",
            "Gniew",
            "Dowolny",
        ],
        [
            "tense, suspenseful",
            "mysterious, hypnotic",
            "ominous, terrifying",
            "melancholic, bittersweet",
            "peaceful, serene",
            "hopeful, luminous",
            "triumphant, heroic",
            "playful, joyful",
            "yearning, wistful",
            "furious, aggressive",
            "",
        ],
    )
)
SOUNDS = dict(
    zip(
        [
            "Wiolonczela",
            "Skrzypce",
            "Fortepian",
            "Harfa",
            "Flet",
            "Duduk",
            "Lira korbowa",
            "Lutnia",
            "Gitara akustyczna",
            "Gitara elektryczna",
            "Kontrabas",
            "Organy",
            "Rogi",
            "Dzwony",
            "Pozytywka",
            "Syntezator",
            "Smyczki",
            "Dron basowy",
            "Bez wskazania",
        ],
        [
            "bowed cello",
            "solo violin",
            "felt piano",
            "harp",
            "wooden flute",
            "duduk",
            "hurdy-gurdy",
            "lute",
            "acoustic guitar",
            "electric guitar",
            "double bass",
            "pipe organ",
            "french horns",
            "tolling bells",
            "music box",
            "analogue synthesizer",
            "layered strings",
            "deep bass drone",
            "",
        ],
    )
)
RHYTHM = {
    "Bębny wojenne": "deep taiko war drums",
    "Bębny obręczowe": "frame drums",
    "Puls serca": "heartbeat pulse",
    "Marsz": "marching snare",
    "Perkusja rockowa": "live rock drums",
    "Elektroniczny": "electronic beat",
    "Subtelny": "subtle hand percussion",
    "Bez perkusji": "beatless, no percussion",
    "Dowolny": "",
}
VOICE = {
    "Instrumentalny": "instrumental",
    "Wokaliza": "wordless ethereal vocalise",
    "Chór bez słów": "wordless choir",
    "Śpiew kobiecy": "female singing",
    "Śpiew męski": "male singing",
    "Duet": "male and female duet",
    "Rap": "rhythmic rap vocals",
}
FORMS = {
    "Narastanie": "slow build, rising intensity, dramatic climax",
    "Spokojny rozwój": "gentle evolving theme, melodic variations",
    "Kontrast": "quiet verses, powerful contrasting refrain",
    "Stały puls": "persistent ostinato, steady driving pulse",
}


def slider(default, lo, hi, step=1, tip=""):
    return (
        "INT" if isinstance(default, int) else "FLOAT",
        dict(default=default, min=lo, max=hi, step=step, display="slider", tooltip=tip),
    )


def choice(options, default=None):
    return (list(options), {"default": default or next(iter(options))})


def box(tip):
    return (
        "STRING",
        dict(default="", multiline=True, dynamicPrompts=False, tooltip=tip),
    )


def structure(text, voice, seconds):
    text = text.strip().replace("\r", "")
    if voice in list(VOICE)[:3]:
        body = "[instrumental]" if voice == "Instrumentalny" else "[chorus]"
        sections = ["[intro]", body]
        for i in range(max(0, round(seconds / 40) - 1)):
            sections.extend(["[bridge]" if i % 3 == 2 else "[interlude]", body])
        sections.append("[outro]")
        return "\n\n".join(sections)
    if not text:
        raise ValueError(
            "Wpisz słowa piosenki w polu tekst albo wybierz tryb Instrumentalny."
        )
    if re.search(r"(?m)^\s*\[[^\]\n]+\]", text):
        return text
    parts = re.split(r"\n[ \t]*\n+", text)
    tags = ["[verse]", "[chorus]", "[verse]", "[chorus]", "[bridge]", "[chorus]"]
    return "\n\n".join(
        ["[intro]"]
        + [tags[i % 6] + "\n" + p.strip() for i, p in enumerate(parts)]
        + ["[outro]"]
    )


class Kompozytor:
    CATEGORY = "Muzyka / YuE2"
    FUNCTION = "compose"
    RETURN_TYPES = ("STRING", "STRING", "FLOAT", "INT", "INT", "STRING")
    RETURN_NAMES = ("styl", "sekcje", "limit_s", "melodia", "wykonanie", "plan")
    DESCRIPTION = "Wybierz brzmienie i tempo. Dla śpiewu wpisz tekst. Melodia i wykonanie mają oddzielne numery."

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "styl": choice(STYLE),
                "charakter": choice(MOOD),
                "prowadzi": choice(SOUNDS),
                "towarzyszy": choice(SOUNDS, "Smyczki"),
                "rytm": choice(RHYTHM),
                "przebieg": choice(FORMS),
                "wokal": choice(VOICE),
                "tempo_BPM": slider(90, 40, 210),
                "limit_sekund": slider(
                    180,
                    20,
                    900,
                    5,
                    "Górna granica. 180 = 3 min, 300 = 5 min. Model może skończyć wcześniej.",
                ),
                "energia": slider(6, 1, 10),
                "melodia": (
                    "INT",
                    dict(
                        default=17641,
                        min=0,
                        max=2147483647,
                        control_after_generate=False,
                    ),
                ),
                "wykonanie": (
                    "INT",
                    dict(
                        default=9383,
                        min=0,
                        max=2147483647,
                        control_after_generate=False,
                    ),
                ),
                "opis": box("Dodatkowe wskazówki brzmieniowe, najlepiej po angielsku."),
                "tekst": box(
                    "Wpisz słowa piosenki. Oddziel zwrotkę i refren pustą linią lub stosuj [verse], [chorus], [outro]. W trybie bez słów to pole jest pomijane."
                ),
            }
        }

    def compose(
        self,
        styl,
        charakter,
        prowadzi,
        towarzyszy,
        rytm,
        przebieg,
        wokal,
        tempo_BPM,
        limit_sekund,
        energia,
        melodia,
        wykonanie,
        opis,
        tekst,
    ):
        feel = [
            "very quiet, sparse",
            "restrained",
            "moderate energy",
            "powerful",
            "explosive, high energy",
        ][(energia - 1) // 2]
        form = structure(tekst, wokal, limit_sekund)
        tags = [
            VOICE[wokal],
            STYLE[styl],
            MOOD[charakter],
            SOUNDS[prowadzi],
            SOUNDS[towarzyszy],
            RHYTHM[rytm],
            FORMS[przebieg],
            feel,
            f"{tempo_BPM} BPM",
            opis.strip(),
        ]
        style = ", ".join(dict.fromkeys(t for t in tags if t))
        note = (
            "\nTekst pominięty w trybie bez słów."
            if tekst.strip() and wokal in list(VOICE)[:3]
            else ""
        )
        return (
            style,
            form,
            float(limit_sekund),
            melodia,
            wykonanie,
            f"{styl} • {tempo_BPM} BPM • do {limit_sekund // 60}:{limit_sekund % 60:02}\n{style}\n\n{form}"
            + note,
        )


class Mikser:
    CATEGORY = "Muzyka / YuE2"
    FUNCTION = "mix"
    RETURN_TYPES = ("AUDIO",)
    RETURN_NAMES = ("nagranie",)
    DESCRIPTION = "Korekcja barwy i przestrzeni po renderze. Regulacja całego nagrania, bez rozdzielania instrumentów."

    @classmethod
    def INPUT_TYPES(cls):
        return {
            "required": {
                "audio": ("AUDIO",),
                "bas_dB": slider(0, -12, 12),
                "jasnosc_dB": slider(0, -12, 12),
                "stereo_proc": slider(100, 0, 180, 5),
                "przestrzen_proc": slider(0, 0, 60),
                "glosnosc_dB": slider(0, -24, 12),
                "koniec": choice(["Oryginał", "Wybrzmienie", "Pętla"]),
                "przejscie_s": slider(
                    2.0,
                    0.1,
                    10.0,
                    0.1,
                    "W pętli nakłada początek na koniec i skraca utwór o ten czas.",
                ),
            }
        }

    def mix(
        self,
        audio,
        bas_dB,
        jasnosc_dB,
        stereo_proc,
        przestrzen_proc,
        glosnosc_dB,
        koniec,
        przejscie_s,
    ):
        if (bas_dB, jasnosc_dB, stereo_proc, przestrzen_proc, glosnosc_dB, koniec) == (
            0,
            0,
            100,
            0,
            0,
            "Oryginał",
        ):
            return (audio,)
        rate = int(audio["sample_rate"])
        x = audio["waveform"].detach().float().cpu().numpy().copy()
        if x.ndim != 3 or x.shape[-1] < 4 or rate < 1:
            raise ValueError("Potrzebne jest nagranie audio.")
        for db, cut, mode in [(bas_dB, 160, "lowpass"), (jasnosc_dB, 4200, "highpass")]:
            if db:
                sos = butter(
                    1, min(cut, rate * 0.44), btype=mode, fs=rate, output="sos"
                ).astype("float32")
                x += (10 ** (db / 20) - 1) * sosfilt(sos, x, axis=-1)
        if x.shape[1] == 2 and stereo_proc != 100:
            mid = x.mean(axis=1, keepdims=True)
            x = mid + (x - mid) * (stereo_proc / 100)
        if przestrzen_proc:
            dry = x.copy()
            for i, delay in enumerate(
                (
                    0.029,
                    0.043,
                    0.071,
                    0.089,
                    0.101,
                    0.137,
                    0.171,
                    0.213,
                    0.269,
                    0.347,
                    0.419,
                    0.53,
                )
            ):
                n = max(1, round(rate * delay))
                if n < x.shape[-1]:
                    tap = dry[:, ::-1, :-n] if i % 2 else dry[:, :, :-n]
                    x[:, :, n:] += tap * (przestrzen_proc * 0.0035 * 0.83**i)
        n = min(max(2, round(rate * przejscie_s)), x.shape[-1] // 2)
        theta = np.linspace(0, np.pi / 2, n, dtype=np.float32)
        if koniec == "Pętla":
            x[:, :, -n:] = x[:, :, -n:] * np.cos(theta) + x[:, :, :n] * np.sin(theta)
            x = x[:, :, n:].copy()
        elif koniec == "Wybrzmienie":
            x[:, :, -n:] *= np.cos(theta) ** 2
        x *= 10 ** (glosnosc_dB / 20)
        x /= np.maximum(1, np.max(np.abs(x), axis=(1, 2), keepdims=True) / 0.98)
        return ({**audio, "waveform": torch.from_numpy(x)},)


def _settings(state):
    settings = state.get("settings", {})
    controls = Kompozytor.INPUT_TYPES()["required"]
    if not isinstance(settings, dict):
        raise ValueError("Brak ustawień kompozytora.")
    values = {}
    for key, (kind, options) in controls.items():
        value = settings.get(key, options["default"])
        if kind == "INT":
            valid = type(value) is int and options["min"] <= value <= options["max"]
        else:
            valid = isinstance(value, str) and (kind == "STRING" or value in kind)
        if not valid:
            raise ValueError(f"Popraw wartość pola {key}.")
        values[key] = value
    return values


class Studio:
    CATEGORY = "Muzyka / YuE2"
    FUNCTION = "render"
    RETURN_TYPES = ("AUDIO",)
    RETURN_NAMES = ("audio",)
    DESCRIPTION = (
        "Studio YuE2 w grafie. Run generuje muzykę lub zwraca miks wysłany z osi czasu."
    )

    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {"projekt": ("YUE2_PROJECT",)}}

    def render(self, projekt):
        # Build a fixed graph on the server. Never expand user-supplied nodes.
        from comfy_execution.graph_utils import GraphBuilder

        state = json.loads(projekt)
        if not isinstance(state, dict):
            raise ValueError("Nieprawidłowe ustawienia studia.")
        graph = GraphBuilder()
        if state.get("mix"):
            filename = state["mix"]
            if not re.fullmatch(r"YuE2-mix-[a-f0-9]{32}\.wav", filename):
                raise ValueError("Nieprawidłowa nazwa miksu.")
            audio = graph.node("LoadAudio", audio=filename)
        else:
            values = _settings(state)
            style, lyrics, limit, melody, performance, _ = Kompozytor().compose(
                **values
            )
            ckpt = graph.node(
                "CheckpointLoaderSimple", ckpt_name="yue2_3b_int8_convrot.safetensors"
            )
            manual = state.get("manual", False)
            common = dict(
                clip=ckpt.out(1),
                style=style,
                lyrics=lyrics,
                mode="melody" if manual else "full",
            )
            if manual:
                abc = state.get("abc")
                if not isinstance(abc, str) or not abc.strip():
                    raise ValueError("Uzupełnij motyw i ustawienia w YuE2 Studio.")
            else:
                abc = graph.node(
                    "YuE2GenerateABC",
                    **common,
                    seed=melody,
                    max_abc_tokens=8192,
                    temperature=0.7,
                    top_p=0.9,
                    top_k=30,
                    repetition_penalty=1.005,
                    penalty_window=100,
                ).out(0)
            music = graph.node(
                "YuE2GenerateMusic",
                **common,
                abc=abc,
                seed=performance,
                max_duration=limit,
                temperature=1.0,
                top_p=0.95,
                top_k=100,
                repetition_penalty=1.2,
                cfg_scale=1.0,
            )
            latent = graph.node(
                "EmptyYuE2LatentAudio", seconds=music.out(1), batch_size=1
            )
            samples = graph.node(
                "KSampler",
                model=ckpt.out(0),
                positive=music.out(0),
                negative=music.out(0),
                latent_image=latent.out(0),
                seed=9385,
                steps=32,
                cfg=1.0,
                sampler_name="dpm_2",
                scheduler="sgm_uniform",
                denoise=1.0,
            )
            audio = graph.node(
                "VAEDecodeAudioTiled",
                samples=samples.out(0),
                vae=ckpt.out(2),
                tile_size=1920,
                overlap=128,
            )
        return {"result": (audio.out(0),), "expand": graph.finalize()}


class ACEStudio(Studio):
    CATEGORY = "Muzyka / ACE Music"
    DESCRIPTION = "ACE Music V1 Flash w grafie. Ustaw długość, brzmienie i akordy lub zagraj własny motyw."

    @classmethod
    def INPUT_TYPES(cls):
        return {"required": {"projekt": ("ACE_FLASH_PROJECT",)}}

    def render(self, projekt):
        state = json.loads(projekt)
        if not isinstance(state, dict):
            raise TypeError("Nieprawidłowy projekt ACE Studio.")
        if state.get("mix"):
            return super().render(projekt)
        from .ace_flash import generate

        values = _settings(state)
        if values["limit_sekund"] > 600:
            raise ValueError("Flash obsługuje maksymalnie 600 sekund.")
        flash = state.get("flash", {})
        if not isinstance(flash, dict):
            raise TypeError("Nieprawidłowe ustawienia Flash.")
        if flash.get("loop"):
            values["przebieg"] = "Stały puls"
            values["opis"] = ", ".join(
                phrase.strip()
                for phrase in values["opis"].split(",")
                if not phrase.strip().startswith(("intro with ", "outro with "))
            )
        caption, lyrics, seconds, _, seed, _ = Kompozytor().compose(**values)
        key = flash.get("key", "D minor")
        if not isinstance(key, str) or not re.fullmatch(
            r"[A-G](?:b|#)? (?:major|minor)", key
        ):
            raise ValueError("Wybierz tonację w ACE Studio.")
        chords = flash.get("chords", ["Dm", "Bb", "F", "C"])
        if chords:
            if (
                not isinstance(chords, list)
                or len(chords) != 4
                or not all(
                    isinstance(c, str) and re.fullmatch(r"[A-G](?:b|#)?m?", c)
                    for c in chords
                )
            ):
                raise ValueError("Wybierz cztery akordy.")
            caption += ", repeating chord progression " + " - ".join(chords)
        caption += (
            ", continuous loop, steady pulse throughout, no intro or fade out"
            if flash.get("loop")
            else ", distinct intro, theme development, resolved ending with natural decay"
        )
        sung = values["wokal"] not in list(VOICE)[:3]
        wordless = values["wokal"] in ("Wokaliza", "Chór bez słów")
        # Flash treats a lyric made entirely of section tags as instrumental.
        if wordless:
            lyrics = lyrics.replace("[chorus]", "[chorus]\nAh, ooh, ah")
        if flash.get("loop") and (
            wordless
            or (sung and not re.search(r"(?m)^\s*\[[^\]\n]+\]", values["tekst"]))
        ):
            lyrics = lyrics.removeprefix("[intro]\n\n").removesuffix("\n\n[outro]")
        options = {
            "caption": caption,
            "lyrics": lyrics if sung or wordless else "",
            "duration": seconds,
            "max_duration": seconds,
            "seed": seed,
            "bpm": values["tempo_BPM"],
            "keyscale": key,
            "timesignature": "4/4",
            "abc": bool(flash.get("score")),
            "music": True,
        }
        if sung and flash.get("language"):
            if flash["language"] not in ("pl", "en", "de", "fr", "it", "es", "ja"):
                raise ValueError("Wybierz język wokalu.")
            options["language"] = flash["language"]
        if state.get("manual"):
            abc = state.get("abc")
            if not isinstance(abc, str) or not abc.strip():
                raise ValueError("Wstaw nuty i sprawdź ustawienia motywu.")
            options.update(abc=True, score=abc)
        return (generate(options),)


NODE_CLASS_MAPPINGS = {
    "PLStudioACEFlash": ACEStudio,
    "PLStudioYuE2": Studio,
    "PLKompozytorYuE2": Kompozytor,
    "PLMikserYuE2": Mikser,
}
NODE_DISPLAY_NAME_MAPPINGS = {
    "PLStudioACEFlash": "ACE Music Studio • V1 Flash",
    "PLStudioYuE2": "YuE2 Studio",
    "PLKompozytorYuE2": "Kompozytor • YuE2",
    "PLMikserYuE2": "Mikser • YuE2",
}
WEB_DIRECTORY = "./web"

# The standalone score and mixer also run without ComfyUI.
try:
    from server import PromptServer
except ImportError:
    PromptServer = None

if PromptServer is not None and hasattr(PromptServer, "instance"):
    from .audio_export import SaveStudioAudio, register_export

    NODE_CLASS_MAPPINGS["PLZapisStudio"] = SaveStudioAudio
    NODE_DISPLAY_NAME_MAPPINGS["PLZapisStudio"] = "Zapis audio • Studio"
    register_export(PromptServer.instance.routes)
