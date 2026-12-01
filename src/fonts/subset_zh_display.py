"""Rebuild the Chinese headline font (YouSheBiaoTiHei / 优设标题黑) as a small woff2 that only holds the
characters the UI uses, so Chinese pages download ~50 KB instead of ~630 KB.

Run it again whenever new Chinese text is added (tests/i18n.test.ts fails until you do):
    pip install fonttools brotli
    python src/fonts/subset_zh_display.py
"""
import os
import pathlib
import tempfile
import urllib.parse
import urllib.request

from fontTools import subset
from fontTools.ttLib import TTFont

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "src" / "fonts"
# Source file (TTF, not kept in the repo). Mirror of the font as published by YouShe; check the licence on uisdc.com.
SOURCE_URL = "https://raw.githubusercontent.com/jaywcjlove/free-font/main/docs/fonts/" + urllib.parse.quote("其他字体/优设标题黑.ttf")
CACHE = pathlib.Path(tempfile.gettempdir()) / "YouSheBiaoTiHei.ttf"
TEXT_SOURCES = [ROOT / "src" / "i18n" / "zh.ts", ROOT / "src" / "guide" / "parts.ts"]
PUNCTUATION = "，。、：；！？“”‘’（）《》【】—…·「」"


def han_chars() -> list[str]:
    text = "".join(p.read_text(encoding="utf-8") for p in TEXT_SOURCES)
    return sorted({c for c in text if "一" <= c <= "鿿"})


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
    font.flavor = "woff2"
    font.save(OUT / "youshe-biaotihei.woff2")
    (OUT / "youshe-biaotihei.chars.txt").write_text("".join(chars) + "\n", encoding="utf-8")
    size = os.path.getsize(OUT / "youshe-biaotihei.woff2")
    print(f"{len(chars)} characters, {size / 1024:.0f} KB")


if __name__ == "__main__":
    main()
