import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { after, test } from 'node:test';

import { openDatabase } from './db.mjs';
import { DataService } from './data.mjs';

const dirs = [];
after(() => dirs.forEach((d) => fs.rmSync(d, { recursive: true, force: true })));

function setup() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'alamin-data-test-'));
  dirs.push(root);
  const db = openDatabase(':memory:');
  return new DataService({ db, config: { root, databasePath: path.join(root, '.data', 'a.sqlite') } });
}

const admin = { id: 'u-admin', role: 'admin', status: 'active' };
const teacher = { id: 'u-teacher', role: 'teacher', status: 'active' };
const student = { id: 'u-student', role: 'student', status: 'active' };

test('records persist, merge on update and bump the version', () => {
  const data = setup();
  const v0 = data.version();
  const row = data.upsert(admin, 'students', { name: 'طالب', level: 'حلقة النور' });
  assert.ok(row.id);
  data.upsert(admin, 'students', { id: row.id, status: 'منتظم' });
  const [stored] = data.snapshot(admin).collections.students;
  assert.equal(stored.name, 'طالب');
  assert.equal(stored.status, 'منتظم');
  assert.ok(data.version() > v0);
  assert.equal(data.remove(admin, 'students', row.id), true);
  assert.equal(data.snapshot(admin).collections.students.length, 0);
});

test('role rules: teachers record attendance, only admins touch payments, students read the library only', () => {
  const data = setup();
  data.upsertMany(teacher, 'attendance', [{ studentId: 's1', date: '2026-12-12', status: 'حاضر' }]);
  assert.throws(() => data.upsert(teacher, 'payments', { amount: 100 }), (e) => e.code === 'FORBIDDEN');
  assert.throws(() => data.upsert(student, 'library', { surahName: 'x' }), (e) => e.code === 'FORBIDDEN');
  data.upsert(admin, 'library', { surahName: 'الملك' });
  const view = data.snapshot(student).collections;
  assert.equal(view.attendance.length, 0);
  assert.equal(view.library.length, 1);
});

test('uploads store audio files and reject unsupported types', async () => {
  const data = setup();
  const req = Object.assign(Readable.from([Buffer.from('ID3fake-mp3-bytes')]), { headers: {} });
  const file = await data.saveUpload(admin, req, { fileName: '067.mp3', mime: 'audio/mpeg', folder: 'alafasy' });
  assert.match(file.url, /^\/api\/files\/[0-9a-f-]{36}$/);
  assert.equal(file.size, 17);
  const bad = Object.assign(Readable.from([Buffer.from('x')]), { headers: {} });
  await assert.rejects(data.saveUpload(admin, bad, { fileName: 'a.exe', mime: 'application/x-msdownload' }),
    (e) => e.code === 'UNSUPPORTED_MEDIA');
  const anon = Object.assign(Readable.from([Buffer.from('x')]), { headers: {} });
  await assert.rejects(data.saveUpload(student, anon, { fileName: 'a.mp3', mime: 'audio/mpeg' }),
    (e) => e.code === 'FORBIDDEN');
});

test('site content: anyone reads, only admins write, unknown pages are refused', () => {
  const data = setup();
  assert.deepEqual(data.getSiteContent('student-home').data, {});
  assert.throws(() => data.saveSiteContent(student, 'student-home', { hero: { sub: 'x' } }), /صلاحية/);
  assert.throws(() => data.saveSiteContent(teacher, 'student-home', { hero: { sub: 'x' } }), /صلاحية/);
  data.saveSiteContent(admin, 'student-home', { hero: { sub: 'نص جديد' } });
  assert.equal(data.getSiteContent('student-home').data.hero.sub, 'نص جديد');
  assert.throws(() => data.getSiteContent('other'), /غير موجود/);
  assert.throws(() => data.saveSiteContent(admin, 'student-home', ['x']), /غير صالحة/);
});
