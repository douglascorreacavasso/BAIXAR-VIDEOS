import itertools
import unittest
from baixador.laboratorio import CAP, frame_plan, PageSignals, extension

class LabTests(unittest.TestCase):
    def test_matrix(self):
        for n,f,b in itertools.product(range(132),range(15),[0,1,1000,CAP,CAP+1]):
            valid=2<=n<=120 and 1<=f<=12 and 0<b<=CAP
            if valid:
                self.assertEqual(frame_plan(n,f,b),n/f)
            else:
                with self.assertRaises(ValueError):
                    frame_plan(n,f,b)
    def test_html(self):
        p=PageSignals()
        p.feed('<canvas></canvas><video controlslist="nodownload" src="v.mp4/"></video><a href="a.pdf">PDF</a><track src="c.vtt"><iframe src="v.m3u8"></iframe>')
        self.assertEqual(p.counts["canvas"],1)
        self.assertEqual(p.counts["restricao_declarada"],1)
        self.assertEqual(p.counts["referencias_documentos"],2)
        self.assertEqual(p.counts["sinais_stream"],1)
        self.assertEqual(extension("https://example.test/a.mp4/?x=1"),"mp4")
        self.assertEqual(extension("blob:https://example.test/a.mp4"),"")
if __name__=="__main__":
    unittest.main()
