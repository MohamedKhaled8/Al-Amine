import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  Volume2,
  Plus,
  Search,
  AudioLines,
  Video,
  X,
  Info,
  Folder,
  FolderPlus,
  ArrowRight,
  UploadCloud,
  Trash2,
  Pencil,
  Repeat,
  Link2,
  BookOpen,
  ImagePlus,
  LayoutGrid,
  List,
} from 'lucide-react'

import { db } from '@application/services/dbBridge'
import { useLiveShared } from '@application/hooks/useCollection'
import { useAuthStore } from '@application/state/useAuthStore'
import { uploadFile } from '@infrastructure/data/liveStore'
import { Cover } from '@presentation/components/Cover'
import {
  Card,
  PageHeader,
  SectionTitle,
  Badge,
  Btn,
  Modal,
  Field,
  Input,
  Select,
  EmptyState,
  Progress,
} from '@presentation/components/UI'
import { OrnamentCorner, Diamond, GoldDivider, Frieze } from '@presentation/components/Ornament'
import { fmt, CATEGORIES, RECITERS, SURAHS } from '@application/utils/formatters'

const CREDITS = [
  'Paul Bill',
  'Ritupon Baishya',
  'Shah Zaman Khan',
  'AmirHadi Manavi Moghadam',
  'Slava Auchynnikau',
  'Alim',
  'ekrem osmanoglu',
  'raghul ayyasamy',
  '𝕡𝕒𝕨𝕤 𝕒𝕟𝕕 𝕡𝕣𝕚𝕟𝕥𝕤',
]

const STAFF_ROLES = ['super_admin', 'admin', 'supervisor', 'teacher']
const SPEEDS = [0.75, 1, 1.25, 1.5]

/** Full-mushaf recitation sources (mp3quran.net) for the built-in reciters. */
const CDN = {
  alafasy: 'https://server8.mp3quran.net/afs/',
  sudais: 'https://server11.mp3quran.net/sds/',
  shuraim: 'https://server7.mp3quran.net/shur/',
  husary: 'https://server13.mp3quran.net/husr/',
  minshawi: 'https://server10.mp3quran.net/minsh/',
  maher: 'https://server12.mp3quran.net/maher/',
  hudhaify: 'https://server9.mp3quran.net/hthfi/',
  shaatree: 'https://server11.mp3quran.net/shatri/',
  ajamy: 'https://server10.mp3quran.net/ajm/',
  husary_mujawwad: 'https://server13.mp3quran.net/husr/Almusshaf-Al-Mojawwad/'
}

const surahName = (n) => SURAHS.find((s) => s.n === Number(n))?.name

function quranUrl(base, surah) {
  if (!base || !surah) return ''
  return `${base.endsWith('/') ? base : `${base}/`}${String(Number(surah)).padStart(3, '0')}.mp3`
}

/** a reciter's mushaf base URL (stored value, else the built-in source) */
const mushafOf = (r, id) => (/^https?:\/\//.test(String(r?.cdn || '')) ? r.cdn : CDN[r?.id || id] || '')

function clock(sec) {
  if (!Number.isFinite(sec) || sec < 0) return '0:00'
  const h = Math.floor(sec / 3600)
  const m = Math.floor((sec % 3600) / 60)
  const s = Math.floor(sec % 60)
  const pad = (x) => String(x).padStart(2, '0')
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${m}:${pad(s)}`
}

function prettySize(bytes) {
  if (!bytes) return ''
  if (bytes > 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} م.ب`
  return `${Math.max(1, Math.round(bytes / 1024))} ك.ب`
}

/** "067 - الملك.mp3" → { title: 'الملك', surah: 67 } */
function guessFromFile(name) {
  const base = String(name).replace(/\.[^.]+$/, '').replace(/[_]+/g, ' ').trim()
  const num = /^(\d{1,3})(?!\d)/.exec(base)
  const surah = num && Number(num[1]) >= 1 && Number(num[1]) <= 114 ? Number(num[1]) : 0
  const rest = base.replace(/^\d{1,3}\s*[-–.]?\s*/, '').trim()
  const title = rest || (surah ? `سورة ${surahName(surah)}` : base)
  return { title, surah }
}

function youtubeId(url) {
  const m = /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/.exec(String(url || ''))
  return m ? m[1] : null
}

const emptyRecording = () => ({
  reciterId: '',
  category: CATEGORIES[0],
  type: 'audio',
  source: 'upload',
  surah: String(SURAHS[0].n),
  url: '',
  title: '',
  files: [],
  cover: null,
})

const emptyReciter = () => ({ id: null, name: '', style: 'مرتل', bio: '', photo: '', photoFile: null })

export default function Library() {
  const { data: rows, loading } = useLiveShared('library', { order: 'order' })
  const { data: reciterRows } = useLiveShared('reciters', { order: 'order' })
  const items = rows || []
  const role = useAuthStore((s) => s.profile?.role)
  const canManage = STAFF_ROLES.includes(role)

  const [view, setView] = useState('folders') // folders | all
  const [folderId, setFolderId] = useState(null)
  const [cat, setCat] = useState('all')
  const [q, setQ] = useState('')

  const [videoItem, setVideoItem] = useState(null)
  const [recOpen, setRecOpen] = useState(false)
  const [recForm, setRecForm] = useState(emptyRecording)
  const [recErr, setRecErr] = useState('')
  const [saving, setSaving] = useState(false)
  const [progress, setProgress] = useState({}) // index → 0..1

  const [folderOpen, setFolderOpen] = useState(false)
  const [folderForm, setFolderForm] = useState(emptyReciter)
  const [folderErr, setFolderErr] = useState('')

  const [confirm, setConfirm] = useState(null) // { kind, item }
  const [pageErr, setPageErr] = useState('')

  /* ----------------------------------------------------------- reciters */

  // stored folders + any reciter that only appears on recordings
  const reciters = useMemo(() => {
    const list = [...(reciterRows || [])]
    const known = new Set(list.map((r) => r.id))
    items.forEach((i) => {
      if (i.reciterId && !known.has(i.reciterId)) {
        known.add(i.reciterId)
        list.push({ id: i.reciterId, name: i.reciterName || i.reciterId, style: 'مرتل', virtual: true })
      }
    })
    if (!list.length) RECITERS.forEach((r) => list.push({ ...r, cdn: CDN[r.id], virtual: true }))
    return list
  }, [reciterRows, items])

  const reciterById = useMemo(() => new Map(reciters.map((r) => [r.id, r])), [reciters])
  /* a recording without its own cover shows its sheikh's photo */
  const artOf = (item) => item?.cover || reciterById.get(item?.reciterId)?.photo || ''

  const categories = useMemo(
    () => Array.from(new Set([...CATEGORIES, ...items.map((i) => i.category)].filter(Boolean))),
    [items],
  )

  const srcOf = (item) => {
    if (item.url) return item.url
    if (item.type === 'audio' && item.surah) {
      const r = reciterById.get(item.reciterId)
      return quranUrl(mushafOf(r, item.reciterId), item.surah)
    }
    return ''
  }

  const matchesFilters = (i) => {
    if (cat !== 'all' && i.category !== cat) return false
    if (q.trim()) {
      const t = q.trim()
      return [i.surahName, i.title, i.reciterName].some((v) => String(v || '').includes(t))
    }
    return true
  }

  const filtered = useMemo(() => items.filter(matchesFilters), [items, cat, q]) // eslint-disable-line react-hooks/exhaustive-deps

  const folder = folderId ? reciterById.get(folderId) : null
  const folderItems = useMemo(
    () => (folderId ? filtered.filter((i) => i.reciterId === folderId) : []),
    [filtered, folderId],
  )

  const countByReciter = useMemo(() => {
    const m = new Map()
    items.forEach((i) => m.set(i.reciterId, (m.get(i.reciterId) || 0) + 1))
    return m
  }, [items])

  const visibleFolders = useMemo(() => {
    const t = q.trim()
    return reciters.filter((r) => {
      if (t && !String(r.name).includes(t) && !items.some((i) => i.reciterId === r.id && matchesFilters(i))) return false
      if (cat !== 'all') return items.some((i) => i.reciterId === r.id && i.category === cat)
      return true
    })
  }, [reciters, items, q, cat]) // eslint-disable-line react-hooks/exhaustive-deps

  /* ------------------------------------------------------------- player */

  const audioRef = useRef(null)
  const [queue, setQueue] = useState([])
  const [now, setNow] = useState(null)
  const [playing, setPlaying] = useState(false)
  const [time, setTime] = useState(0)
  const [duration, setDuration] = useState(0)
  const [volume, setVolume] = useState(0.9)
  const [speed, setSpeed] = useState(1)
  const [repeat, setRepeat] = useState(false)
  const [playErr, setPlayErr] = useState('')
  const [buffering, setBuffering] = useState(false)

  useEffect(() => {
    const el = audioRef.current
    if (el) el.volume = volume
  }, [volume])

  useEffect(() => {
    const el = audioRef.current
    if (el) el.playbackRate = speed
  }, [speed, now])

  useEffect(() => () => audioRef.current?.pause(), [])

  function play(item, list) {
    setPlayErr('')
    if (item.type === 'video') {
      audioRef.current?.pause()
      setPlaying(false)
      setVideoItem(item)
      return
    }
    const src = srcOf(item)
    if (!src) {
      setPlayErr('لا يوجد ملف صوتي لهذا التسجيل بعد. ارفع الملف من «تعديل» أو «إضافة تسجيل».')
      return
    }
    if (now?.id === item.id) {
      toggle()
      return
    }
    setQueue((list || filtered).filter((i) => i.type !== 'video'))
    setNow(item)
    setTime(0)
    setDuration(0)
    const el = audioRef.current
    if (!el) return
    el.src = src
    el.playbackRate = speed
    el.play().then(
      () => setPlaying(true),
      () => {
        setPlaying(false)
        setPlayErr('تعذّر تشغيل التسجيل على هذا الجهاز أو المتصفح.')
      },
    )
    if ('mediaSession' in navigator) {
      try {
        navigator.mediaSession.metadata = new window.MediaMetadata({
          title: item.title || item.surahName,
          artist: item.reciterName,
          album: 'مجمع الأمين',
          artwork: artOf(item) ? [{ src: new URL(artOf(item), location.href).href }] : [],
        })
        navigator.mediaSession.setActionHandler('nexttrack', () => step(1))
        navigator.mediaSession.setActionHandler('previoustrack', () => step(-1))
      } catch {
        /* media session unsupported */
      }
    }
  }

  function toggle() {
    const el = audioRef.current
    if (!el || !now) return
    if (el.paused) el.play().then(() => setPlaying(true), () => setPlaying(false))
    else {
      el.pause()
      setPlaying(false)
    }
  }

  function step(dir) {
    if (!now || !queue.length) return
    const i = queue.findIndex((x) => x.id === now.id)
    const next = queue[(i + dir + queue.length) % queue.length]
    if (next && next.id !== now.id) play(next, queue)
    else if (audioRef.current) audioRef.current.currentTime = 0
  }

  function onEnded() {
    if (repeat) {
      audioRef.current.currentTime = 0
      audioRef.current.play()
      return
    }
    const i = queue.findIndex((x) => x.id === now?.id)
    if (i >= 0 && i < queue.length - 1) play(queue[i + 1], queue)
    else setPlaying(false)
  }

  function close() {
    audioRef.current?.pause()
    if (audioRef.current) audioRef.current.removeAttribute('src')
    setNow(null)
    setPlaying(false)
  }

  /* -------------------------------------------------------- recordings */

  function openRecording(reciterId) {
    setRecForm({ ...emptyRecording(), reciterId: reciterId || folderId || reciters[0]?.id || '' })
    setRecErr('')
    setProgress({})
    setRecOpen(true)
  }

  function addFiles(fileList) {
    const accepted = Array.from(fileList || []).filter((f) =>
      recForm.type === 'video' ? f.type.startsWith('video/') : f.type.startsWith('audio/'),
    )
    if (!accepted.length) {
      setRecErr(recForm.type === 'video' ? 'اختر ملفات فيديو.' : 'اختر ملفات صوتية (mp3, m4a, wav…).')
      return
    }
    setRecErr('')
    setRecForm((f) => ({
      ...f,
      files: [...f.files, ...accepted.map((file) => ({ file, ...guessFromFile(file.name) }))],
    }))
  }

  async function submitRecording(e) {
    e?.preventDefault?.()
    const f = recForm
    const reciter = reciterById.get(f.reciterId)
    if (!reciter) return setRecErr('اختر مجلد القارئ أو المعلم أولاً.')
    if (f.source === 'upload' && !f.files.length) return setRecErr('أضف ملفاً واحداً على الأقل.')
    if (f.source === 'link' && !/^https?:\/\//.test(f.url.trim())) return setRecErr('أدخل رابطاً صحيحاً يبدأ بـ https://')
    if (f.source === 'link' && !f.title.trim()) return setRecErr('أدخل عنوان التسجيل.')
    if (f.source === 'quran' && !mushafOf(reciter)) {
      return setRecErr('هذا القارئ ليس له مصحف صوتي جاهز — استخدم رفع الملفات.')
    }

    setSaving(true)
    setRecErr('')
    try {
      if (reciter.virtual) await db.insertShared('reciters', stripVirtual(reciter))
      let cover = ''
      if (f.cover) cover = (await uploadFile(f.cover, { folder: reciter.id })).url
      const base = {
        category: f.category,
        type: f.type,
        reciterId: reciter.id,
        reciterName: reciter.name,
        cover: cover || reciter.photo || '',
        order: 100 + items.length,
      }

      if (f.source === 'upload') {
        const created = []
        for (let i = 0; i < f.files.length; i += 1) {
          const entry = f.files[i]
          const up = await uploadFile(entry.file, {
            folder: reciter.id,
            onProgress: (r) => setProgress((p) => ({ ...p, [i]: r })),
          })
          setProgress((p) => ({ ...p, [i]: 1 }))
          created.push({
            ...base,
            order: base.order + i,
            title: entry.title.trim() || entry.file.name,
            surahName: entry.title.trim() || entry.file.name,
            surah: entry.surah || 0,
            url: up.url,
            size: up.size,
            fileName: up.name,
            source: 'upload',
          })
        }
        await db.insertManyShared('library', created)
      } else if (f.source === 'quran') {
        const n = Number(f.surah)
        await db.insertShared('library', {
          ...base,
          title: `سورة ${surahName(n)}`,
          surahName: `سورة ${surahName(n)}`,
          surah: n,
          url: '',
          source: 'quran',
        })
      } else {
        await db.insertShared('library', {
          ...base,
          title: f.title.trim(),
          surahName: f.title.trim(),
          surah: 0,
          url: f.url.trim(),
          source: 'link',
        })
      }
      setRecOpen(false)
      setRecForm(emptyRecording())
    } catch (err) {
      setRecErr(err?.say || err?.message || 'تعذّر حفظ التسجيل.')
    } finally {
      setSaving(false)
    }
  }

  /* ----------------------------------------------------------- folders */

  function stripVirtual(r) {
    const { virtual, ...rest } = r // eslint-disable-line no-unused-vars
    return { ...rest, cdn: mushafOf(rest), order: rest.order || reciters.length + 1 }
  }

  function openFolderForm(r) {
    setFolderErr('')
    setFolderForm(r ? { ...emptyReciter(), ...r, photoFile: null } : emptyReciter())
    setFolderOpen(true)
  }

  async function submitFolder(e) {
    e?.preventDefault?.()
    const f = folderForm
    if (f.name.trim().length < 2) return setFolderErr('أدخل اسم القارئ أو المعلم.')
    setSaving(true)
    setFolderErr('')
    try {
      let photo = f.photo || ''
      if (f.photoFile) photo = (await uploadFile(f.photoFile, { folder: 'reciters' })).url
      const existing = f.id ? reciterById.get(f.id) : null
      const record = {
        ...(existing ? stripVirtual(existing) : {}),
        id: f.id || undefined,
        name: f.name.trim(),
        style: f.style,
        bio: f.bio.trim(),
        photo,
        order: existing?.order || reciters.length + 1,
      }
      const saved = await db.insertShared('reciters', record)
      // keep recordings in sync with a renamed folder
      if (existing && existing.name !== record.name) {
        const linked = items.filter((i) => i.reciterId === saved.id).map((i) => ({ id: i.id, reciterName: record.name }))
        if (linked.length) await db.insertManyShared('library', linked)
      }
      setFolderOpen(false)
      if (!f.id) {
        setView('folders')
        setFolderId(saved.id)
      }
    } catch (err) {
      setFolderErr(err?.say || 'تعذّر حفظ المجلد.')
    } finally {
      setSaving(false)
    }
  }

  async function runConfirm() {
    const c = confirm
    setConfirm(null)
    setPageErr('')
    try {
      if (c.kind === 'item') {
        if (now?.id === c.item.id) close()
        await db.removeShared('library', c.item.id)
      } else {
        await db.removeShared('reciters', c.item.id)
        setFolderId(null)
      }
    } catch (err) {
      setPageErr(err?.say || 'تعذّر الحذف.')
    }
  }

  /* ------------------------------------------------------------- render */

  const pct = duration ? Math.min(100, (time / duration) * 100) : 0

  const filterBar = (
    <Card className="mb-5 p-3 md:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap gap-1.5">
          {[['all', 'كل التصنيفات'], ...categories.map((c) => [c, c])].map(([value, label]) => (
            <button
              key={value}
              onClick={() => setCat(value)}
              className={`rounded-lg border px-3 py-1.5 text-[12px] transition-colors ${
                cat === value
                  ? 'border-[#0B4F3A] bg-[#0B4F3A] text-[#F8F5EC]'
                  : 'border-[#C6A35D]/40 bg-[#FFFDF7] text-[#6E6453] hover:border-[#C6A35D]/70'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="flex w-full items-center gap-2 sm:w-auto">
          {!folderId && (
            <div className="flex shrink-0 overflow-hidden rounded-lg border border-[#C6A35D]/40" role="tablist" aria-label="طريقة العرض">
              {[
                ['folders', 'المجلدات', LayoutGrid],
                ['all', 'كل التسجيلات', List],
              ].map(([v, label, Icon]) => (
                <button
                  key={v}
                  role="tab"
                  aria-selected={view === v}
                  onClick={() => setView(v)}
                  className={`flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] transition-colors ${
                    view === v ? 'bg-[#0B4F3A] text-[#F8F5EC]' : 'bg-[#FFFDF7] text-[#6E6453] hover:text-[#0B4F3A]'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" /> {label}
                </button>
              ))}
            </div>
          )}
          <div className="relative w-full sm:w-60">
            <Search className="pointer-events-none absolute end-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#A99E8A]" />
            <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder="ابحث بالسورة أو القارئ…" className="pe-9" />
          </div>
        </div>
      </div>
    </Card>
  )

  const recordingCard = (item, i, list) => {
    const active = now?.id === item.id
    return (
      <Card key={item.id} className="rise group overflow-hidden p-0" style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}>
        <div className="relative">
          <Cover src={artOf(item)} alt={item.title || item.surahName} label={item.title || item.surahName} rounded="rounded-none" className="h-40 w-full" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#04241B]/92 via-[#04241B]/25 to-transparent" />
          <OrnamentCorner className="pointer-events-none absolute right-1 top-1 h-8 w-8 text-[#C6A35D]/85" flipX />
          <OrnamentCorner className="pointer-events-none absolute bottom-1 left-1 h-8 w-8 text-[#C6A35D]/45" flipX flipY />
          {canManage && (
            <button
              onClick={() => setConfirm({ kind: 'item', item })}
              aria-label={`حذف ${item.title || item.surahName}`}
              className="absolute left-2 top-2 rounded-lg border border-[#E8D6A8]/40 bg-[#04241B]/60 p-1.5 text-[#E8D6A8] opacity-0 transition-opacity hover:bg-[#A8442F] focus:opacity-100 group-hover:opacity-100"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
          <div className="absolute inset-x-3 bottom-2.5 flex items-end justify-between gap-2">
            <div className="min-w-0">
              <p className="font-display truncate text-[13.5px] font-bold text-[#F8F5EC]">{item.title || item.surahName}</p>
              <p className="truncate text-[10.5px] text-[#E8D6A8]/90">{item.reciterName}</p>
            </div>
            <button
              onClick={() => play(item, list)}
              aria-label={`تشغيل ${item.title || item.surahName}`}
              className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-full border transition-colors ${
                active && playing
                  ? 'border-[#E8D6A8] bg-[#C6A35D] text-[#2A2418]'
                  : 'border-[#E8D6A8]/70 bg-[#04241B]/60 text-[#E8D6A8] hover:bg-[#C6A35D] hover:text-[#2A2418]'
              }`}
            >
              {item.type === 'video' ? <Video className="h-4 w-4" /> : active && playing ? <Pause className="h-4 w-4" /> : <Play className="ms-0.5 h-4 w-4" />}
            </button>
          </div>
        </div>
        <div className="relative px-3 py-2.5">
          <div className="flex items-center justify-between gap-2">
            <Badge tone="gold">{item.category}</Badge>
            <span className="text-[10px] text-[#8A7B5E]">
              {item.type === 'video' ? 'مرئي' : item.surah ? `سورة رقم ${fmt(item.surah)}` : prettySize(item.size) || 'صوتي'}
            </span>
          </div>
        </div>
      </Card>
    )
  }

  return (
    <div className={now ? 'pb-28' : ''}>
      <audio
        ref={audioRef}
        preload="metadata"
        onTimeUpdate={(e) => setTime(e.currentTarget.currentTime)}
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onDurationChange={(e) => setDuration(e.currentTarget.duration)}
        onWaiting={() => setBuffering(true)}
        onPlaying={() => {
          setBuffering(false)
          setPlaying(true)
        }}
        onPause={() => setPlaying(false)}
        onEnded={onEnded}
        onError={() => {
          if (!now) return
          setPlaying(false)
          setBuffering(false)
          setPlayErr('تعذّر تحميل الملف الصوتي — تأكد من الاتصال أو من وجود الملف.')
        }}
      />

      <PageHeader
        eyebrow="المكتبة الصوتية"
        title="المكتبة الصوتية والتسجيلات التعليمية"
        subtitle="تلاوات مرتلة ومجودة، مراجعة الحفظ، والدروس التعليمية والمرئية — منظّمة في مجلد لكل قارئ ومعلم، مع مشغّل كامل داخل الصفحة."
        actions={
          canManage ? (
            <div className="flex flex-wrap gap-2">
              <Btn variant="ghost" onClick={() => openFolderForm(null)}>
                <FolderPlus className="h-4 w-4" /> مجلد قارئ جديد
              </Btn>
              <Btn variant="gold" onClick={() => openRecording()}>
                <Plus className="h-4 w-4" /> إضافة تسجيل
              </Btn>
            </div>
          ) : null
        }
      />

      {filterBar}

      {(playErr || pageErr) && (
        <div className="mb-4 flex items-start justify-between gap-3 rounded-xl border border-[#A8442F]/25 bg-[#A8442F]/[0.07] px-3.5 py-2.5 text-[12px] text-[#A8442F]">
          <span>{playErr || pageErr}</span>
          <button onClick={() => { setPlayErr(''); setPageErr('') }} aria-label="إخفاء">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {loading && !items.length ? (
        <div className="py-16 text-center text-xs text-[#8A7B5E]">جارٍ تحميل المكتبة…</div>
      ) : folder ? (
        /* ── folder detail ── */
        <div className="rise">
          <Card className="mb-4 overflow-hidden p-0">
            <div className="panel-emerald relative flex flex-wrap items-center gap-4 px-4 py-4 md:px-6">
              <button
                onClick={() => setFolderId(null)}
                className="flex items-center gap-1.5 rounded-lg border border-[#C6A35D]/40 px-2.5 py-1.5 text-[12px] text-[#E8D6A8] transition-colors hover:bg-[#E8D6A8]/10"
              >
                <ArrowRight className="h-3.5 w-3.5" /> كل المجلدات
              </button>
              <div className="lib-sheikh h-24 w-24 shrink-0 overflow-hidden rounded-[22px] border-2 border-[#C6A35D]/70 md:h-28 md:w-28">
                <Cover src={folder.photo} alt={`صورة ${folder.name}`} label={folder.name.split(' ')[0]} className="h-full w-full" rounded="rounded-[20px]" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-display text-xl font-bold text-[#F8F5EC]">{folder.name}</p>
                <p className="mt-0.5 text-[12px] text-[#E8D6A8]/80">
                  {folder.style ? `${folder.style} · ` : ''}
                  {fmt(countByReciter.get(folder.id) || 0)} تسجيل
                </p>
                {folder.bio && <p className="mt-1 max-w-2xl text-[12px] leading-relaxed text-[#E8DFC8]/75">{folder.bio}</p>}
              </div>
              {canManage && (
                <div className="flex flex-wrap gap-2">
                  <Btn variant="gold" size="sm" onClick={() => openRecording(folder.id)}>
                    <UploadCloud className="h-4 w-4" /> رفع تسجيلات
                  </Btn>
                  <Btn
                    variant="ghost"
                    size="sm"
                    className="border-[#C6A35D]/50 bg-transparent text-[#F3EFE4] hover:bg-[#E8D6A8]/10"
                    onClick={() => openFolderForm(folder)}
                  >
                    <Pencil className="h-3.5 w-3.5" /> تعديل
                  </Btn>
                  {!countByReciter.get(folder.id) && !folder.virtual && (
                    <Btn
                      variant="ghost"
                      size="sm"
                      className="border-[#A8442F]/50 bg-transparent text-[#F3D3CB] hover:bg-[#A8442F]/30"
                      onClick={() => setConfirm({ kind: 'folder', item: folder })}
                    >
                      <Trash2 className="h-3.5 w-3.5" /> حذف المجلد
                    </Btn>
                  )}
                </div>
              )}
            </div>
          </Card>

          {folderItems.length === 0 ? (
            <EmptyState
              icon={Folder}
              title="المجلد فارغ"
              note={canManage ? 'ارفع تلاوات أو دروس هذا القارئ — يمكنك اختيار عدة ملفات دفعة واحدة.' : 'لا توجد تسجيلات في هذا المجلد بعد.'}
              action={canManage ? <Btn onClick={() => openRecording(folder.id)}><UploadCloud className="h-4 w-4" /> رفع تسجيلات</Btn> : null}
            />
          ) : (
            <Card className="divide-y divide-[#C6A35D]/20 p-0">
              {folderItems.map((item, i) => {
                const active = now?.id === item.id
                return (
                  <div key={item.id} className={`group flex items-center gap-3 px-3 py-2.5 transition-colors md:px-4 ${active ? 'bg-[#0B4F3A]/[0.06]' : 'hover:bg-[#C6A35D]/[0.06]'}`}>
                    <span className="num w-6 shrink-0 text-center text-[12px] text-[#A99E8A]">{fmt(i + 1)}</span>
                    <button
                      onClick={() => play(item, folderItems)}
                      aria-label={`تشغيل ${item.title || item.surahName}`}
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full border transition-colors ${
                        active && playing ? 'border-[#0B4F3A] bg-[#0B4F3A] text-[#F8F5EC]' : 'border-[#C6A35D]/50 text-[#0B4F3A] hover:bg-[#0B4F3A] hover:text-[#F8F5EC]'
                      }`}
                    >
                      {item.type === 'video' ? <Video className="h-4 w-4" /> : active && playing ? <Pause className="h-4 w-4" /> : <Play className="ms-0.5 h-4 w-4" />}
                    </button>
                    <div className="h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-[#C6A35D]/40">
                      <Cover src={artOf(item)} alt="" label={folder.name.split(' ')[0]} className="h-full w-full" rounded="rounded-lg" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[13px] font-semibold text-[#2A2418]">{item.title || item.surahName}</p>
                      <p className="truncate text-[11px] text-[#8A7B5E]">
                        {item.category}
                        {item.surah ? ` · سورة رقم ${fmt(item.surah)}` : ''}
                        {item.size ? ` · ${prettySize(item.size)}` : ''}
                      </p>
                    </div>
                    {canManage && (
                      <button
                        onClick={() => setConfirm({ kind: 'item', item })}
                        aria-label={`حذف ${item.title || item.surahName}`}
                        className="rounded-lg p-1.5 text-[#A99E8A] opacity-0 transition-opacity hover:bg-[#A8442F]/10 hover:text-[#A8442F] focus:opacity-100 group-hover:opacity-100"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                )
              })}
            </Card>
          )}
        </div>
      ) : view === 'folders' ? (
        /* ── folder grid ── */
        visibleFolders.length === 0 ? (
          <EmptyState icon={Folder} title="لا توجد مجلدات مطابقة" note="جرّب تصنيفاً آخر أو أنشئ مجلد قارئ جديد." />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {visibleFolders.map((r, i) => (
              <button
                key={r.id}
                onClick={() => setFolderId(r.id)}
                className="rise lib-folder text-start"
                style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}
              >
                <div className="lib-folder-tab" aria-hidden="true" />
                <div className="relative flex items-center gap-3 rounded-2xl border border-[#C6A35D]/40 bg-[#FFFDF7] p-3.5 shadow-[0_18px_40px_-34px_rgba(7,61,45,0.8)]">
                  <div className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-[#C6A35D]/40">
                    <Cover src={r.photo} alt={r.name} label={String(r.name).split(' ')[0]} className="h-full w-full" rounded="rounded-xl" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-display truncate text-[14px] font-bold text-[#0B4F3A]">{r.name}</p>
                    <p className="mt-0.5 text-[11px] text-[#8A7B5E]">
                      {fmt(countByReciter.get(r.id) || 0)} تسجيل{r.style ? ` · ${r.style}` : ''}
                    </p>
                  </div>
                  <Folder className="lib-folder-icon h-5 w-5 shrink-0 text-[#C6A35D]" strokeWidth={1.6} />
                </div>
              </button>
            ))}
          </div>
        )
      ) : filtered.length === 0 ? (
        <EmptyState icon={AudioLines} title="لا توجد تسجيلات مطابقة" note="جرّب تصنيفاً آخر أو أضف تسجيلاً جديداً." />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filtered.map((item, i) => recordingCard(item, i, filtered))}
        </div>
      )}

      <Card className="mt-6 p-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionTitle title="عن المكتبة" className="mb-0" subtitle="تسجيلات المجمع التعليمية" />
          <Frieze className="h-2.5 w-24 text-[#C6A35D]/60" />
        </div>
        <div className="mt-3 flex flex-wrap gap-3">
          <div className="flex flex-1 items-start gap-2.5 rounded-xl border border-[#C6A35D]/30 bg-[#FFFDF7] px-3 py-2.5">
            <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#C6A35D]" strokeWidth={1.8} />
            <p className="text-[11px] leading-relaxed text-[#6E6453]">
              لكل قارئ ومعلم مجلد خاص. يرفع المعلم ملفاته الصوتية أو المرئية مباشرة (عدة ملفات دفعة واحدة)، أو يربط
              سورة من مصحف القارئ المسجَّل، أو يضيف رابطاً خارجياً.
            </p>
          </div>
          <div className="flex items-center gap-2 rounded-xl border border-[#0B4F3A]/20 bg-[#0B4F3A]/[0.06] px-3 py-2.5">
            <AudioLines className="h-3.5 w-3.5 text-[#0B4F3A]" />
            <span className="text-[11px] text-[#0B4F3A]">
              {fmt(items.length)} تسجيل في {fmt(reciters.length)} مجلد
            </span>
          </div>
        </div>
        <GoldDivider className="my-4" />
        <p className="text-[10px] leading-relaxed text-[#A99E8A]">الصور المعمارية من Unsplash — تصوير: {CREDITS.join(' · ')}</p>
      </Card>

      {/* ── now playing ── */}
      {now && (
        <div className="fixed inset-x-0 bottom-0 z-40 pb-[env(safe-area-inset-bottom,0px)] lg:start-[var(--side-w,0px)]">
          <div className="mx-auto max-w-[1440px] px-3 lg:px-7">
            <div className="panel-emerald player-rise mb-0 rounded-t-2xl border border-[#C6A35D]/45 px-3 py-2.5 shadow-[0_-18px_40px_-28px_rgba(7,61,45,0.9)] lg:mb-3 lg:rounded-2xl">
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex min-w-0 flex-1 items-center gap-2.5">
                  <div className="relative h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-[#C6A35D]/50">
                    <Cover src={artOf(now)} alt="" label={String(now.reciterName || '').split(' ')[0]} className="h-full w-full" rounded="rounded-lg" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="font-display truncate text-[12px] font-semibold text-[#F8F5EC]">{now.title || now.surahName}</p>
                    <p className="truncate text-[10px] text-[#E8D6A8]/85">
                      {now.reciterName}
                      {buffering ? ' · جارٍ التحميل…' : ''}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-1.5">
                  <button onClick={() => step(-1)} aria-label="التسجيل السابق" className="rounded-lg border border-[#C6A35D]/35 p-1.5 text-[#E8D6A8] hover:bg-[#E8D6A8]/10">
                    <SkipForward className="h-4 w-4" />
                  </button>
                  <button onClick={toggle} aria-label={playing ? 'إيقاف مؤقت' : 'تشغيل'} className="flex h-9 w-9 items-center justify-center rounded-full bg-[#C6A35D] text-[#2A2418]">
                    {playing ? <Pause className="h-4 w-4" /> : <Play className="ms-0.5 h-4 w-4" />}
                  </button>
                  <button onClick={() => step(1)} aria-label="التسجيل التالي" className="rounded-lg border border-[#C6A35D]/35 p-1.5 text-[#E8D6A8] hover:bg-[#E8D6A8]/10">
                    <SkipBack className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setRepeat((v) => !v)}
                    aria-label="تكرار التسجيل للحفظ"
                    aria-pressed={repeat}
                    title="تكرار التسجيل (للحفظ)"
                    className={`rounded-lg border p-1.5 ${repeat ? 'border-[#E8D6A8] bg-[#E8D6A8]/20 text-[#F8F5EC]' : 'border-[#C6A35D]/35 text-[#E8D6A8] hover:bg-[#E8D6A8]/10'}`}
                  >
                    <Repeat className="h-4 w-4" />
                  </button>
                </div>

                <div className="hidden items-center gap-2 md:flex">
                  <select
                    value={speed}
                    onChange={(e) => setSpeed(Number(e.target.value))}
                    aria-label="سرعة التشغيل"
                    className="rounded-md border border-[#C6A35D]/35 bg-transparent px-1.5 py-1 text-[11px] text-[#E8D6A8]"
                  >
                    {SPEEDS.map((s) => (
                      <option key={s} value={s} className="text-[#2A2418]">
                        {s}×
                      </option>
                    ))}
                  </select>
                  <Volume2 className="h-4 w-4 text-[#E8D6A8]" />
                  <input
                    type="range"
                    min="0"
                    max="1"
                    step="0.05"
                    value={volume}
                    onChange={(e) => setVolume(Number(e.target.value))}
                    className="h-1 w-20 accent-[#C6A35D]"
                    aria-label="مستوى الصوت"
                  />
                </div>

                <button onClick={close} aria-label="إغلاق المشغل" className="rounded-lg border border-[#C6A35D]/35 p-1.5 text-[#E8D6A8] hover:bg-[#E8D6A8]/10">
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-2 flex items-center gap-2" dir="ltr">
                <span className="num w-10 text-[10px] text-[#E8D6A8]/75">{clock(time)}</span>
                <input
                  type="range"
                  min="0"
                  max={duration || 0}
                  step="0.5"
                  value={Math.min(time, duration || 0)}
                  onChange={(e) => {
                    if (audioRef.current) audioRef.current.currentTime = Number(e.target.value)
                  }}
                  className="player-seek h-1 flex-1 accent-[#C6A35D]"
                  style={{ '--seek': `${pct}%` }}
                  aria-label="موضع التشغيل"
                  disabled={!duration}
                />
                <span className="num w-10 text-end text-[10px] text-[#E8D6A8]/75">{clock(duration)}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── video ── */}
      <Modal
        open={!!videoItem}
        onClose={() => setVideoItem(null)}
        title={videoItem?.title || videoItem?.surahName || ''}
        subtitle={videoItem?.reciterName ? `المعلم: ${videoItem.reciterName}` : ''}
        wide
      >
        {videoItem?.url ? (
          youtubeId(videoItem.url) ? (
            <div className="aspect-video overflow-hidden rounded-xl bg-black">
              <iframe
                title={videoItem.title || videoItem.surahName}
                src={`https://www.youtube-nocookie.com/embed/${youtubeId(videoItem.url)}`}
                className="h-full w-full"
                allow="accelerometer; encrypted-media; picture-in-picture; fullscreen"
                allowFullScreen
              />
            </div>
          ) : (
            <div className="space-y-2">
              <video src={videoItem.url} controls playsInline className="aspect-video w-full rounded-xl bg-black" />
              {videoItem.source === 'link' && (
                <a href={videoItem.url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 text-[12px] text-[#0B4F3A] underline">
                  <Link2 className="h-3.5 w-3.5" /> فتح الرابط الأصلي
                </a>
              )}
            </div>
          )
        ) : (
          <div className="rounded-xl border border-[#C6A35D]/35 bg-[#FFFDF7] px-4 py-6 text-center">
            <Video className="mx-auto mb-2 h-6 w-6 text-[#C6A35D]" strokeWidth={1.5} />
            <p className="font-display text-[13px] font-semibold text-[#0B4F3A]">ملف الفيديو لم يُرفع بعد</p>
            <p className="mx-auto mt-1 max-w-xs text-[11.5px] leading-relaxed text-[#6E6453]">
              هذه بطاقة درس مُدرجة في المكتبة، وبانتظار رفع الملف المرئي من إدارة المجمع عبر «إضافة تسجيل».
            </p>
          </div>
        )}
      </Modal>

      {/* ── add recording ── */}
      <Modal
        open={recOpen}
        onClose={() => !saving && setRecOpen(false)}
        title="إضافة تسجيل للمكتبة"
        subtitle="ارفع ملفات صوتية أو مرئية إلى مجلد القارئ — يمكنك اختيار عدة ملفات مرة واحدة"
        wide
        footer={
          <div className="flex items-center justify-end gap-2">
            <Btn variant="quiet" onClick={() => setRecOpen(false)} disabled={saving}>
              إلغاء
            </Btn>
            <Btn onClick={submitRecording} disabled={saving}>
              {saving ? 'جارٍ الرفع والحفظ…' : recForm.source === 'upload' && recForm.files.length > 1 ? `حفظ ${fmt(recForm.files.length)} تسجيلات` : 'حفظ التسجيل'}
            </Btn>
          </div>
        }
      >
        <form onSubmit={submitRecording} className="space-y-3.5">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="مجلد القارئ / المعلم">
              <Select value={recForm.reciterId} onChange={(e) => setRecForm({ ...recForm, reciterId: e.target.value })}>
                {reciters.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="التصنيف">
              <Select value={recForm.category} onChange={(e) => setRecForm({ ...recForm, category: e.target.value })}>
                {categories.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="النوع">
              <Select
                value={recForm.type}
                onChange={(e) =>
                  setRecForm({
                    ...recForm,
                    type: e.target.value,
                    files: [],
                    source: e.target.value === 'video' && recForm.source === 'quran' ? 'upload' : recForm.source,
                    category: e.target.value === 'video' ? 'مرئيات' : recForm.category === 'مرئيات' ? CATEGORIES[0] : recForm.category,
                  })
                }
              >
                <option value="audio">صوتي</option>
                <option value="video">مرئي (فيديو)</option>
              </Select>
            </Field>
          </div>

          <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="مصدر التسجيل">
            {[
              ['upload', 'رفع ملفات من الجهاز', UploadCloud],
              ...(recForm.type === 'audio' ? [['quran', 'سورة من مصحف القارئ', BookOpen]] : []),
              ['link', 'رابط خارجي', Link2],
            ].map(([v, label, Icon]) => (
              <button
                type="button"
                key={v}
                role="tab"
                aria-selected={recForm.source === v}
                onClick={() => setRecForm({ ...recForm, source: v })}
                className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-[12px] transition-colors ${
                  recForm.source === v ? 'border-[#0B4F3A] bg-[#0B4F3A] text-[#F8F5EC]' : 'border-[#C6A35D]/40 bg-[#FFFDF7] text-[#6E6453] hover:border-[#C6A35D]/70'
                }`}
              >
                <Icon className="h-3.5 w-3.5" /> {label}
              </button>
            ))}
          </div>

          {recForm.source === 'upload' && (
            <div className="space-y-2">
              <label
                className="lib-drop flex cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed border-[#C6A35D]/55 bg-[#FFFDF7] px-4 py-6 text-center transition-colors hover:border-[#0B4F3A]/60 hover:bg-[#0B4F3A]/[0.03]"
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault()
                  addFiles(e.dataTransfer.files)
                }}
              >
                <UploadCloud className="h-7 w-7 text-[#C6A35D]" strokeWidth={1.5} />
                <span className="text-[13px] font-semibold text-[#0B4F3A]">اسحب الملفات هنا أو اضغط للاختيار</span>
                <span className="text-[11px] text-[#8A7B5E]">
                  {recForm.type === 'video' ? 'MP4, WebM — حتى 1 جيجا للملف' : 'MP3, M4A, WAV, OGG — حتى 500 م.ب للملف · يُستنتج رقم السورة من اسم الملف مثل 067.mp3'}
                </span>
                <input
                  type="file"
                  multiple
                  accept={recForm.type === 'video' ? 'video/*' : 'audio/*'}
                  className="sr-only"
                  onChange={(e) => {
                    addFiles(e.target.files)
                    e.target.value = ''
                  }}
                />
              </label>
              {recForm.files.length > 0 && (
                <div className="max-h-56 space-y-1.5 overflow-y-auto">
                  {recForm.files.map((entry, i) => (
                    <div key={`${entry.file.name}-${i}`} className="rounded-lg border border-[#C6A35D]/30 bg-[#FFFDF7] px-2.5 py-2">
                      <div className="flex items-center gap-2">
                        <AudioLines className="h-4 w-4 shrink-0 text-[#C6A35D]" />
                        <Input
                          value={entry.title}
                          onChange={(e) =>
                            setRecForm((f) => ({
                              ...f,
                              files: f.files.map((x, j) => (j === i ? { ...x, title: e.target.value } : x)),
                            }))
                          }
                          aria-label={`عنوان الملف ${entry.file.name}`}
                          className="h-8 py-1 text-[12.5px]"
                        />
                        <span className="shrink-0 text-[10.5px] text-[#8A7B5E]">{prettySize(entry.file.size)}</span>
                        {!saving && (
                          <button
                            type="button"
                            aria-label={`إزالة ${entry.file.name}`}
                            onClick={() => setRecForm((f) => ({ ...f, files: f.files.filter((_, j) => j !== i) }))}
                            className="rounded p-1 text-[#A99E8A] hover:text-[#A8442F]"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                      {progress[i] !== undefined && <Progress value={Math.round(progress[i] * 100)} className="mt-1.5" />}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {recForm.source === 'quran' && (
            <Field label="السورة" hint="تُبث من المصحف الصوتي الكامل للقارئ المختار">
              <Select value={recForm.surah} onChange={(e) => setRecForm({ ...recForm, surah: e.target.value })}>
                {SURAHS.map((s) => (
                  <option key={s.n} value={s.n}>
                    {fmt(s.n)} — {s.name}
                  </option>
                ))}
              </Select>
            </Field>
          )}

          {recForm.source === 'link' && (
            <div className="grid gap-3 sm:grid-cols-2">
              <Field label="عنوان التسجيل">
                <Input value={recForm.title} onChange={(e) => setRecForm({ ...recForm, title: e.target.value })} placeholder="مثال: درس أحكام النون الساكنة" />
              </Field>
              <Field label="الرابط" hint="رابط ملف مباشر أو فيديو يوتيوب">
                <Input value={recForm.url} onChange={(e) => setRecForm({ ...recForm, url: e.target.value })} placeholder="https://…" dir="ltr" />
              </Field>
            </div>
          )}

          <Field label="صورة الغلاف (اختياري)" hint="إن لم تُختر تُستخدم صورة القارئ">
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-[#C6A35D]/40 bg-[#FFFDF7] px-3 py-2 text-[12px] text-[#6E6453] hover:border-[#C6A35D]/70">
              <ImagePlus className="h-4 w-4 text-[#C6A35D]" />
              <span className="truncate">{recForm.cover ? recForm.cover.name : 'اختر صورة'}</span>
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={(e) => setRecForm({ ...recForm, cover: e.target.files?.[0] || null })}
              />
            </label>
          </Field>

          {recErr && <p className="rounded-lg bg-[#A8442F]/10 px-3 py-2 text-[12px] text-[#A8442F]">{recErr}</p>}
          <p className="flex items-center gap-2 text-[11px] text-[#A99E8A]">
            <Diamond /> يظهر التسجيل مباشرة لكل حسابات المجمع في المكتبة.
          </p>
        </form>
      </Modal>

      {/* ── reciter folder ── */}
      <Modal
        open={folderOpen}
        onClose={() => !saving && setFolderOpen(false)}
        title={folderForm.id ? 'تعديل مجلد القارئ' : 'مجلد قارئ / معلم جديد'}
        subtitle="لكل قارئ أو معلم مجلد يجمع تسجيلاته"
        footer={
          <div className="flex items-center justify-end gap-2">
            <Btn variant="quiet" onClick={() => setFolderOpen(false)} disabled={saving}>
              إلغاء
            </Btn>
            <Btn onClick={submitFolder} disabled={saving}>
              {saving ? 'جارٍ الحفظ…' : 'حفظ المجلد'}
            </Btn>
          </div>
        }
      >
        <form onSubmit={submitFolder} className="space-y-3">
          <div className="flex items-center gap-3">
            <label className="relative h-20 w-20 shrink-0 cursor-pointer overflow-hidden rounded-2xl border border-dashed border-[#C6A35D]/60 bg-[#FFFDF7]">
              {folderForm.photoFile || folderForm.photo ? (
                <img
                  src={folderForm.photoFile ? URL.createObjectURL(folderForm.photoFile) : folderForm.photo}
                  alt=""
                  className="h-full w-full object-cover"
                />
              ) : (
                <span className="flex h-full w-full flex-col items-center justify-center gap-1 text-[10px] text-[#8A7B5E]">
                  <ImagePlus className="h-5 w-5 text-[#C6A35D]" /> صورة
                </span>
              )}
              <input
                type="file"
                accept="image/*"
                className="sr-only"
                aria-label="صورة القارئ"
                onChange={(e) => setFolderForm({ ...folderForm, photoFile: e.target.files?.[0] || null })}
              />
            </label>
            <div className="grid flex-1 gap-3">
              <Field label="الاسم">
                <Input value={folderForm.name} onChange={(e) => setFolderForm({ ...folderForm, name: e.target.value })} placeholder="مثال: الشيخ محمد أيوب" />
              </Field>
            </div>
          </div>
          <Field label="طريقة القراءة">
            <Select value={folderForm.style} onChange={(e) => setFolderForm({ ...folderForm, style: e.target.value })}>
              <option value="مرتل">مرتل</option>
              <option value="مجود">مجود</option>
              <option value="معلم">معلم / شارح</option>
            </Select>
          </Field>
          <Field label="نبذة (اختياري)">
            <textarea
              value={folderForm.bio}
              onChange={(e) => setFolderForm({ ...folderForm, bio: e.target.value })}
              rows={3}
              className="w-full rounded-xl border border-[#C6A35D]/40 bg-[#FFFDF7] px-3 py-2 text-[13px] text-[#2A2418] outline-none focus:border-[#0B4F3A]/60"
            />
          </Field>
          {folderErr && <p className="rounded-lg bg-[#A8442F]/10 px-3 py-2 text-[12px] text-[#A8442F]">{folderErr}</p>}
        </form>
      </Modal>

      {/* ── confirm delete ── */}
      <Modal
        open={!!confirm}
        onClose={() => setConfirm(null)}
        title={confirm?.kind === 'folder' ? 'حذف المجلد' : 'حذف التسجيل'}
        subtitle={confirm ? `«${confirm.item.title || confirm.item.surahName || confirm.item.name}» — لا يمكن التراجع عن الحذف.` : ''}
        footer={
          <div className="flex items-center justify-end gap-2">
            <Btn variant="quiet" onClick={() => setConfirm(null)}>
              إلغاء
            </Btn>
            <Btn onClick={runConfirm} className="border-[#A8442F] bg-[#A8442F] hover:bg-[#8E3826]">
              <Trash2 className="h-4 w-4" /> حذف
            </Btn>
          </div>
        }
      >
        <p className="text-[12.5px] text-[#6E6453]">سيختفي من المكتبة لجميع المستخدمين فوراً.</p>
      </Modal>
    </div>
  )
}
