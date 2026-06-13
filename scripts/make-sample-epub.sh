#!/usr/bin/env bash
# Regenerates the bundled first-run sample EPUB and writes it as a base64 module
# at src/lib/sample-book.ts. Content is Moby-Dick (public domain).
#
# Usage:  bash scripts/make-sample-epub.sh
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
BUILD="$(mktemp -d)"
trap 'rm -rf "$BUILD"' EXIT
mkdir -p "$BUILD/META-INF" "$BUILD/OEBPS"

printf 'application/epub+zip' > "$BUILD/mimetype"

cat > "$BUILD/META-INF/container.xml" <<'XML'
<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>
XML

cat > "$BUILD/OEBPS/content.opf" <<'XML'
<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:identifier id="bookid">urn:uuid:reada-sample-moby-0001</dc:identifier>
    <dc:title>Moby-Dick (Sample)</dc:title>
    <dc:creator>Herman Melville</dc:creator>
    <dc:language>en</dc:language>
    <meta property="dcterms:modified">2026-01-01T00:00:00Z</meta>
  </metadata>
  <manifest>
    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>
    <item id="ch1" href="ch1.xhtml" media-type="application/xhtml+xml"/>
    <item id="ch2" href="ch2.xhtml" media-type="application/xhtml+xml"/>
    <item id="css" href="style.css" media-type="text/css"/>
  </manifest>
  <spine>
    <itemref idref="ch1"/>
    <itemref idref="ch2"/>
  </spine>
</package>
XML

cat > "$BUILD/OEBPS/nav.xhtml" <<'XML'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
<head><title>Contents</title></head>
<body>
  <nav epub:type="toc" id="toc">
    <h1>Contents</h1>
    <ol>
      <li><a href="ch1.xhtml">Chapter 1 — Loomings</a></li>
      <li><a href="ch2.xhtml">Chapter 2 — The Carpet-Bag</a></li>
    </ol>
  </nav>
</body>
</html>
XML

cat > "$BUILD/OEBPS/style.css" <<'CSS'
body { line-height: 1.6; margin: 0; padding: 0; }
h2 { font-size: 1.1em; text-transform: uppercase; letter-spacing: 0.08em; margin: 0 0 1.4em; }
p { margin: 0 0 1em; text-indent: 1.2em; }
p.first { text-indent: 0; }
CSS

cat > "$BUILD/OEBPS/ch1.xhtml" <<'XML'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>Loomings</title><link rel="stylesheet" type="text/css" href="style.css"/></head>
<body>
  <h2>Chapter 1 · Loomings</h2>
  <p class="first">Call me Ishmael. Some years ago—never mind how long precisely—having little or no money in my purse, and nothing particular to interest me on shore, I thought I would sail about a little and see the watery part of the world. It is a way I have of driving off the spleen and regulating the circulation.</p>
  <p>Whenever I find myself growing grim about the mouth; whenever it is a damp, drizzly November in my soul; whenever I find myself involuntarily pausing before coffin warehouses, and bringing up the rear of every funeral I meet; and especially whenever my hypos get such an upper hand of me, that it requires a strong moral principle to prevent me from deliberately stepping into the street, and methodically knocking people's hats off—then, I account it high time to get to sea as soon as I can.</p>
  <p>This is my substitute for pistol and ball. With a philosophical flourish Cato throws himself upon his sword; I quietly take to the ship. There is nothing surprising in this. If they but knew it, almost all men in their degree, some time or other, cherish very nearly the same feelings towards the ocean with me.</p>
  <p>There now is your insular city of the Manhattoes, belted round by wharves as Indian isles by coral reefs—commerce surrounds it with her surf. Right and left, the streets take you waterward. Its extreme downtown is the battery, where that noble mole is washed by waves, and cooled by breezes, which a few hours previous were out of sight of land. Look at the crowds of water-gazers there.</p>
  <p>Circumambulate the city of a dreamy Sabbath afternoon. Go from Corlears Hook to Coenties Slip, and from thence, by Whitehall, northward. What do you see?—Posted like silent sentinels all around the town, stand thousands upon thousands of mortal men fixed in ocean reveries. Some leaning against the spiles; some seated upon the pier-heads; some looking over the bulwarks of ships from China; some high aloft in the rigging, as if striving to get a still better seaward peep.</p>
</body>
</html>
XML

cat > "$BUILD/OEBPS/ch2.xhtml" <<'XML'
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml">
<head><title>The Carpet-Bag</title><link rel="stylesheet" type="text/css" href="style.css"/></head>
<body>
  <h2>Chapter 2 · The Carpet-Bag</h2>
  <p class="first">I stuffed a shirt or two into my old carpet-bag, tucked it under my arm, and started for Cape Horn and the Pacific. Quitting the good city of old Manhatto, I duly arrived in New Bedford. It was a Saturday night in December. Much was I disappointed upon learning that the little packet for Nantucket had already sailed, and that no way of reaching that place would offer, till the following Monday.</p>
  <p>As most young candidates for the pains and penalties of whaling stop at this same New Bedford, thence to embark on their voyage, it may as well be related that I, for one, had no idea of so doing. For my mind was made up to sail in no other than a Nantucket craft, because there was a fine, boisterous something about everything connected with that famous old island, which amazingly pleased me.</p>
  <p>Now having a night, a day, and still another night following before me in New Bedford, ere I could embark for my destined port, it became a matter of concernment where I was to eat and sleep meanwhile. It was a very dubious-looking, nay, a very dark and dismal night, bitingly cold and cheerless. I knew no one in the place.</p>
  <p>With anxious grapnels I had sounded my pocket, and only brought up a few pieces of silver,—So, wherever you go, Ishmael, said I to myself, as I stood in the middle of a dreary street shouldering my bag, and comparing the gloom towards the north with the darkness towards the south—wherever in your wisdom you may conclude to lodge for the night, be sure to inquire the price, and don't be too particular.</p>
</body>
</html>
XML

cd "$BUILD"
zip -X -0 sample.epub mimetype >/dev/null
zip -X -9 -r -D sample.epub META-INF OEBPS >/dev/null

B64="$(base64 -i sample.epub | tr -d '\n')"
{
  printf '// AUTO-GENERATED by scripts/make-sample-epub.sh. A tiny valid EPUB\n'
  printf '// (Moby-Dick, public domain) bundled as the first-run sample.\n'
  printf '// Decoded and written to disk on first launch — see src/lib/storage.ts.\n\n'
  printf 'export const SAMPLE_BOOK = {\n'
  printf "  id: 'sample-moby',\n"
  printf "  title: 'Moby-Dick',\n"
  printf "  author: 'Herman Melville',\n"
  printf "  genre: 'Classics',\n"
  printf '} as const;\n\n'
  printf 'export const SAMPLE_EPUB_BASE64 =\n'
  printf "  '%s';\n" "$B64"
} > "$ROOT/src/lib/sample-book.ts"

echo "Wrote $ROOT/src/lib/sample-book.ts ($(wc -c < "$BUILD/sample.epub") byte epub)"
