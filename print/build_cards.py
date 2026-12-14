"""Builds the print-ready card PDF (case cards A6 + leader cards poker size)
with 3 mm bleed and crop marks on Letter sheets, plus the NFC/QR URL list.
Usage: python3 print/build_cards.py   (run from the repo root)"""
import io, csv, html, asyncio, pathlib
import qrcode, qrcode.image.svg
from pypdf import PdfWriter, PdfReader
from playwright.async_api import async_playwright

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "print" / "out"; OUT.mkdir(parents=True, exist_ok=True)
BASE = "https://felipevargassage.github.io/WSC2027/"

TABLES = [(1, "S1", "A2"), (2, "S2", "A1"), (3, "S1", "A1"), (4, "S2", "A2"), (5, "S2", "A1"), (6, "S1", "A2"),
          (7, "S2", "A2"), (8, "S1", "A1"), (9, "S1", "A2"), (10, "S2", "A1"), (11, "S2", "A2"), (12, "S1", "A1")]

CASES = {
  "S1": dict(brand="Sage", title="The Budget Wall", org="Kervan University and peer institutions", where="Turkey (several cities)",
    resource="Sage Journals - Premier", value="Regional base in 2024: 45 subscribing institutions, about GBP 620k",
    problem="Mid-sized universities that never subscribed to Premier, or cancelled it, show steady turnaways. The library is firm: there is no budget for anything new this year.",
    question="What would you do next to move this opportunity forward without relying on additional discounting?"),
  "S2": dict(brand="Sage", title="The $80,000 Renewal at Risk", org="Universidad del Istmo Central", where="Central America",
    resource="Mary Ann Liebert journals (30 titles)", value="US$80,000 a year renewal at risk",
    problem="Mid-year, acquisitions calls to say they plan to cancel for 2027: just over 600 item requests, a cost per use near US$130 versus US$5 to 10 for other large packages.",
    question="You have a virtual meeting with acquisitions and the library director. What would you prepare, and what would you propose?"),
}
# Adam Matthew cases: add here when they arrive, e.g. CASES["A1"] = dict(brand="AM", ...)

def qr_svg(url):
    img = qrcode.make(url, image_factory=qrcode.image.svg.SvgPathImage, box_size=10, border=1,
                      error_correction=qrcode.constants.ERROR_CORRECT_M)
    s = img.to_string(encoding="unicode")
    return s[s.index("<svg"):].replace('fill="#000000"', 'fill="#001A69"')

FONTS = f"""
@font-face {{ font-family: "Sage Peak"; src: url("{(ROOT/'assets/fonts/SagePeak-Bold.otf').as_uri()}"); font-weight: 700; }}
@font-face {{ font-family: "Sage Peak"; src: url("{(ROOT/'assets/fonts/SagePeak-Medium.otf').as_uri()}"); font-weight: 500; }}
@font-face {{ font-family: "Open Sans"; src: url("{(ROOT/'assets/fonts/OpenSans-Regular.ttf').as_uri()}"); font-weight: 400; }}
@font-face {{ font-family: "Open Sans"; src: url("{(ROOT/'assets/fonts/OpenSans-SemiBold.ttf').as_uri()}"); font-weight: 600; }}
@font-face {{ font-family: "Open Sans"; src: url("{(ROOT/'assets/fonts/OpenSans-Bold.ttf').as_uri()}"); font-weight: 700; }}
"""
LOGO_W = (ROOT / "assets/img/sage-logo-white.svg").as_uri()
LOGO_N = (ROOT / "assets/img/sage-logo-navy.svg").as_uri()
S_W = (ROOT / "assets/img/sage-s-white.svg").as_uri()
AM = (ROOT / "assets/img/am-logo.svg").as_uri()
CO_W = (ROOT / "assets/img/sage-am-white.svg").as_uri()
MAROON, CRIMSON, WORDS_INK, AMY, AMO = "#58002A", "#C80046", "#811840", "#FFBE16", "#FFA316"
AM_WORDS = ["Arts and Humanities", "Social Sciences", "Women's Studies", "North America", "Europe", "Global History", "Media", "Twentieth Century"]
AM_LEADERS = {2, 5, 8, 11}  # middle column of each sheet row: backs line up whichever way the printer flips

def am_band(top_x, bot_x, w_mm, h_mm):
    """AM angled crimson band with subject words, filling a section h_mm tall from top to bottom
    (as in AM proposals and decks). top_x / bot_x: left edge of the band in % of the width."""
    n = len(AM_WORDS); line_mm = h_mm / (n + 0.15)
    fs = line_mm / 0.3528
    step = (bot_x - top_x) / 100 * w_mm * line_mm / h_mm
    words = "".join(f'<div style="white-space:nowrap;height:{line_mm:.2f}mm;margin-left:{i * step:.2f}mm">{w}</div>' for i, w in enumerate(AM_WORDS))
    return f'''<div style="position:absolute;left:0;top:0;width:{w_mm}mm;height:{h_mm}mm;background:{CRIMSON};clip-path:polygon({top_x}% 0,100% 0,100% 100%,{bot_x}% 100%)">
      <div style="position:absolute;left:{top_x + 3}%;top:0;font-family:'Sage Peak';font-weight:700;font-size:{fs:.1f}pt;line-height:1;color:{WORDS_INK}">{words}</div></div>'''

TAG = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 1670 290' preserveAspectRatio='none'%3E%3Cpath d='M4 40Q835 -40 1666 40V288Q835 182 4 288Z'/%3E%3C/svg%3E\")"

CSS = FONTS + f"""
* {{ box-sizing: border-box; margin: 0; padding: 0; }}
body {{ font-family: "Open Sans", Arial, sans-serif; color: #0B1220; -webkit-print-color-adjust: exact; print-color-adjust: exact; }}
.sheet {{ position: relative; overflow: hidden; page-break-after: always; }}
.slot {{ position: absolute; }}
.card {{ position: absolute; overflow: hidden; }}
.crop {{ position: absolute; background: #000; }}
.tag {{ display: inline-block; padding: .4em 1.2em .6em; font-family: "Sage Peak"; font-weight: 500; color: #001A69; line-height: 1.1;
  -webkit-mask: {TAG} 0 0 / 100% 100% no-repeat; mask: {TAG} 0 0 / 100% 100% no-repeat; }}
.hl {{ display: inline-block; padding: 0 .25em .08em; background: #08C9C4; color: #001A69;
  clip-path: polygon(0 10%, 25% 4%, 50% 1%, 75% 0, 100% 2%, 100% 90%, 75% 89%, 50% 91%, 25% 95%, 0 100%); }}
.nfc {{ border: 0.5mm dashed #8FA6D6; border-radius: 50%; display: flex; align-items: center; justify-content: center; flex-direction: column;
  font-size: 6pt; font-weight: 700; color: #8FA6D6; letter-spacing: .08em; text-align: center; line-height: 1.2; }}
.qr svg {{ width: 100%; height: 100%; display: block; }}
"""

BLEED = 3.0

def sheet(page_w, page_h, cw, ch, cols, rows, cards, gap=1.0, L=5, t=0.25):
    """Cards gang-run with bleed; crop marks only in the page margins, on every trim line."""
    pw, ph = cw + 2 * BLEED, ch + 2 * BLEED
    gw = cols * pw + (cols - 1) * gap; gh = rows * ph + (rows - 1) * gap
    ox = (page_w - gw) / 2; oy = (page_h - gh) / 2
    out, xs, ys = [], set(), set()
    for i, inner in enumerate(cards):
        c, r = i % cols, i // cols
        x = ox + c * (pw + gap); y = oy + r * (ph + gap)
        out.append(f'<div class="card" style="left:{x}mm;top:{y}mm;width:{pw}mm;height:{ph}mm">{inner}</div>')
        xs.update([round(x + BLEED, 3), round(x + BLEED + cw, 3)]); ys.update([round(y + BLEED, 3), round(y + BLEED + ch, 3)])
    top, bot, lef, rig = oy, oy + gh, ox, ox + gw
    for X in xs:
        out.append(f'<div class="crop" style="left:{X - t/2}mm;top:{top - 2 - L}mm;width:{t}mm;height:{L}mm"></div>')
        out.append(f'<div class="crop" style="left:{X - t/2}mm;top:{bot + 2}mm;width:{t}mm;height:{L}mm"></div>')
    for Y in ys:
        out.append(f'<div class="crop" style="left:{lef - 2 - L}mm;top:{Y - t/2}mm;width:{L}mm;height:{t}mm"></div>')
        out.append(f'<div class="crop" style="left:{rig + 2}mm;top:{Y - t/2}mm;width:{L}mm;height:{t}mm"></div>')
    return f'<div class="sheet" style="width:{page_w}mm;height:{page_h}mm">{"".join(out)}</div>'

E = html.escape

def case_front(t, cid):
    c = CASES[cid]; am = c["brand"] == "AM"; b = BLEED
    url = f"{BASE}?c={t}{'A' if am else 'S'}"
    band = MAROON if am else "#001A69"
    logo = f'<img src="{AM}" style="height:7mm">' if am else f'<img src="{LOGO_W}" style="height:6.2mm">'
    tagc = AMY if am else "#348AF7"
    kv = "".join(f'<div style="font-weight:700;color:#001A69">{k}</div><div>{E(v)}</div>' for k, v in
                 [("Customer", c["org"]), ("Where", c["where"]), ("Resource", c["resource"]), ("At stake", c["value"])]).replace("color:#001A69", "color:" + (MAROON if am else "#001A69"))
    return f"""<div style="position:absolute;inset:0;background:#fff"></div>
    <div style="position:absolute;left:0;right:0;top:0;height:{b+21}mm;background:{band}"></div>
    <div style="position:absolute;left:{b+7}mm;top:{b+7}mm">{logo}</div>
    <div style="position:absolute;right:{b+7}mm;top:{b+6}mm;font-family:'Sage Peak';font-weight:700;font-size:9pt;color:{AMY if am else '#D9EEFF'};text-align:right;line-height:1.05">TABLE<br><span style="font-size:20pt">{t}</span></div>
    <div style="position:absolute;left:{b+7}mm;right:{b+7}mm;top:{b+25}mm">
      <span class="tag" style="font-size:7pt;background:{tagc}">{'Adam Matthew' if am else 'Sage'} case</span>
      <div style="font-family:'Sage Peak';font-weight:700;font-size:17pt;line-height:1.05;color:{MAROON if am else '#001A69'};margin:2.4mm 0 3mm">{E(c['title'])}</div>
      <div style="display:grid;grid-template-columns:15mm 1fr;gap:.8mm 2mm;font-size:7.2pt;line-height:1.3">{kv}</div>
      <div style="font-size:8.4pt;line-height:1.42;margin-top:3.4mm">{E(c['problem'])}</div>
      <div style="background:{'#F6EBD9' if am else '#D9EEFF'};{'border-left:1.2mm solid ' + CRIMSON + ';' if am else ''}padding:2.4mm 3mm;margin-top:2.8mm">
        <div style="font-size:5.6pt;font-weight:700;letter-spacing:.08em;color:#4A5A80">YOUR CHALLENGE</div>
        <div style="font-family:'Sage Peak';font-weight:500;font-size:9pt;line-height:1.28;color:#001A69;margin-top:.8mm">{E(c['question'])}</div></div>
    </div>
    <div style="position:absolute;left:{b+7}mm;right:{b+7}mm;bottom:{b+6}mm;display:flex;align-items:center;gap:4mm">
      <div class="qr" style="width:24mm;height:24mm">{qr_svg(url)}</div>
      <div class="nfc" style="width:25mm;height:25mm">NFC<br>TAG</div>
      <div style="font-size:6.6pt;line-height:1.35;color:#001A69;flex:1"><b>Chosen this case?</b><br>Scan the QR or tap your phone on the NFC tag for more detail.</div>
    </div>"""

def case_back(brand):
    am = brand == "AM"; b = BLEED
    steps = ["Read both case cards on your table.", "Choose the one your table wants to crack.", "One person scans the small leader card.", "Everyone scans the chosen case card."]
    if am:
        W, TOP = 105 + 2 * b, 70 + b
        return f"""<div style="position:absolute;inset:0;background:{MAROON}"></div>
    {am_band(66, 82, W, TOP)}
    <img src="{AM}" style="position:absolute;left:{b+8}mm;top:{b+24}mm;height:17mm">
    <div style="position:absolute;left:0;right:0;top:{TOP}mm;height:0.25mm;background:rgba(255,255,255,.35)"></div>
    <div style="position:absolute;left:{b+8}mm;right:{b+8}mm;top:{TOP + 6}mm;color:#fff">
      <div style="font-family:'Sage Peak';font-weight:500;font-size:7.5pt;color:{AMO}">WSC 2027 - Sales case workshop</div>
      <div style="font-family:'Sage Peak';font-weight:700;font-size:17pt;line-height:1.05;margin-top:1.2mm">Tales from the Field</div>
      <div style="margin-top:4mm;background:{AMY};color:{MAROON};padding:2.4mm 3.5mm;font-family:'Sage Peak';font-weight:700;font-size:9.5pt;line-height:1.2">Keep this card face down until the facilitator says go.</div>
      <ol style="margin-top:4mm;padding-left:4.5mm;font-size:7.4pt;line-height:1.45">{''.join(f'<li style="margin-bottom:.8mm">{s}</li>' for s in steps)}</ol>
    </div>
    <img src="{CO_W}" style="position:absolute;right:{b+8}mm;bottom:{b+7}mm;height:6.4mm">"""
    return f"""<div style="position:absolute;inset:0;background:#001A69"></div>
    <img src="{S_W}" style="position:absolute;right:-14mm;bottom:-18mm;height:95mm;opacity:.07">
    <div style="position:absolute;left:{b+8}mm;right:{b+8}mm;top:{b+9}mm;color:#fff">
      <img src="{LOGO_W}" style="height:6.2mm">
      <div style="font-family:'Sage Peak';font-weight:500;font-size:8pt;margin-top:9mm;color:#D9EEFF">WSC 2027 - Sales case workshop</div>
      <div style="font-family:'Sage Peak';font-weight:700;font-size:25pt;line-height:1;margin-top:2mm">Tales from the <span class="hl">Field</span></div>
      <div style="margin-top:9mm;background:#08C9C4;color:#001A69;padding:3mm 4mm;font-family:'Sage Peak';font-weight:700;font-size:10.5pt;line-height:1.2">Keep this card face down<br>until the facilitator says go.</div>
      <ol style="margin-top:7mm;padding-left:5mm;font-size:7.8pt;line-height:1.5">{''.join(f'<li style="margin-bottom:1.3mm">{s}</li>' for s in steps)}</ol>
    </div>
    <div style="position:absolute;left:{b+8}mm;bottom:{b+8}mm;font-family:'Sage Peak';font-weight:500;font-size:8pt;color:#D9EEFF">Sage case</div>"""

def leader_front(t):
    b = BLEED; url = f"{BASE}?l={t}"; am = t in AM_LEADERS
    head = MAROON if am else "#08C9C4"; ink = AMY if am else "#001A69"
    return f"""<div style="position:absolute;inset:0;background:#fff"></div>
    <div style="position:absolute;left:0;right:0;top:0;height:{b+15}mm;background:{head}"></div>
    <div style="position:absolute;left:{b+5}mm;top:{b+4}mm;font-family:'Sage Peak';font-weight:700;font-size:13pt;color:{'#fff' if am else '#001A69'}">Leader card</div>
    <div style="position:absolute;right:{b+5}mm;top:{b+3}mm;font-family:'Sage Peak';font-weight:700;font-size:7pt;color:{ink};text-align:right;line-height:1">TABLE<br><span style="font-size:15pt">{t}</span></div>
    <div style="position:absolute;left:{b+5}mm;right:{b+5}mm;top:{b+19}mm;font-size:6.6pt;line-height:1.42;color:#0B1220">
      <b style="color:{MAROON if am else '#001A69'};font-family:'Sage Peak';font-size:8.4pt">One person per table.</b><br>Scan this card to become your table's leader. You will write your table's strategy on your phone.</div>
    <div style="position:absolute;left:{b+5}mm;right:{b+5}mm;bottom:{b+5}mm;display:flex;gap:3mm;align-items:center;justify-content:space-between">
      <div class="qr" style="width:22mm;height:22mm">{qr_svg(url)}</div>
      <div class="nfc" style="width:25mm;height:25mm">NFC<br>TAG</div></div>"""

def leader_back(t):
    b = BLEED
    if t in AM_LEADERS:
        W, TOP = 63 + 2 * b, 64 + b
        return f"""<div style="position:absolute;inset:0;background:{MAROON}"></div>
    {am_band(64, 82, W, TOP)}
    <img src="{AM}" style="position:absolute;left:{b+5}mm;top:{b+25}mm;height:11.5mm">
    <div style="position:absolute;left:0;right:0;top:{TOP}mm;height:0.25mm;background:rgba(255,255,255,.35)"></div>
    <div style="position:absolute;left:{b+5}mm;top:{TOP + 4.5}mm"><span class="hl" style="background:{AMY};color:{MAROON};font-family:'Sage Peak';font-weight:700;font-size:13pt">Leader</span></div>
    <img src="{CO_W}" style="position:absolute;right:{b+5}mm;bottom:{b+5.5}mm;height:4.4mm">"""
    return f"""<div style="position:absolute;inset:0;background:#001A69"></div>
    <img src="{S_W}" style="position:absolute;left:50%;top:44%;height:42mm;transform:translate(-50%,-58%);opacity:.95">
    <div style="position:absolute;left:0;right:0;bottom:{b+16}mm;text-align:center"><span class="hl" style="font-family:'Sage Peak';font-weight:700;font-size:15pt">Leader</span></div>
    <div style="position:absolute;left:0;right:0;bottom:{b+6}mm;text-align:center"><img src="{CO_W}" style="height:4.6mm"></div>"""

def build_html():
    pages = []
    # Case cards: A6 105x148 trim, 2 per Letter landscape sheet (279.4 x 215.9). Same brand per sheet so backs line up.
    for brand, key in (("Sage", 1), ("AM", 2)):
        items = [(t, row[key]) for row in TABLES for t in [row[0]] if row[key] in CASES]
        for i in range(0, len(items), 2):
            chunk = items[i:i + 2]
            pages.append(sheet(279.4, 215.9, 105, 148, 2, 1, [case_front(t, c) for t, c in chunk]))
            pages.append(sheet(279.4, 215.9, 105, 148, 2, 1, [case_back(brand) for _ in chunk][::-1]))
    case_html = "".join(pages)
    # Leader cards: poker 63x88 trim, 6 per Letter landscape sheet
    lp = []
    for i in range(0, 12, 6):
        ts = list(range(i + 1, min(i + 7, 13)))
        lp.append(sheet(279.4, 215.9, 63, 88, 3, 2, [leader_front(t) for t in ts]))
        # back side: mirror columns so each back lands behind its front (duplex, flip on long edge)
        # duplex: mirror each row (AM leaders sit in the middle column, so any flip lines up)
        backs = []
        for r in range(0, len(ts), 3): backs += [leader_back(x) for x in ts[r:r + 3][::-1]]
        lp.append(sheet(279.4, 215.9, 63, 88, 3, 2, backs))
    return case_html, "".join(lp)

async def render(html_body, w, h, out):
    doc = f"<!DOCTYPE html><html><head><meta charset='utf-8'><style>{CSS} @page {{ size: {w}mm {h}mm; margin: 0 }}</style></head><body>{html_body}</body></html>"
    tmp = OUT / (out.stem + ".html"); tmp.write_text(doc, encoding="utf-8")
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox", "--allow-file-access-from-files"])
        pg = await b.new_page(); await pg.goto(tmp.as_uri()); await pg.wait_for_timeout(800)
        await pg.pdf(path=str(out), width=f"{w}mm", height=f"{h}mm", print_background=True, prefer_css_page_size=True)
        await b.close()

async def main():
    case_html, leader_html = build_html()
    a = OUT / "_cases.pdf"; l = OUT / "_leaders.pdf"
    await render(case_html, 279.4, 215.9, a)
    await render(leader_html, 279.4, 215.9, l)
    w = PdfWriter()
    for f in (a, l):
        for pg in PdfReader(str(f)).pages: w.add_page(pg)
    with open(OUT / "WSC2027_cartas_impresion.pdf", "wb") as fh: w.write(fh)
    with open(OUT / "WSC2027_URLs_QR_NFC.csv", "w", newline="", encoding="utf-8") as fh:
        cw = csv.writer(fh); cw.writerow(["Card", "Table", "Case", "URL (QR and NFC)"])
        for t, s, am in TABLES:
            cw.writerow([f"Sage case card", t, s, f"{BASE}?c={t}S"])
            cw.writerow([f"Adam Matthew case card", t, am, f"{BASE}?c={t}A"])
            cw.writerow([f"Leader card", t, "", f"{BASE}?l={t}"])
        cw.writerow(["Check-in (projected screen)", "", "", BASE])
    print("ok")

async def preview():
    """Sample sheet showing how the Adam Matthew cards will look (placeholder text)."""
    CASES["A1"] = dict(brand="AM", title="Adam Matthew case (sample)", org="Fictitious University", where="City, Country",
        resource="AM Primary", value="Value at stake", problem="Placeholder text: the Adam Matthew case summary will go here once the case template arrives.",
        question="The key question for the tables will go here.")
    body = sheet(279.4, 215.9, 105, 148, 2, 1, [case_front(2, "A1"), case_back("AM")]) + \
           sheet(279.4, 215.9, 63, 88, 3, 1, [leader_front(2), leader_back(2), leader_back(1)])
    await render(body, 279.4, 215.9, OUT / "WSC2027_preview_AM.pdf")
    del CASES["A1"]

import sys
asyncio.run(preview() if "--preview-am" in sys.argv else main())
