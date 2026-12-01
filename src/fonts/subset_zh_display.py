"""Rebuild the Chinese headline font (YouSheBiaoTiHei / 优设标题黑) as a small woff2 that only holds the
characters the UI uses, so Chinese pages download ~50 KB instead of ~630 KB.

The face is drawn very heavy, so dense characters (新, 账) clog at headline sizes. Every Han glyph is
therefore eroded by THIN font units (a lighter cut of the same design); punctuation is left as drawn.

Run it again whenever new Chinese text is added (tests/i18n.test.ts fails until you do):
    pip install fonttools brotli skia-pathops
    python src/fonts/subset_zh_display.py
"""
import os
import pathlib
import tempfile
import urllib.parse
import urllib.request

import pathops
from fontTools import subset
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "src" / "fonts"
# Source file (TTF, not kept in the repo). Mirror of the font as published by YouShe; check the licence on uisdc.com.
SOURCE_URL = "https://raw.githubusercontent.com/jaywcjlove/free-font/main/docs/fonts/" + urllib.parse.quote("其他字体/优设标题黑.ttf")
CACHE = pathlib.Path(tempfile.gettempdir()) / "YouSheBiaoTiHei.ttf"
TEXT_SOURCES = [ROOT / "src" / "i18n" / "zh.ts", ROOT / "src" / "guide" / "parts.ts"]
PUNCTUATION = "，。、：；！？“”‘’（）《》【】—…·「」"
THIN = 14  # font units (of 1000) taken off each side of every stroke; chosen by Rancho, 2026-12-01


def han_chars() -> list[str]:
    text = "".join(p.read_text(encoding="utf-8") for p in TEXT_SOURCES)
    return sorted({c for c in text if "一" <= c <= "鿿"})


def thin(font: TTFont, d: float) -> None:
    """Erode every Han glyph by d units: remove overlaps, then subtract a 2d-wide band along the outline."""
    glyf = font["glyf"]
    glyphs = font.getGlyphSet()
    han = {name for code, name in font.getBestCmap().items() if 0x4E00 <= code <= 0x9FFF}
    for name in han:
        if glyf[name].isComposite() or glyf[name].numberOfContours <= 0:
            continue
        shape = pathops.Path()
        glyphs[name].draw(shape.getPen())
        shape.simplify(fix_winding=True)
        band = pathops.Path(shape)
        band.stroke(2 * d, pathops.LineCap.BUTT_CAP, pathops.LineJoin.MITER_JOIN, 4)
        pen = TTGlyphPen(None)
        pathops.op(shape, band, pathops.PathOp.DIFFERENCE, fix_winding=True).draw(Cu2QuPen(pen, 1.0))
        glyf[name] = pen.glyph()
        glyf[name].recalcBounds(glyf)


def main() -> None:
    if not CACHE.exists():
        urllib.request.urlretrieve(SOURCE_URL, CACHE)
    chars = han_chars()
    options = subset.Options()
    options.flavor = "woff2"
    options.layout_features = ["*"]
    options.name_IDs = ["*"]
    font = TTFont(CACHE)
    subsetter = subset.Subsetter(options)
    subsetter.populate(text="".join(chars) + PUNCTUATION)
    subsetter.subset(font)
    thin(font, THIN)
    font.flavor = "woff2"
    font.save(OUT / "youshe-biaotihei.woff2")
    (OUT / "youshe-biaotihei.chars.txt").write_text("".join(chars) + "\n", encoding="utf-8")
    size = os.path.getsize(OUT / "youshe-biaotihei.woff2")
    print(f"{len(chars)} characters, {size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
