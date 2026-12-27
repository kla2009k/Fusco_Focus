"""Real two-browser acceptance flow. Run from project root."""
import sys
import tempfile
import threading
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from app import create_app
from playwright.sync_api import sync_playwright, expect
from werkzeug.serving import make_server
import logging
import io
from PIL import Image
logging.getLogger('werkzeug').setLevel(logging.ERROR)


def run():
    with tempfile.TemporaryDirectory() as tmp:
        app = create_app({'DATABASE': str(Path(tmp) / 'browser.db'), 'TESTING': True})
        server = make_server('127.0.0.1', 0, app, threaded=True)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        # An explicitly supplied owned deployment can run the same acceptance flow.
        origin = sys.argv[1].rstrip('/') if len(sys.argv)>1 else f'http://127.0.0.1:{server.server_port}'
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(headless=True)
                teacher_context = browser.new_context(viewport={'width': 1440, 'height': 1000})
                student_context = browser.new_context(viewport={'width': 1366, 'height': 1000})
                teacher, student = teacher_context.new_page(), student_context.new_page()
                errors = []
                for page in [teacher, student]:
                    page.on('pageerror', lambda err: errors.append(str(err)))
                teacher.goto(origin)
                teacher.click('#teach')
                expect(teacher.locator('#create-form')).to_be_visible()
                Path('artifacts').mkdir(exist_ok=True)
                teacher.screenshot(path='artifacts/landing.png', full_page=True)
                teacher.get_by_role('button', name='สำหรับครู', exact=True).click()
                teacher.get_by_label('ชื่อครู').fill('ครูเมย์')
                teacher.get_by_label('ชื่อห้องเรียน / วิชา').fill('คณิตศาสตร์ · ม.4/1')
                teacher.get_by_role('button', name='สร้างห้องเรียน', exact=True).click()
                expect(teacher.get_by_role('heading', name='เก็บกุญแจห้องเรียนของคุณ')).to_be_visible()
                teacher.get_by_role('button', name='เก็บแล้ว เริ่มสอนเลย').click()
                code = teacher.url.split('/')[-1]
                teacher.get_by_role('button', name='เปิด QR ห้องเรียน').click()
                expect(teacher.locator('.qr-image')).to_be_visible()
                teacher.locator('.qr-image').screenshot(path='artifacts/room-qr.png')
                expect(teacher.locator('#share-link')).to_have_value(f'{origin}/join/{code}')
                teacher.locator('dialog [data-close]').click()
                student.goto(f'{origin}/join/{code}')
                student.get_by_label('ชื่อที่แสดงในห้อง').fill('ต้นกล้า เลขที่ 12')
                student.get_by_label('รับทราบการแสดงสถานะระหว่างคาบเรียน').check()
                student.get_by_role('button', name='เข้าห้องเรียน', exact=True).click()
                expect(teacher.get_by_text('ต้นกล้า เลขที่ 12', exact=True)).to_be_visible(timeout=10000)
                teacher.get_by_role('button', name='สร้างใบงาน', exact=True).first.click()
                teacher.get_by_label('ชื่อใบงาน').fill('01 · สมการเชิงเส้น')
                teacher.get_by_label('คำชี้แจง / โจทย์').fill('จงหาค่า x จากสมการ 2x + 4 = 12 พร้อมแสดงวิธีทำ')
                fixture = io.BytesIO()
                Image.new('RGB', (800, 480), '#eef3dd').save(fixture, format='PNG')
                teacher.locator('#assignment-file').set_input_files({'name':'worksheet.png','mimeType':'image/png','buffer':fixture.getvalue()})
                teacher.get_by_role('button', name='แจกใบงานให้นักเรียน').click()
                expect(student.get_by_role('button', name='01 · สมการเชิงเส้น', exact=False)).to_be_visible(timeout=10000)
                student.get_by_role('button', name='01 · สมการเชิงเส้น', exact=False).click()
                student.get_by_label('พิมพ์คำตอบของคุณ').fill('2x = 8 ดังนั้น x = 4')
                canvas = student.locator('#ink-canvas')
                canvas.scroll_into_view_if_needed()
                box = canvas.bounding_box()
                student.mouse.move(box['x'] + 80, box['y'] + 60)
                student.mouse.down()
                student.mouse.move(box['x'] + 190, box['y'] + 100, steps=12)
                student.mouse.up()
                student.get_by_role('button', name='ย้อนกลับ', exact=True).click()
                assert not canvas.evaluate('(c)=>c.getContext("2d").getImageData(0,0,800,480).data.some((n,i)=>i%4===3&&n>0)')
                student.get_by_role('button', name='ทำซ้ำ', exact=True).click()
                assert canvas.evaluate('(c)=>c.getContext("2d").getImageData(0,0,800,480).data.some((n,i)=>i%4===3&&n>0)')
                student.get_by_role('button', name='ขยายพื้นที่เขียน', exact=True).click()
                student.get_by_role('button', name='ขยายกระดาษ', exact=True).click()
                expect(student.locator('#zoom-fit')).to_have_text('125%')
                student.get_by_role('button', name='เลื่อนกระดาษ', exact=True).click()
                box = canvas.bounding_box()
                student.mouse.move(box['x']+250, box['y']+120)
                student.mouse.down()
                student.mouse.move(box['x']+80, box['y']+120, steps=10)
                student.mouse.up()
                assert student.locator('.notebook-viewport').evaluate('(e)=>e.scrollLeft') > 0
                student.get_by_role('button', name='พอดีหน้าจอ', exact=True).click()
                student.get_by_role('button', name='เส้นตรง', exact=True).click()
                box = canvas.bounding_box()
                student.mouse.move(box['x']+80, box['y']+120)
                student.mouse.down()
                student.mouse.move(box['x']+230, box['y']+120, steps=10)
                student.mouse.up()
                student.screenshot(path='artifacts/notebook-focus.png')
                student.get_by_role('button', name='ยางลบ', exact=True).click()
                student.mouse.click(box['x']+155, box['y']+120)
                student.get_by_role('button', name='ย้อนกลับ', exact=True).click()
                student.get_by_role('button', name='กลับหน้าห้อง', exact=True).click()
                student.get_by_role('button', name='เพิ่มหน้ากระดาษ', exact=True).click()
                expect(student.locator('#page-position')).to_have_text('2 / 2')
                student.get_by_label('รูปแบบกระดาษ').select_option('lined')
                student.get_by_role('button', name='ไฮไลต์', exact=True).click()
                student.locator('[data-ink-color="#e4b62b"]').click()
                canvas.scroll_into_view_if_needed()
                box = canvas.bounding_box()
                student.mouse.move(box['x'] + 60, box['y'] + 60)
                student.mouse.down()
                student.mouse.move(box['x'] + 180, box['y'] + 60, steps=10)
                student.mouse.up()
                student.get_by_role('button', name='หน้าก่อนหน้า', exact=True).click()
                expect(student.locator('#save-status')).to_have_text('บันทึกแล้ว', timeout=10000)
                saved = student_context.request.get(f'{origin}/api/student/{code}').json()
                saved_work = next(iter(saved['works'].values()))
                assert len(saved_work['pages']) == 2
                assert saved_work['pages'][0]['paper'] == 'worksheet'
                assert saved_work['pages'][0]['strokes'][-1]['tool'] == 'line'
                assert len(saved_work['pages'][0]['strokes'][-1]['points']) == 2
                assert saved_work['pages'][1]['strokes'][0]['tool'] == 'highlight'
                student_context.set_offline(True)
                student.get_by_label('พิมพ์คำตอบของคุณ').fill('2x = 8 ดังนั้น x = 4\nตรวจคำตอบ: 2(4) + 4 = 12')
                expect(student.locator('#save-status')).to_contain_text('ยังไม่บันทึก', timeout=15000)
                student_context.set_offline(False)
                expect(student.locator('#save-status')).to_have_text('บันทึกแล้ว', timeout=15000)
                student.reload()
                expect(student.locator('#page-position')).to_have_text('1 / 2')
                student.get_by_role('button', name='หน้าถัดไป', exact=True).click()
                expect(student.get_by_label('รูปแบบกระดาษ')).to_have_value('lined')
                with student.expect_download() as download:
                    student.get_by_role('button', name='ดาวน์โหลดหน้านี้', exact=True).click()
                download.value.save_as('artifacts/notebook-export.png')
                expect(student.get_by_label('พิมพ์คำตอบของคุณ')).to_have_value('2x = 8 ดังนั้น x = 4\nตรวจคำตอบ: 2(4) + 4 = 12')
                assert student.locator('#ink-canvas').evaluate('(c) => c.getContext("2d").getImageData(0, 0, c.width, c.height).data.some((n, i) => i % 4 === 3 && n > 0)'), 'Pen strokes disappeared after reload'
                student.get_by_role('button', name='ส่งงานให้ครู', exact=True).click()
                expect(student.get_by_role('button', name='ส่งงานแล้ว', exact=True)).to_be_visible()
                teacher.get_by_role('button', name='ดูงานของ ต้นกล้า เลขที่ 12').click()
                expect(teacher.locator('.review-answer')).to_contain_text('ตรวจคำตอบ: 2(4) + 4 = 12')
                expect(teacher.locator('.review-canvas')).to_have_count(2)
                teacher.get_by_label('ความคิดเห็นถึงนักเรียน').fill('แสดงวิธีทำได้ถูกต้อง')
                teacher.get_by_label('คะแนน (เต็ม 10)').fill('10')
                teacher.get_by_role('button', name='บันทึกผลตรวจ').click()
                expect(student.get_by_text('แสดงวิธีทำได้ถูกต้อง', exact=True)).to_be_visible(timeout=10000)
                student.once('dialog',lambda d:d.accept())
                student.click('#collect')
                link=student.locator('a[href^="/notes/#book="]')
                expect(link).to_be_visible(timeout=12000)
                # Keep presence unaffected by checking the copy in a second tab after the lesson.
                review_url=origin+link.get_attribute('href')
                teacher.locator('dialog [data-close]').click()
                student.get_by_role('button', name='ขอให้ครูช่วย', exact=True).click()
                expect(teacher.get_by_text('ขอความช่วยเหลือ', exact=True)).to_be_visible(timeout=10000)
                student.get_by_role('button', name='เครื่องคิดเลข', exact=True).last.click()
                student.get_by_label('นิพจน์คำนวณ').fill('sin(30)+sqrt(81)')
                student.locator('[data-calc="="]').click()
                expect(student.locator('#calc-display')).to_have_text('9.5')
                student.screenshot(path='artifacts/scientific-calculator.png')
                student.locator('[data-calc="AC"]').click()
                student.locator('[data-calc="7"]').click()
                student.locator('[data-calc="×"]').click()
                student.locator('[data-calc="8"]').click()
                student.locator('[data-calc="="]').click()
                expect(student.locator('#calc-display')).to_have_text('56')
                student.locator('dialog [data-close]').click()
                student.get_by_role('button', name='เริ่มฝึกคิดเลข', exact=True).click()
                for _ in range(5):
                    question = student.locator('.game-question').inner_text().split()
                    answer = int(question[0]) * int(question[2]) if question[1] == '×' else int(question[0]) + int(question[2])
                    student.get_by_label('คำตอบของคุณ', exact=True).fill(str(answer))
                    student.get_by_role('button', name='ตรวจคำตอบ', exact=True).click()
                    student.get_by_role('button', name='ข้อต่อไป' if _ < 4 else 'ดูผลการฝึก', exact=True).click()
                expect(student.locator('.game-question')).to_have_text('5 / 5')
                student.locator('dialog [data-close]').click()
                # Real navigation away from the learning page exercises pagehide + sendBeacon.
                student.goto('about:blank')
                expect(teacher.locator('.student-card .status')).to_have_text('ออกจากหน้าเรียน', timeout=10000)
                expect(teacher.locator('.student-card')).to_have_class('student-card alert-card', timeout=15000)
                student.goto(f'{origin}/student/{code}')
                expect(teacher.locator('.student-card .status')).to_have_text('อยู่หน้าเรียน', timeout=10000)
                student.locator('[data-reason]').first.click()
                student.get_by_label('เหตุผลที่ออกจากหน้าเรียน').fill('เปิดเอกสารประกอบบทเรียน')
                student.get_by_role('button', name='ส่งเหตุผลให้ครู').click()
                expect(teacher.get_by_text('เหตุผล: เปิดเอกสารประกอบบทเรียน', exact=True)).to_be_visible(timeout=10000)
                # Missing heartbeats become unknown connectivity, not a hidden-page accusation.
                student_context.set_offline(True)
                expect(teacher.locator('.student-card .status')).to_have_text('ขาดการเชื่อมต่อ', timeout=35000)
                student_context.set_offline(False)
                expect(teacher.locator('.student-card .status')).to_have_text('อยู่หน้าเรียน', timeout=10000)
                artifacts = Path('artifacts'); artifacts.mkdir(exist_ok=True)
                teacher.screenshot(path=str(artifacts / 'teacher.png'), full_page=True)
                student.screenshot(path=str(artifacts / 'student.png'), full_page=True)
                for width in [320, 768, 1024, 1440]:
                    for page in [teacher, student]:
                        page.set_viewport_size({'width': width, 'height': 1000})
                        if page.evaluate('document.documentElement.scrollWidth > innerWidth'):
                            page.screenshot(path='artifacts/overflow.png', full_page=True)
                            print(page.evaluate("Array.from(document.querySelectorAll('body *')).filter(e=>e.getBoundingClientRect().right>innerWidth+1).map(e=>({tag:e.tagName,cls:e.className,width:e.getBoundingClientRect().width})).slice(0,15)"))
                        assert page.evaluate('document.documentElement.scrollWidth <= innerWidth'), f'Overflow at {width}'
                student.set_viewport_size({'width': 390, 'height': 844})
                student.screenshot(path=str(artifacts / 'student-mobile.png'), full_page=True)
                teacher.get_by_role('button', name='จบคาบเรียน', exact=True).click()
                teacher.get_by_role('button', name='ยืนยันจบคาบเรียน', exact=True).click()
                expect(student.locator('#ended')).to_contain_text('คาบเรียนจบแล้ว', timeout=10000)
                student.goto(review_url)
                expect(student.locator('#live')).to_be_visible(timeout=10000)
                expect(student.locator('aside button')).to_have_count(4)
                data=student.evaluate('''async()=>{const db=new Dexie('FuscoPersonal2');await db.open();return (await db.table('books').toArray())[0].pages}''')
                assert 'แสดงวิธีทำได้ถูกต้อง' in data[0]['objects'][0]['text']
                assert '2x = 8' in data[1]['objects'][0]['text']
                assert data[2]['objects'][-1]['pointsRaw'] and len(data[2]['objects'])>=2 and data[3]['objects'][0]['opacity']==0.28
                student.locator('aside button').nth(2).click()
                student.wait_for_timeout(800)
                expect(student.locator('#position12')).to_have_text('3 / 4')
                student.screenshot(path='artifacts/collected.png')
                student.locator('#tools button').nth(6).click()
                rect=student.locator('#live').bounding_box()
                x,y,_=data[2]['objects'][-1]['pointsRaw'][0]
                student.mouse.click(rect['x']+x*rect['width']/800,rect['y']+y*rect['height']/480)
                student.wait_for_timeout(600)
                count=student.evaluate('''async()=>{const db=new Dexie('FuscoPersonal2');await db.open();return (await db.table('books').toArray())[0].pages[2].objects.length}''')
                assert count<len(data[2]['objects']), 'copied ink should be erasable'
                print('PASS erased copied stroke independently of submission')
                print('PASS classroom -> four-page personal notebook, feedback, text, image and ink')
                assert not errors, errors
                print('PASS: teacher/student creation, assignment, pen/text autosave, reload, submission, review, help, end lesson, four viewport widths; no JS errors')
                browser.close()
        finally:
            server.shutdown(); server.server_close(); thread.join()


if __name__ == '__main__':
    run()
