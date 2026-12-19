import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { after, test } from 'node:test';

import { openDatabase } from './db.mjs';
import { DataService } from './data.mjs';
import { ContentService, FAQ_SEED } from './content.mjs';

const dirs = [];
after(() => dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

function setup() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'alamin-content-test-'));
  dirs.push(root);
  const db = openDatabase(':memory:');
  const files = new DataService({ db, config: { root, databasePath: path.join(root, '.data', 'a.sqlite') } });
  return { files, content: new ContentService({ db, files }) };
}

const admin = { id: 'u-admin', role: 'super_admin', status: 'active' };
const teacherRole = { id: 'u-teacher', role: 'teacher', status: 'active' };
const student = { id: 'u-student', role: 'student', status: 'active' };

const code = (expected) => (e) => e.code === expected;

async function upload(files, mime, name, folder) {
  const req = Object.assign(Readable.from([Buffer.from(`bytes-of-${name}`)]), { headers: {} });
  return files.saveUpload(admin, req, { fileName: name, mime, folder });
}

test('faq: seeded once, admins manage, the public sees published rows in order', () => {
  const { content } = setup();
  assert.equal(content.listFaq(null).length, FAQ_SEED.length);

  const added = content.createFaq(admin, { question: 'سؤال جديد؟', answer: 'إجابة.' });
  assert.equal(added.sortOrder, FAQ_SEED.length + 1);
  content.updateFaq(admin, added.id, { isPublished: false });
  assert.ok(!content.listFaq(null).some((f) => f.id === added.id), 'hidden rows stay private');
  assert.ok(!content.listFaq(student, { all: true }).some((f) => f.id === added.id), 'students cannot ask for all');
  assert.ok(content.listFaq(admin, { all: true }).some((f) => f.id === added.id));

  const ids = content.listFaq(admin, { all: true }).map((f) => f.id).reverse();
  assert.deepEqual(content.reorderFaq(admin, ids).map((f) => f.id), ids);

  assert.throws(() => content.createFaq(student, { question: 'سؤال؟', answer: 'ج' }), code('FORBIDDEN'));
  assert.throws(() => content.createFaq(teacherRole, { question: 'سؤال؟', answer: 'ج' }), code('FORBIDDEN'));
  assert.throws(() => content.createFaq(admin, { question: 'س', answer: 'ج' }), code('VALIDATION_ERROR'));
  assert.throws(() => content.createFaq(admin, { question: 'سؤال كامل؟', answer: '   ' }), code('VALIDATION_ERROR'));

  content.deleteFaq(admin, added.id);
  assert.throws(() => content.deleteFaq(admin, added.id), code('NOT_FOUND'));
});

test('faculty: each teacher has an isolated audio and video library', async () => {
  const { files, content } = setup();
  const a = content.createTeacher(admin, { name: 'الشيخ أحمد', title: 'الفقه' });
  const b = content.createTeacher(admin, { name: 'الشيخ بكر' });

  const fileA = await upload(files, 'audio/mpeg', 'a.mp3', `faculty/${a.id}/audio`);
  const fileB = await upload(files, 'audio/mpeg', 'b.mp3', `faculty/${b.id}/audio`);
  const recA = content.createMedia(admin, a.id, { kind: 'audio', title: 'درس الطهارة', collection: 'الفقه', source: 'upload', storagePath: fileA.id });
  content.createMedia(admin, b.id, { kind: 'audio', title: 'درس آخر', source: 'upload', storagePath: fileB.id });
  content.createMedia(admin, a.id, { kind: 'video', title: 'محاضرة مرئية', source: 'link', mediaUrl: 'https://www.youtube.com/watch?v=abcdefghijk' });

  const libA = content.listMedia(student, a.id, { kind: 'audio' });
  assert.deepEqual(libA.items.map((m) => m.title), ['درس الطهارة']);
  assert.deepEqual(libA.collections, ['الفقه']);
  assert.equal(recA.mediaUrl, `/api/files/${fileA.id}`, 'the url is derived from the stored file');
  assert.equal(content.listMedia(student, b.id, { kind: 'audio' }).items.length, 1);
  assert.equal(content.listMedia(student, b.id, { kind: 'video' }).total, 0);

  const cards = content.listTeachers(null);
  assert.deepEqual(cards.map((t) => [t.name, t.audioCount, t.videoCount]), [
    ['الشيخ أحمد', 1, 1],
    ['الشيخ بكر', 1, 0],
  ]);

  // another teacher's media id is not reachable through this teacher
  assert.throws(() => content.updateMedia(admin, b.id, recA.id, { title: 'سرقة' }), code('NOT_FOUND'));
  assert.throws(() => content.deleteMedia(admin, b.id, recA.id), code('NOT_FOUND'));
  // libraries need an account; writes need an admin
  assert.throws(() => content.listMedia(null, a.id, { kind: 'audio' }), code('UNAUTHORIZED'));
  assert.throws(
    () => content.createMedia(student, a.id, { kind: 'audio', title: 'x', source: 'upload', storagePath: fileA.id }),
    code('FORBIDDEN'),
  );
  // audio is always an uploaded audio file
  assert.throws(
    () => content.createMedia(admin, a.id, { kind: 'audio', title: 'رابط', source: 'link', mediaUrl: 'https://x.y/z.mp3' }),
    code('VALIDATION_ERROR'),
  );
  const img = await upload(files, 'image/png', 'p.png', `faculty/${a.id}/profile`);
  assert.throws(
    () => content.createMedia(admin, a.id, { kind: 'audio', title: 'صورة', source: 'upload', storagePath: img.id }),
    code('VALIDATION_ERROR'),
  );
  assert.throws(
    () => content.createMedia(admin, a.id, { kind: 'video', title: 'خبيث', source: 'link', mediaUrl: 'javascript:alert(1)' }),
    code('VALIDATION_ERROR'),
  );
});

test('faculty: replacing and deleting media removes exactly the old files', async () => {
  const { files, content } = setup();
  const t = content.createTeacher(admin, { name: 'الشيخ محمد' });
  const first = await upload(files, 'audio/mpeg', '1.mp3', `faculty/${t.id}/audio`);
  const second = await upload(files, 'audio/mpeg', '2.mp3', `faculty/${t.id}/audio`);
  const rec = content.createMedia(admin, t.id, { kind: 'audio', title: 'الدرس الأول', source: 'upload', storagePath: first.id });

  const replaced = content.updateMedia(admin, t.id, rec.id, { source: 'upload', storagePath: second.id, title: 'الدرس الأول (منقح)' });
  assert.equal(replaced.storagePath, second.id);
  assert.equal(files.findFile(first.id), null, 'the replaced file is gone');
  assert.ok(files.findFile(second.id));

  content.deleteMedia(admin, t.id, rec.id);
  assert.equal(files.findFile(second.id), null);
});

test('faculty: deleting a teacher removes its media rows, photo and files only', async () => {
  const { files, content } = setup();
  const keep = content.createTeacher(admin, { name: 'الشيخ الباقي' });
  const photo = await upload(files, 'image/png', 'p.png', 'faculty/new/profile');
  const gone = content.createTeacher(admin, { name: 'الشيخ المحذوف', photoPath: photo.id });
  assert.equal(gone.photoUrl, `/api/files/${photo.id}`);

  const goneFile = await upload(files, 'audio/mpeg', 'g.mp3', `faculty/${gone.id}/audio`);
  const keepFile = await upload(files, 'audio/mpeg', 'k.mp3', `faculty/${keep.id}/audio`);
  content.createMedia(admin, gone.id, { kind: 'audio', title: 'تسجيل', source: 'upload', storagePath: goneFile.id });
  content.createMedia(admin, keep.id, { kind: 'audio', title: 'تسجيل باقٍ', source: 'upload', storagePath: keepFile.id });

  assert.throws(() => content.deleteTeacher(student, gone.id), code('FORBIDDEN'));
  const result = content.deleteTeacher(admin, gone.id);
  assert.deepEqual(result, { ok: true, removedMedia: 1, removedFiles: 2 });
  assert.equal(files.findFile(goneFile.id), null);
  assert.equal(files.findFile(photo.id), null);
  assert.ok(files.findFile(keepFile.id), "the other teacher's file is untouched");
  assert.equal(content.listMedia(admin, keep.id, { kind: 'audio' }).total, 1);
  assert.throws(() => content.getTeacher(admin, gone.id), code('NOT_FOUND'));
});

test('faculty: hidden teachers and paging', async () => {
  const { files, content } = setup();
  const t = content.createTeacher(admin, { name: 'الشيخ المخفي', isPublished: false });
  assert.equal(content.listTeachers(null).length, 0);
  assert.throws(() => content.getTeacher(student, t.id), code('NOT_FOUND'));
  assert.equal(content.listTeachers(admin, { all: true }).length, 1);

  content.updateTeacher(admin, t.id, { isPublished: true });
  for (let i = 1; i <= 5; i += 1) {
    const f = await upload(files, 'audio/mpeg', `${i}.mp3`, `faculty/${t.id}/audio`);
    content.createMedia(admin, t.id, { kind: 'audio', title: `الدرس ${i}`, source: 'upload', storagePath: f.id });
  }
  const page2 = content.listMedia(student, t.id, { kind: 'audio', limit: 2, offset: 2 });
  assert.equal(page2.total, 5);
  assert.deepEqual(page2.items.map((m) => m.title), ['الدرس 3', 'الدرس 4']);

  // a file that never became a record can be discarded; a referenced one cannot
  const stray = await upload(files, 'audio/mpeg', 's.mp3', `faculty/${t.id}/audio`);
  content.discardUpload(admin, stray.id);
  assert.equal(files.findFile(stray.id), null);
  const used = content.listMedia(admin, t.id, { kind: 'audio', limit: 1 }).items[0].storagePath;
  assert.throws(() => content.discardUpload(admin, used), code('CONFLICT'));
});
