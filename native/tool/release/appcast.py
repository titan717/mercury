#!/usr/bin/env python3
"""Writes a Sparkle/WinSparkle appcast for the desktop builds in dist/.

Signatures: if SPARKLE_ED_SIGNATURE_<OS> env vars are present they are added
as sparkle:edSignature; otherwise the feed is unsigned (see docs/RELEASE.md).
"""
import argparse
import email.utils
import os
import pathlib
from xml.sax.saxutils import escape

ap = argparse.ArgumentParser()
ap.add_argument("--version", required=True)
ap.add_argument("--build", required=True)
ap.add_argument("--base", required=True)
ap.add_argument("--dist", required=True)
ap.add_argument("--out", required=True)
a = ap.parse_args()

dist = pathlib.Path(a.dist)
items = []
for os_name, pattern in (("windows", "*-windows-x64-setup.exe"), ("macos", "*-macos.dmg")):
    files = sorted(dist.glob(pattern))
    if not files and os_name == "windows":
        files = sorted(dist.glob("*-windows-x64.zip"))
    if not files:
        continue
    f = files[0]
    sig = os.environ.get(f"SPARKLE_ED_SIGNATURE_{os_name.upper()}", "")
    sig_attr = f' sparkle:edSignature="{escape(sig)}"' if sig else ""
    items.append(
        f"""    <item>
      <title>Mercury {escape(a.version)}</title>
      <pubDate>{email.utils.formatdate(usegmt=True)}</pubDate>
      <sparkle:version>{escape(a.build)}</sparkle:version>
      <sparkle:shortVersionString>{escape(a.version)}</sparkle:shortVersionString>
      <sparkle:releaseNotesLink>https://github.com/titan717/mercury/releases</sparkle:releaseNotesLink>
      <enclosure url="{escape(a.base)}/{escape(f.name)}" sparkle:os="{os_name}" length="{f.stat().st_size}" type="application/octet-stream"{sig_attr} />
    </item>"""
    )

xml = f"""<?xml version="1.0" encoding="utf-8"?>
<rss version="2.0" xmlns:sparkle="http://www.andymatuschak.org/xml-namespaces/sparkle">
  <channel>
    <title>Mercury</title>
    <link>https://secretsgg.vercel.app/download</link>
{chr(10).join(items)}
  </channel>
</rss>
"""
pathlib.Path(a.out).write_text(xml)
print(xml)
