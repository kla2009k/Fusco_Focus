# Fusco Focus

**อยู่กับบทเรียน อยู่ด้วยกันมากขึ้น.**

เว็บห้องเรียนภาษาไทยสำหรับครูและนักเรียน: สแกนเข้าห้อง แจกใบงาน เขียน ส่งงาน และดูสถานะหน้าเรียนจากแดชบอร์ดครู

## เปิดใช้งานบนเครื่อง

ต้องมี Python 3.11 ขึ้นไป (ทดสอบด้วย Python 3.14.3)

```powershell
cd Projects/FuscoFocus
python -m venv .venv
.venv/Scripts/python.exe -m pip install -r requirements.txt
.venv/Scripts/python.exe run.py
```

เปิด **http://127.0.0.1:8091** เลือกบทบาทได้ในหน้าแรก

macOS/Linux: ใช้ `.venv/bin/python` แทน `.venv/Scripts/python.exe`

## สำหรับครู

1. เลือก **สำหรับครู** ใส่ชื่อและชื่อห้องเรียน แล้วกด **สร้างห้องเรียน**
2. เก็บ **กุญแจครู** ที่แสดงครั้งเดียวไว้เป็นส่วนตัว ใช้กลับเข้าห้องจากอุปกรณ์อื่น ห้ามแชร์ให้นักเรียน
3. กด **เชิญนักเรียน** เพื่อเปิด QR หรือคัดลอกลิงก์ `/join/รหัสห้อง` รหัส 6 ตัวเปิดได้เฉพาะฝั่งนักเรียน
4. กด **สร้างใบงาน** ใส่ชื่อ โจทย์ และรูปประกอบ (PNG/JPEG/WebP ไม่เกิน 1 MB) ใบงานจะปรากฏฝั่งนักเรียน
5. ดูการ์ดนักเรียน: หน้าที่เปิดใน Fusco Focus, สถานะหน้าเรียน, เวลาที่อัปเดตล่าสุด, จำนวนงานที่ส่ง และคำขอความช่วยเหลือ
6. เมื่อหน้าเรียนถูกซ่อนเกิน 10 วินาที จะมีการ์ดเตือน ข้อความแจ้งเตือนในเว็บ และบันทึกความเคลื่อนไหว
7. กด **ดูงาน** เลือกใบงาน อ่านคำตอบและลายมือ แล้วให้ความคิดเห็น/คะแนน 0–10 เมื่องานถูกส่งแล้ว
8. เปิด **ประวัติการออกจากหน้า** เพื่ออ่านเหตุผลของนักเรียน หรือ **ส่งออกประวัติ** เป็น CSV (เวลาใน CSV เป็น UTC)
9. กด **จบคาบเรียน** เพื่อหยุดติดตามและปิดการแก้ไข/ส่งงาน ยังตรวจงานและดูประวัติได้ ไม่สามารถเปิดคาบเดิมอีกครั้ง ให้สร้างห้องใหม่สำหรับคาบถัดไป

## สำหรับนักเรียน

1. สแกน QR หรือใส่รหัสห้อง ใส่ชื่อพร้อมเลขที่ และรับทราบข้อมูลสถานะที่จะส่งให้ครู
2. เลือกใบงาน พิมพ์คำตอบหรือวาดบนพื้นที่เขียน ใช้ปากกา 4 สี ปรับความหนา ยางลบลบทั้งเส้น ย้อนกลับ และล้างกระดาษได้
3. ระบบบันทึกหลังหยุดแก้ไขประมาณ 0.8 วินาที มีข้อความบอกเมื่อบันทึกสำเร็จ ฉบับร่างที่ยังส่งไม่สำเร็จสำรองในเบราว์เซอร์ของอุปกรณ์นั้น
4. กด **ส่งงานให้ครู** เมื่อตรวจคำตอบแล้ว ส่งแล้วแก้ไขไม่ได้ รออ่านคะแนนและความคิดเห็นใต้ใบงาน
5. กด **ขอให้ครูช่วย** เพื่อให้ครูเห็นคำขอ หรือกดอีกครั้งเพื่อยกเลิก
6. หากออกจากหน้าเรียน ให้ระบุเหตุผลใน **บันทึกระหว่างคาบ** ได้ แก้ไขเหตุผลภายหลังได้ และครูจะเห็นข้อความนั้น
7. ใช้เครื่องคิดเลขในแอปได้ หรือฝึกคิดเลข 5 ข้อ คะแนนฝึกเป็นคะแนนบนเครื่อง ไม่ใช่งานส่งครู ครูเห็นชื่อเครื่องมือที่เปิด

ชื่อเป็นชื่อที่ผู้ใช้กรอกเอง ยังไม่ได้ผูกบัญชีโรงเรียน ใช้หนึ่งแท็บสำหรับนักเรียนหนึ่งคนต่อห้อง/เบราว์เซอร์ หากจะลองนักเรียนหลายคน ให้ใช้เบราว์เซอร์หรือโปรไฟล์แยกกัน ครูและนักเรียนสามารถใช้คนละแท็บในเบราว์เซอร์เดียวกันได้เพราะแยก session ตามบทบาท

## หลักการตรวจสถานะ

- `visibilitychange` ส่งสถานะผ่าน `sendBeacon` เมื่อหน้าเรียนถูกซ่อน และส่งเมื่อกลับมาแสดงอีกครั้ง
- `pagehide` พยายามส่งสถานะสุดท้ายเมื่อออกจากหน้า ส่วน heartbeat ส่งทุก 5 วินาที
- ครูดึงสถานะใหม่ทุก 2 วินาที การแจ้งเตือนอยู่ในแดชบอร์ดเว็บ ไม่ใช่ push notification ขณะปิดหน้าครู
- หน้าเรียนถูกซ่อนนาน 10 วินาทีจึงแจ้งเตือน แต่ประวัติบันทึกการเปลี่ยนสถานะสั้น ๆ ด้วย
- หากไม่ได้รับ heartbeat เกิน 25 วินาที แสดง **ขาดการเชื่อมต่อ** และหยุดนับเวลาซ่อนที่ขอบเขตนั้น ไม่อนุมานว่าเล่นเกมหรือออกจากหน้าตลอดช่วงที่หายไป
- เวลาจากเซิร์ฟเวอร์และหมายเลขลำดับช่วยไม่ให้ข้อความล่าช้า/ส่งซ้ำย้อนสถานะใหม่กว่า
- จบคาบแล้ว backend ไม่รับการเปลี่ยนสถานะเพิ่มเติม

เว็บไม่รู้ว่าเปิดเกมหรือแอปอะไรภายนอก และไม่รู้ว่าผู้เรียนใช้เครื่องอื่นอยู่หรือไม่ หน้าเว็บที่แสดงอยู่ไม่ได้แปลว่าผู้เรียนตั้งใจเรียน การปิดแอปกะทันหัน การพักแท็บของระบบ และเน็ตหลุดอาจทำให้ส่งเหตุการณ์ไม่ทัน นี่เป็นข้อมูลเพื่อสนทนา ไม่ใช่หลักฐานวินัยที่ป้องกันการดัดแปลงได้

## QR ข้ามอุปกรณ์

QR ที่มี `127.0.0.1` ใช้ได้เฉพาะเครื่องที่เปิดเซิร์ฟเวอร์ หากทดลองใน Wi-Fi เดียวกัน:

```powershell
$env:HOST = '0.0.0.0'
$env:PUBLIC_URL = 'http://YOUR-LAN-IP:8091'
.venv/Scripts/python.exe run.py
```

เปิดเว็บผ่าน `http://YOUR-LAN-IP:8091` ตั้งแต่แรก และให้เครื่องนักเรียนเข้าถึงพอร์ตนี้ได้ ใช้ HTTPS เมื่อเผยแพร่สาธารณะ

## เตรียมขึ้น GitHub / Render

Repository: [kla2009k/Fusco_Focus](https://github.com/kla2009k/Fusco_Focus)

สถานะและขั้นตอนเผยแพร่จริงดูใน [DEPLOYMENT.md](DEPLOYMENT.md)

- อัปโหลดเนื้อหาโฟลเดอร์นี้เป็น root ของ repository โดยไม่อัปโหลด `.venv`, `data`, `.env` หรือกุญแจครู
- `render.yaml` ใช้ **Render Free** ตามที่ผู้ใช้เลือก เป็นเดโมที่ใช้ฐานข้อมูลชั่วคราวและไม่มี persistent disk
- Build: `pip install -r requirements.txt`; Start: `python run.py`; Health check: `/api/health`
- ตั้ง `DATABASE_PATH=/tmp/fusco-focus/fusco.db` และ `EPHEMERAL_DEMO=1` เพื่อแสดงข้อความเรื่องข้อมูลชั่วคราวในเว็บ
- Render ให้ `RENDER_EXTERNAL_URL` ซึ่งแอปใช้สร้าง QR และตั้ง secure cookies อัตโนมัติ สำหรับ custom domain ให้กำหนด `PUBLIC_URL` เป็น HTTPS origin ที่ผู้ใช้เปิดจริง
- รองรับเซิร์ฟเวอร์ instance เดียว ไม่รองรับการกระจาย SQLite ข้ามหลาย instance
- GitHub Pages เป็น static hosting จึงรัน backend นี้ไม่ได้ ใช้ GitHub เก็บโค้ดและ Render รันเว็บ
- ฐานข้อมูลบนแผนนี้จะหายเมื่อบริการพัก/restart/redeploy ใช้เพื่อสาธิตและทดลองเท่านั้น ก่อนรับงานจริงให้ย้ายไป persistent storage

## โครงสร้าง

```text
app.py               API, role-scoped sessions, validation, QR, CSV
presence.py          visibility transitions and freshness calculation
store.py             SQLite room transactions
run.py               Waitress server (Windows/Linux)
static/main.js       landing, join, create, teacher recovery
static/teacher.js    classroom dashboard and review
static/student.js    notebook, autosave, presence reporting
static/writing.js    pen, stroke eraser, undo
static/tools.js      calculator and arithmetic practice
static/ui.js         shared UI and API helpers
tests/               backend and real-browser acceptance checks
```

Sessions ใช้ HttpOnly, SameSite=Strict cookies ที่แยก path ครู/นักเรียน กุญแจสุ่มเก็บเป็น SHA-256 digest ในฐานข้อมูล ไม่เก็บ session ใน localStorage ตรวจสิทธิ์ที่ backend ทุก endpoint ที่มีข้อมูลส่วนตัว จำกัดขนาดข้อมูลและจำนวนครั้งของ create/join ใช้ same-origin POST checks, CSP, SQL parameters, HTML escaping และป้องกัน CSV formula injection

## ทดสอบ

```powershell
.venv/Scripts/python.exe -m unittest discover -s tests -v
python tests/browser_flow.py
```

Browser test ต้องมี Playwright และ Chromium: ติดตั้ง `requirements-dev.txt` แล้วรัน `python -m playwright install chromium` หากเครื่องยังไม่มี Browser tests ใช้ฐานข้อมูลชั่วคราวและเบราว์เซอร์ทดสอบแยกจากบัญชีส่วนตัว ภาพตรวจหน้าจออยู่ใน `artifacts/`

## ขอบเขตเวอร์ชันแรก

หนึ่งกระดาษวาดต่อใบงาน ไม่มี PDF หลายหน้า, OCR, ตรวจลายมืออัตโนมัติ, school SSO หรือประวัติหลายคาบในบัญชีเดียว คะแนนเต็ม 10 ตายตัว เป็นฐานสำหรับทดลองห้องเรียน ยังไม่ได้ load-test กับนักเรียนจริงทั้งห้อง; เพดาน 80 คน/20 ใบงานเป็น input limit ไม่ใช่คำรับรอง throughput ฐานข้อมูลเก็บ room state แบบ JSON จึงเหมาะกับ pilot ขนาดเล็ก ก่อนใช้จำนวนมากควรแยกตาราง presence/work และวัดโหลดจริง

ข้อมูลห้องเรียนยังไม่มีหน้าลบ/นโยบายลบอัตโนมัติ ใช้ชื่อสมมติในการสาธิตบนสาธารณะจนกว่าจะเตรียมการจัดการข้อมูลของสถานศึกษา อย่าล้างข้อมูลเบราว์เซอร์จนกว่างานสำรองจะบันทึกสำเร็จ

## เอกสารอ้างอิง

- [MDN: Page Visibility API](https://developer.mozilla.org/en-US/docs/Web/API/Page_Visibility_API)
- [MDN: sendBeacon](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/sendBeacon)
- [Flask: Waitress deployment](https://flask.palletsprojects.com/en/stable/deploying/waitress/)
- [Render: Persistent disks](https://render.com/docs/disks)

ตัวอักษร Noto Sans Thai จาก Google Fonts บรรจุไว้ในโปรเจกต์เพื่อให้เครื่องนักเรียนไม่ต้องเชื่อมต่อบริการฟอนต์ภายนอก ใบอนุญาต SIL Open Font License อยู่ใน `static/fonts/OFL.txt`
