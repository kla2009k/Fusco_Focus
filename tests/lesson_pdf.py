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
        origin = f'http://127.0.0.1:{server.server_port}'
        try:
            with sync_playwright() as p:
                browser = p.chromium.launch(headless=True)
                teacher_context = browser.new_context(viewport={'width': 1440, 'height': 1000})
                student_context = browser.new_context(viewport={'width': 1366, 'height': 1000})
                teacher, student = teacher_context.new_page(), student_context.new_page()
                errors = []
                for page in [teacher, student]:
                    page.on('pageerror', lambda err: errors.append(str(err)))
                    page.on('console', lambda msg: print(msg.text[:200]) if msg.type=='error' else None)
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
                import fitz
                file=Path(tmp)/'assignment.pdf'
                with fitz.open() as d:
                    for n in range(3):d.new_page().insert_text((20,20),'Question '+str(n))
                    d.save(file)
                if len(sys.argv)>1:file=Path(sys.argv[1]).resolve()
                with fitz.open(file) as doc:pages=len(doc)
                teacher.locator('[name=maxPoints]').fill('25')
                teacher.locator('[name=topic]').fill('พีชคณิต')
                teacher.locator('[name=deadline]').fill('2026-01-01T18:00')
                teacher.locator('#assignment-file').set_input_files(str(file))
                teacher.get_by_role('button',name='แจกใบงานให้นักเรียน').click()
                student.locator('#open-note').click(timeout=15000)
                frame=student.frame_locator('.lesson-note iframe')
                expect(frame.locator('#live')).to_be_visible(timeout=16000)
                expect(frame.locator('.pdfSlot')).to_have_count(pages)
                expect(teacher.locator('.student-page')).to_contain_text('Fusco Note',timeout=9000)
                expect(teacher.locator('.student-card .status')).to_have_text('อยู่หน้าเรียน')
                canvas=frame.locator('#live')
                expect(frame.locator('#share')).to_be_enabled()
                student.wait_for_timeout(550)
                box=canvas.bounding_box()
                print('Canvas',box,student.locator('.lesson-note iframe').bounding_box(),flush=True)
                student.screenshot(path='artifacts/note-lesson.png')
                student.mouse.move(box['x']+90,box['y']+95)
                student.mouse.down()
                student.mouse.move(box['x']+155,box['y']+145,steps=8)
                student.mouse.up()
                student.wait_for_timeout(550)
                student.locator('.lesson-note header button').first.click()
                expect(student.locator('.lesson-note')).to_have_count(0)
                student.locator('#open-note').click()
                expect(frame.locator('#live')).to_be_visible(timeout=10000)
                result=student.frames[-1].evaluate("""async()=>{const db=new Dexie('FuscoPersonal2');await db.open();const books=await db.table('books').toArray();return [books.length,books[0].pages[0].objects.length]}""")
                assert result==[1,1],result
                # Lose the first response after the server has committed.
                def lose_response(route):
                    result=route.fetch()
                    assert result.ok
                    route.abort()
                student.route('**/work/*/pdf',lose_response,times=1)
                student.once('dialog',lambda d:d.accept())
                student.locator('#send-note').click(timeout=6000)
                expect(student.locator('#send-note')).to_contain_text('ลองส่งไฟล์เดิม',timeout=20000)
                for version in [1,2]:
                    student.once('dialog',lambda d:d.accept())
                    student.locator('#send-note').click(timeout=6000)
                    expect(student.locator('.lesson-note header span')).to_contain_text('ครั้งที่ '+str(version),timeout=20000)
                    student.locator('.lesson-note header button').first.click()
                    teacher.locator('[data-student]').first.click()
                    expect(teacher.locator('#download-answer')).to_contain_text('ส่งช้า')
                    if version==1:
                        teacher.screenshot(path='artifacts/review13.png')
                    with teacher.expect_download() as download:
                        teacher.locator('#download-answer').click()
                    output=Path(tmp)/f'answer{version}.pdf'
                    download.value.save_as(output)
                    own=student.locator('#feedback a').filter(has_text='ใบรับ')
                    expect(own).to_contain_text('#'+str(version),timeout=10000)
                    with student.expect_download() as own_download:
                        own.click()
                    assert own_download.value.path().read_bytes()==output.read_bytes()
                    print('PASS receipt and student/teacher PDF identity',version,flush=True)
                    with fitz.open(output) as answer:
                        assert len(answer)==pages and answer[0].get_drawings()
                    teacher.locator('#feedback-form textarea').fill('แก้ข้อ 2' if version==1 else 'ดีมาก')
                    if version==1:
                        teacher.click('#return-edit')
                        expect(student.locator('#feedback')).to_contain_text('แก้ข้อ 2',timeout=8500)
                        teacher.locator('dialog [data-close]').click()
                        student.click('#open-note')
                        expect(frame.locator('#live')).to_be_visible()
                    else:
                        teacher.locator('[name=score]').fill('23')
                        teacher.locator('#feedback-form button[type=submit]').click()
                        expect(student.locator('#feedback')).to_contain_text('23/25',timeout=8000)
                student.goto(origin+'/classroom#work')
                student.get_by_role('button',name='ส่งแล้ว',exact=True).click()
                expect(student.locator('.workrow')).to_contain_text('23/25')
                student.wait_for_timeout(450)
                student.screenshot(path='artifacts/classwork.png')
                student.locator('.workrow').click()
                expect(student.locator('#open-note')).to_be_visible()
                print('PASS student task hub and assignment link')
                print('PASS direct PDF upload, authenticated download, late, revision, resubmit, grade 23/25')
                assert not errors,errors
                print('PASS teacher PDF -> student opens Note in class -> status visible -> ink -> reopen same copy',pages)
                browser.close()
        finally:
            server.shutdown(); server.server_close(); thread.join()


if __name__ == '__main__':
    run()
