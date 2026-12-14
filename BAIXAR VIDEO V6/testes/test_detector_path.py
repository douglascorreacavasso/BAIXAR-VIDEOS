"""Regressão do detector principal, sem rede."""
import unittest
from baixador.detector import extensao, tipo_da_url
class DetectorPathTests(unittest.TestCase):
    def test_paths(self):
        for i in range(100):
            for suffix in ("mp4", "webm", "mp3", "m4a"):
                for slash in ("", "/", "///"):
                    url = f"https://example.test/{i}.{suffix}{slash}?x=1"
                    self.assertEqual(extensao(url), suffix)
                    self.assertEqual(tipo_da_url(url), "audio" if suffix in ("mp3", "m4a") else "progressivo")
        self.assertEqual(extensao("https://example.test/arquivo.pdf/"), "")
        self.assertEqual(extensao("https://example.test/pasta/"), "")
if __name__ == "__main__":
    unittest.main()
