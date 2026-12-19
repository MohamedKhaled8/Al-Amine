/**
 * HTTP routes for ContentService (FAQ + faculty libraries).
 *
 * `handlePublicContent` runs before the auth gate: the FAQ, the teacher list
 * and a teacher's profile are public, so it resolves the session only when one
 * is present (admins asking for hidden rows with `?all=1`).
 * `handleContent` runs after the gate for everything that needs an account.
 * Each returns true when it answered the request.
 */

const ID = '([0-9a-f-]{36})';
const FAQ_ITEM = new RegExp(`^/api/faq/${ID}$`);
const TEACHER = new RegExp(`^/api/faculty/${ID}$`);
const TEACHER_MEDIA = new RegExp(`^/api/faculty/${ID}/media$`);
const TEACHER_MEDIA_ORDER = new RegExp(`^/api/faculty/${ID}/media/order$`);
const MEDIA_ITEM = new RegExp(`^/api/faculty/${ID}/media/${ID}$`);
const UPLOAD = new RegExp(`^/api/faculty/uploads/${ID}$`);

export async function handlePublicContent({ content, method, pathname, url, resolveProfile, send, res }) {
  if (method !== 'GET') return false;
  const all = url.searchParams.get('all') === '1';

  if (pathname === '/api/faq') {
    const profile = all ? await resolveProfile() : null;
    send(res, 200, { items: content.listFaq(profile, { all }) });
    return true;
  }
  if (pathname === '/api/faculty') {
    const profile = all ? await resolveProfile() : null;
    send(res, 200, { items: content.listTeachers(profile, { all }) });
    return true;
  }
  const teacher = TEACHER.exec(pathname);
  if (teacher) {
    send(res, 200, { item: content.getTeacher(await resolveProfile(), teacher[1]) });
    return true;
  }
  return false;
}

export async function handleContent({ content, method, pathname, url, profile, readBody, req, send, res }) {
  const body = () => readBody(req, 64 * 1024);

  // --------------------------------------------------------------- FAQ
  if (pathname === '/api/faq' && method === 'POST') {
    send(res, 201, { item: content.createFaq(profile, await body()) });
    return true;
  }
  if (pathname === '/api/faq/order' && method === 'PUT') {
    send(res, 200, { items: content.reorderFaq(profile, (await body())?.ids) });
    return true;
  }
  const faq = FAQ_ITEM.exec(pathname);
  if (faq && method === 'PATCH') {
    send(res, 200, { item: content.updateFaq(profile, faq[1], await body()) });
    return true;
  }
  if (faq && method === 'DELETE') {
    send(res, 200, content.deleteFaq(profile, faq[1]));
    return true;
  }

  // ----------------------------------------------------------- teachers
  if (pathname === '/api/faculty' && method === 'POST') {
    send(res, 201, { item: content.createTeacher(profile, await body()) });
    return true;
  }
  if (pathname === '/api/faculty/order' && method === 'PUT') {
    send(res, 200, { items: content.reorderTeachers(profile, (await body())?.ids) });
    return true;
  }
  const upload = UPLOAD.exec(pathname);
  if (upload && method === 'DELETE') {
    send(res, 200, content.discardUpload(profile, upload[1]));
    return true;
  }
  const teacher = TEACHER.exec(pathname);
  if (teacher && method === 'PATCH') {
    send(res, 200, { item: content.updateTeacher(profile, teacher[1], await body()) });
    return true;
  }
  if (teacher && method === 'DELETE') {
    send(res, 200, content.deleteTeacher(profile, teacher[1]));
    return true;
  }

  // -------------------------------------------------------------- media
  const order = TEACHER_MEDIA_ORDER.exec(pathname);
  if (order && method === 'PUT') {
    const input = await body();
    send(res, 200, content.reorderMedia(profile, order[1], input?.kind, input?.ids));
    return true;
  }
  const library = TEACHER_MEDIA.exec(pathname);
  if (library && method === 'GET') {
    const q = url.searchParams;
    send(
      res,
      200,
      content.listMedia(profile, library[1], {
        kind: q.get('kind'),
        limit: q.get('limit'),
        offset: q.get('offset'),
        collection: q.get('collection') || null,
        all: q.get('all') === '1',
      }),
    );
    return true;
  }
  if (library && method === 'POST') {
    send(res, 201, { item: content.createMedia(profile, library[1], await body()) });
    return true;
  }
  const media = MEDIA_ITEM.exec(pathname);
  if (media && method === 'PATCH') {
    send(res, 200, { item: content.updateMedia(profile, media[1], media[2], await body()) });
    return true;
  }
  if (media && method === 'DELETE') {
    send(res, 200, content.deleteMedia(profile, media[1], media[2]));
    return true;
  }
  return false;
}
