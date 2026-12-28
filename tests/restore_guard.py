from __future__ import annotations

"""Regression guard for .fusco restore structure validation.

Run before adding a guard:
  python tests/restore_guard.py --expect-duplicate-accepted
Run after adding a guard:
  python tests/restore_guard.py --expect-duplicate-rejected
"""
import argparse
import json
import logging
import sys
import tempfile
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright
from werkzeug.serving import make_server

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
from app import create_app

logging.getLogger("werkzeug").setLevel(logging.ERROR)


def page(page_id: str, *, objects=None):
    return {
        "id": page_id,
        "w": 794,
        "h": 1123,
        "paper": "grid",
        "objects": [] if objects is None else objects,
    }


def fixture(pages):
    return {
        "b": {
            "id": "external-backup-id",
            "name": "แบบฝึกหัดคณิตศาสตร์",
            "folder": "คณิตศาสตร์",
            "cover": "#17604e",
            "pages": pages,
            "i": 0,
            "updated": 1,
        },
        "files": {},
    }


def upload(page, payload, dialogs):
    page.once("dialog", lambda dialog: (dialogs.append(dialog.message), dialog.dismiss()))
    with page.expect_file_chooser() as chooser:
        page.click("#restore")
    chooser.value.set_files(
        {
            "name": "import.fusco",
            "mimeType": "application/json",
            "buffer": json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        }
    )
    page.wait_for_timeout(750)


def books(page):
    return page.evaluate(
        """async()=>{
          const d=new Dexie('FuscoPersonal2'); await d.open();
          const rows=await d.table('books').toArray(); d.close();
          return rows.map(b=>({name:b.name,pages:b.pages.map(p=>p.id)}));
        }"""
    )


def check_valid(browser, origin):
    context = browser.new_context()
    page = context.new_page()
    page.set_default_timeout(6000)
    page.goto(origin + "/notes/")
    page.wait_for_selector("#create")
    dialogs = []
    upload(page, fixture([page_data := globals()["page"]("page-one"), globals()["page"]("page-two")]), dialogs)
    page.wait_for_selector("#live")
    saved = books(page)
    assert dialogs == [], dialogs
    assert saved == [{"name": "แบบฝึกหัดคณิตศาสตร์ (กู้คืน)", "pages": ["page-one", "page-two"]}], saved
    context.close()
    print("PASS valid unique-page .fusco imports")


def check_duplicate(browser, origin, accepted):
    context = browser.new_context()
    page = context.new_page()
    page.set_default_timeout(6000)
    page.goto(origin + "/notes/")
    page.wait_for_selector("#create")
    dialogs = []
    upload(page, fixture([globals()["page"]("same-page"), globals()["page"]("same-page")]), dialogs)
    rows = books(page)
    if accepted:
        page.wait_for_selector("#live")
        assert dialogs == [], dialogs
        assert rows and rows[0]["pages"] == ["same-page", "same-page"], rows
        print("BASELINE duplicate page IDs were accepted")
    else:
        assert dialogs and "เปิดไฟล์ไม่สำเร็จ" in dialogs[0], dialogs
        assert rows == [], rows
        assert page.locator("#create").is_visible()
        print("PASS duplicate page IDs rejected before import")
    context.close()


def check_bad_shape(browser, origin):
    context = browser.new_context()
    page = context.new_page()
    page.goto(origin + "/notes/")
    page.wait_for_selector("#create")
    dialogs = []
    # An array is an object in JavaScript, so this catches weak property-only checks.
    upload(page, fixture([[]]), dialogs)
    assert dialogs and "เปิดไฟล์ไม่สำเร็จ" in dialogs[0], dialogs
    assert books(page) == []
    context.close()
    print("PASS invalid page object rejected before import")


def main():
    parser = argparse.ArgumentParser()
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument("--expect-duplicate-accepted", action="store_true")
    group.add_argument("--expect-duplicate-rejected", action="store_true")
    args = parser.parse_args()

    with tempfile.TemporaryDirectory() as tmp, sync_playwright() as playwright:
        server = make_server(
            "127.0.0.1",
            0,
            create_app({"DATABASE": str(Path(tmp) / "guard.db"), "TESTING": True}),
            threaded=True,
        )
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            browser = playwright.chromium.launch()
            origin = f"http://127.0.0.1:{server.server_port}"
            check_valid(browser, origin)
            check_duplicate(browser, origin, args.expect_duplicate_accepted)
            if args.expect_duplicate_rejected:
                check_bad_shape(browser, origin)
            browser.close()
        finally:
            server.shutdown()
            server.server_close()
            thread.join()


if __name__ == "__main__":
    main()
