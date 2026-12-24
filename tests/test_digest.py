import unittest,tempfile,time
from pathlib import Path
from store import Store
from mail_digest import dispatch

class Digest(unittest.TestCase):
    def test_preview_consent_and_dedup(self):
        with tempfile.TemporaryDirectory() as tmp:
            out=Path(tmp)
            store=Store(out/'test.db')
            store.create(dict(code='ABC123',active=True,assignments=[dict(id='a',createdAt=time.time(),dueAt=time.time()+300)],students=[dict(id='student',works={})]))
            contact=dict(room='ABC123',studentId='student',email='test@example.invalid',verified=True,optIn=True)
            args=(store,[contact,dict(contact,optIn=False)],out,'school@example.invalid','https://example.invalid')
            dispatch(*args)
            self.assertEqual(len(list(out.glob('*.eml'))),1)
            sent=[]
            for _ in range(2):dispatch(*args,sent.append)
            self.assertEqual(len(sent),1)
            self.assertIn('24 ชม. 1',sent[0].get_content())
