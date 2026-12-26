import importlib.util
import unittest
from pathlib import Path
import torch

spec = importlib.util.spec_from_file_location(
    "studio", Path(__file__).resolve().parents[1] / "__init__.py"
)
studio = importlib.util.module_from_spec(spec)
spec.loader.exec_module(studio)


class Music(unittest.TestCase):
    def test_sections(self):
        form = studio.structure("a\n\nb", "Duet", 60)
        self.assertEqual(form, "[intro]\n\n[verse]\na\n\n[chorus]\nb\n\n[outro]")
        self.assertEqual(studio.structure("[verse]\na", "Rap", 80), "[verse]\na")
        self.assertRaises(ValueError, studio.structure, "", "Rap", 120)

    def test_presets(self):
        node = studio.Kompozytor()
        args = {k: v[1]["default"] for k, v in node.INPUT_TYPES()["required"].items()}
        for style in studio.STYLE:
            result = node.compose(**{**args, "styl": style, "limit_sekund": 300})
            self.assertEqual(result[2:5], (300.0, 17641, 9383))
            self.assertIn("90 BPM", result[0])
            self.assertTrue(result[1].endswith("[outro]"))
            self.assertIn("5:00", result[-1])

    def test_mix(self):
        audio = {"sample_rate": 8000, "waveform": torch.randn(2, 2, 16000)}
        src = audio["waveform"].clone()
        mix = studio.Mikser().mix
        self.assertIs(mix(audio, 0, 0, 100, 0, 0, "Oryginał", 1)[0], audio)
        result = mix(audio, 6, -5, 130, 35, 3, "Pętla", 0.5)[0]["waveform"]
        self.assertEqual(result.shape, (2, 2, 12000))
        self.assertLessEqual(result.abs().max().item(), 0.981)
        fade = mix(audio, 0, 0, 0, 0, 0, "Wybrzmienie", 1)[0]["waveform"]
        self.assertTrue(torch.equal(fade[:, 0], fade[:, 1]))
        self.assertTrue(torch.allclose(fade[:, :, -1], torch.zeros(2, 2)))
        self.assertTrue(torch.equal(src, audio["waveform"]))
