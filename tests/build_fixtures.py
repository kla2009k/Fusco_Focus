"""Build synthetic academic PDFs for Fusco Note persistence and rendering tests.

Generated with Chromium print-to-PDF (Playwright), using realistic Thai/English
content and vector diagrams. No personal or copyrighted source material.
"""
from pathlib import Path
from playwright.sync_api import sync_playwright
import fitz

ROOT = Path("artifacts")
OUT = ROOT / "inputs"
OUT.mkdir(parents=True, exist_ok=True)

CSS = r"""
@page { size: A4; margin: 0; }
* { box-sizing: border-box; }
html, body { margin: 0; padding: 0; background: #eef2f0; }
body { font-family: Tahoma, "Noto Sans Thai", Arial, sans-serif; color: #173d37; }
.page { width: 210mm; height: 297mm; padding: 16mm 17mm 15mm; background: #fffef9; position: relative; break-after: page; page-break-after: always; overflow: hidden; }
.page:last-child { break-after: auto; page-break-after: auto; }
.kicker { color:#177262; font-size: 10pt; letter-spacing: 1.7px; text-transform: uppercase; font-weight: 700; border-bottom: 1.5px solid #b9d8ce; padding-bottom: 4mm; }
h1 { font-size: 27pt; margin: 8mm 0 3mm; line-height: 1.15; color: #103e35; }
h2 { font-size: 17pt; margin: 6mm 0 3mm; color:#1b6655; }
h3 { font-size: 12pt; margin: 4mm 0 2mm; color:#256c5a; }
p, li { font-size: 11.5pt; line-height: 1.48; }
.small { font-size: 9pt; color:#5b756e; }
.grid { display:grid; grid-template-columns: 1fr 1fr; gap: 6mm; }
.card { border:1px solid #c7dfd7; border-radius: 4mm; background:#f4faf6; padding: 5mm; }
.formula { font-family: Georgia, serif; font-size: 22pt; background:#eff8d9; border-left: 4px solid #70a936; padding: 5mm 6mm; margin: 5mm 0; color:#1e4d35; }
.note { border:1px solid #f2c48e; background:#fff7e9; border-radius: 3mm; padding: 4mm; }
table { width:100%; border-collapse:collapse; margin-top:4mm; font-size:10.5pt; }
th,td { border:1px solid #c9ddd5; padding: 2.5mm; text-align:left; vertical-align:top; }
th { background:#dff1e9; color:#174e43; }
.diagram { width:100%; border:1px solid #d1e5dd; border-radius:3mm; background:#fbfffd; margin: 4mm 0; }
.footer { position:absolute; bottom:7mm; left:17mm; right:17mm; border-top:1px solid #c5dcd4; padding-top:2.5mm; display:flex; justify-content:space-between; color:#66837a; font-size:8.5pt; }
.badge { display:inline-block; border-radius:99px; padding:1.5mm 3mm; background:#dff2bf; color:#1b5d42; font-weight:700; font-size:9pt; }
blockquote { margin: 4mm 0; padding:4mm 5mm; border-left:4px solid #e18b62; background:#fff5ee; font-size:12pt; }
"""

def svg(kind: str, label: str) -> str:
    if kind == "motion":
        return f'''<svg class="diagram" viewBox="0 0 900 260" role="img" aria-label="{label}">
        <defs><marker id="a" markerWidth="8" markerHeight="8" refX="6" refY="3" orient="auto"><path d="M0,0 L7,3 L0,6Z" fill="#197563"/></marker></defs>
        <line x1="80" y1="205" x2="820" y2="205" stroke="#506f67" stroke-width="3"/>
        <line x1="120" y1="190" x2="690" y2="80" stroke="#197563" stroke-width="7" marker-end="url(#a)"/>
        <circle cx="120" cy="190" r="18" fill="#e89a67"/><circle cx="690" cy="80" r="18" fill="#73b45b"/>
        <text x="100" y="238" font-size="24" fill="#244e45">จุดเริ่มต้น t₀</text><text x="650" y="55" font-size="24" fill="#244e45">ตำแหน่ง r(t)</text>
        <text x="380" y="145" font-size="27" fill="#197563">เวกเตอร์ความเร็ว v</text></svg>'''
    if kind == "wave":
        return f'''<svg class="diagram" viewBox="0 0 900 260" role="img" aria-label="{label}">
        <line x1="70" y1="130" x2="830" y2="130" stroke="#506f67" stroke-width="3"/>
        <path d="M70 130 C130 30 190 30 250 130 S370 230 430 130 S550 30 610 130 S730 230 790 130" fill="none" stroke="#197563" stroke-width="7"/>
        <line x1="110" y1="60" x2="250" y2="60" stroke="#e18b62" stroke-width="4"/><text x="155" y="48" font-size="23" fill="#a25e3e">λ (wavelength)</text>
        <text x="390" y="250" font-size="25" fill="#244e45">การสั่นแบบฮาร์มอนิก</text></svg>'''
    if kind == "field":
        return f'''<svg class="diagram" viewBox="0 0 900 270" role="img" aria-label="{label}">
        <circle cx="250" cy="135" r="42" fill="#e18b62"/><text x="239" y="145" font-size="30" fill="#fff">+q</text>
        <circle cx="650" cy="135" r="42" fill="#729fd1"/><text x="638" y="145" font-size="30" fill="#fff">−q</text>
        <g stroke="#197563" stroke-width="3" marker-end="url(#a)"><line x1="310" y1="90" x2="580" y2="90"/><line x1="310" y1="135" x2="580" y2="135"/><line x1="310" y1="180" x2="580" y2="180"/></g>
        <text x="400" y="45" font-size="24" fill="#244e45">เส้นแรงไฟฟ้า E</text></svg>'''
    return f'''<svg class="diagram" viewBox="0 0 900 240" role="img" aria-label="{label}"><rect x="110" y="55" width="680" height="130" rx="18" fill="#eff8d9" stroke="#70a936" stroke-width="4"/><text x="285" y="115" font-size="32" fill="#1e4d35">การวัด → วิเคราะห์ → สรุป</text><text x="320" y="157" font-size="22" fill="#527166">evidence-based learning</text></svg>'''

def physics_html():
    pages = [
        f'''<section class="page"><div class="kicker">General Physics · Lecture 05</div><h1>การเคลื่อนที่แบบสองมิติ<br><span class="small">Two-dimensional motion</span></h1><p>เอกสารฝึกเขียนสำหรับนักเรียน ใช้ทบทวนความสัมพันธ์ระหว่างตำแหน่ง ความเร็ว และความเร่งในแนวแกน x–y</p>{svg("motion", "trajectory diagram")}<div class="formula">r(t) = x(t)i + y(t)j</div><div class="grid"><div class="card"><h3>Key idea</h3><p>แยกการเคลื่อนที่เป็นองค์ประกอบแนวราบและแนวดิ่ง แล้ววิเคราะห์แต่ละแกนอย่างอิสระ</p></div><div class="card"><h3>คำศัพท์</h3><p>ตำแหน่ง <b>position</b> · ความเร็ว <b>velocity</b> · ความเร่ง <b>acceleration</b></p></div></div><div class="note"><b>โจทย์นำ:</b> ลูกบอลถูกโยนด้วยความเร็วต้น 12 m/s ทำมุม 40° กับพื้น จงเขียนองค์ประกอบของความเร็วต้น</div><div class="footer"><span>Fusco synthetic worksheet</span><span>1 / 4</span></div></section>''',
        f'''<section class="page"><div class="kicker">General Physics · Worked Example</div><h1>ตัวอย่าง: การเคลื่อนที่แบบโปรเจกไทล์</h1><p>ละเลยแรงต้านอากาศ และกำหนดให้ g = 9.81 m/s²</p><div class="formula">v₀x = v₀ cos θ &nbsp;&nbsp;&nbsp; v₀y = v₀ sin θ</div>{svg("motion", "projectile motion")}<table><tr><th>ปริมาณ</th><th>แนวแกน x</th><th>แนวแกน y</th></tr><tr><td>ความเร็วต้น</td><td>v₀ cos θ</td><td>v₀ sin θ</td></tr><tr><td>ความเร่ง</td><td>0</td><td>−g</td></tr><tr><td>ตำแหน่งเมื่อเวลา t</td><td>x₀ + v₀xt</td><td>y₀ + v₀yt − ½gt²</td></tr></table><h2>ตรวจความเข้าใจ</h2><ol><li>ที่จุดสูงสุด ความเร็วองค์ประกอบใดเป็นศูนย์?</li><li>ถ้าเพิ่มมุมยิง โดย v₀ คงที่ ระยะทางแนวราบเปลี่ยนอย่างไร?</li></ol><div class="footer"><span>เขียนคำตอบใต้แต่ละข้อ</span><span>2 / 4</span></div></section>''',
        f'''<section class="page"><div class="kicker">General Physics · Waves</div><h1>คลื่นและการสั่น</h1><p>คลื่นถ่ายโอนพลังงานโดยไม่จำเป็นต้องถ่ายโอนสสารทั้งหมดไปพร้อมกัน</p>{svg("wave", "harmonic wave diagram")}<div class="grid"><div class="card"><h3>สมการคลื่น</h3><div class="formula">y(x,t) = A sin(kx − ωt + φ)</div><p>แอมพลิจูด A · เลขคลื่น k · ความถี่เชิงมุม ω</p></div><div class="card"><h3>ความสัมพันธ์สำคัญ</h3><div class="formula">v = fλ</div><p>อัตราเร็วคลื่นเท่ากับความถี่คูณความยาวคลื่น</p></div></div><blockquote>ลองวาดคลื่นที่มีแอมพลิจูดเพิ่มขึ้น 2 เท่า แล้วอธิบายว่าพลังงานเปลี่ยนอย่างไร</blockquote><p class="small">คำตอบตัวอย่างไม่ถูกแสดง เพื่อให้ผู้เรียนทดลองอธิบายด้วยภาษาของตนเอง</p><div class="footer"><span>Lecture 05 · Waves</span><span>3 / 4</span></div></section>''',
        f'''<section class="page"><div class="kicker">General Physics · Electric field</div><h1>สนามไฟฟ้าและการวัด</h1><p>สนามไฟฟ้าเป็นปริมาณเวกเตอร์ที่บอกแรงต่อประจุทดสอบหนึ่งหน่วย</p>{svg("field", "electric field diagram")}<div class="formula">E = F / q &nbsp;&nbsp;&nbsp; |E| = k|Q| / r²</div><h2>กิจกรรมท้ายใบงาน</h2><ol><li>วาดทิศของสนามไฟฟ้ารอบประจุบวกและประจุลบ</li><li>อธิบายความแตกต่างระหว่างสนามไฟฟ้าและแรงไฟฟ้า</li><li>เขียนหน่วย SI ของ E และตรวจสอบมิติของสมการ</li></ol><div class="note"><b>พื้นที่ Feedback จากครู:</b><br><br>........................................................................................................<br><br>........................................................................................................</div><div class="footer"><span>Physics · mixed Thai/English test document</span><span>4 / 4</span></div></section>'''
    ]
    return "<html><head><meta charset='utf-8'><style>"+CSS+"</style></head><body>"+"".join(pages)+"</body></html>"

def large_html():
    pages=[]
    for n in range(1,101):
        topic=["Differential Equations","Linear Algebra","Numerical Methods","Engineering Mathematics"][((n-1)//25)%4]
        section = "Methods" if n % 4 == 0 else "Theory" if n % 4 == 1 else "Worked Example" if n % 4 == 2 else "Practice"
        diag = svg(["motion","wave","field","summary"][n%4], f"diagram page {n}")
        rows = ''.join(f'<tr><td>{i}</td><td>Sample variable x<sub>{i}</sub></td><td>{(n*i)%17 + 3:.2f}</td></tr>' for i in range(1,4))
        pages.append(f'''<section class="page"><div class="kicker">Engineering Mathematics · {topic} · {section}</div><h1>{topic}</h1><p class="small">Lecture 05 · สังเคราะห์เพื่อทดสอบการเรนเดอร์เอกสารขนาดใหญ่ · หน้า {n} จาก 100</p><h2>Concept {((n-1)%8)+1}: structured reasoning</h2><p>หน้านี้จำลองเอกสารเรียนที่มีข้อความภาษาไทยและ English terminology, ตารางค่าทดลอง และภาพประกอบสำหรับการเขียนคำอธิบายลงบน PDF</p>{diag}<div class="grid"><div class="card"><h3>สมมติฐาน</h3><p>กำหนดให้ข้อมูลมีความต่อเนื่อง และค่าความคลาดเคลื่อนอยู่ในช่วงที่ยอมรับได้</p><div class="formula">f(x) = a₀ + a₁x + a₂x²</div></div><div class="card"><h3>Observation</h3><table><tr><th>i</th><th>ตัวแปร</th><th>ค่า</th></tr>{rows}</table></div></div><h2>Reflection prompt</h2><p>อธิบายขั้นตอนที่สำคัญที่สุดด้วยลายมือของคุณเอง และวงบริเวณที่ต้องการถามครูเพิ่มเติม</p><div class="note">พื้นที่ annotation: .............................................................................................................................<br><br>.....................................................................................................................................................</div><div class="footer"><span>Fusco large academic fixture · no external source</span><span>{n} / 100</span></div></section>''')
    return "<html><head><meta charset='utf-8'><style>"+CSS+"</style></head><body>"+"".join(pages)+"</body></html>"

def build(browser, html, path):
    page = browser.new_page(viewport={"width": 1280, "height": 900})
    page.set_content(html, wait_until="load")
    page.pdf(path=str(path), format="A4", print_background=True, prefer_css_page_size=True)
    page.close()

with sync_playwright() as pw:
    browser = pw.chromium.launch(headless=True)
    build(browser, physics_html(), OUT/"Physics.pdf")
    build(browser, large_html(), OUT/"Large.pdf")
    browser.close()

for name, count in [("Physics.pdf",4),("Large.pdf",100)]:
    path=OUT/name
    with fitz.open(path) as doc:
        assert len(doc)==count, (name,len(doc))
        text="\n".join(page.get_text() for page in doc)
        assert "Engineering" in text or "Physics" in text
        assert "การ" in text
        assert len(text)>count*150
    print(f"PASS {name}: {count} pages, {path.stat().st_size} bytes")
