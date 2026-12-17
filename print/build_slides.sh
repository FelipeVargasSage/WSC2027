#!/usr/bin/env bash
# Re-export the presentation slides for the platform.
# Best fidelity: in PowerPoint use File > Export > PDF, then run:
#   bash print/build_slides.sh "Beyond the Discount.pdf" 14
# (14 = number of slides shown before the workshop; the platform's own "How it works" screen replaces the workshop intro slide.)
# A .pptx also works (converted with LibreOffice), but fonts and spacing may shift slightly.
set -euo pipefail
SRC="$1"; N="${2:-14}"; OUT="$(dirname "$0")/../assets/slides"; TMP="$(mktemp -d)"
if [[ "$SRC" == *.pptx ]]; then soffice --headless --convert-to pdf --outdir "$TMP" "$SRC" >/dev/null; SRC="$TMP/$(basename "${SRC%.*}").pdf"; fi
pdftoppm -r 144 -f 1 -l "$N" -jpeg -jpegopt quality=90 "$SRC" "$TMP/p"
python3 - "$TMP" "$OUT" <<'PY'
import sys, glob
from PIL import Image
tmp, out = sys.argv[1], sys.argv[2]
for i, f in enumerate(sorted(glob.glob(tmp + "/p-*.jpg")), 1):
    im = Image.open(f).convert("RGB").resize((1920, 1080), Image.LANCZOS)
    im.save(f"{out}/s{i:02d}.jpg", quality=84, progressive=True)
    im.resize((320, 180)).save(f"{out}/t{i:02d}.jpg", quality=78)
print("slides:", i)
PY
echo "Remember to set SLIDES in assets/js/config.js to $N"
