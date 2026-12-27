import { useState, useRef, useEffect } from 'react'
import { toast } from 'sonner'
import {
  api,
  ApiError,
  base,

  err,
  type Doc,
  type Variant,
  type Space,
  type Asset,
  type Version,
} from './studio'

export function useStudio() {
  const [spaces, setSpaces] = useState<Space[]>([]),
    [space, setSpace] = useState<Space>(),
    [docs, setDocs] = useState<Doc[]>([]),
    [assets, setAssets] = useState<Asset[]>([]),
    [doc, setDoc] = useState<Doc>()
  const [status, setStatus] = useState('加载中'),
    [fatal, setFatal] = useState(''),
    [conflict, setConflict] = useState(false),
    [busy, setBusy] = useState(false)
  const curr = useRef<Doc>(),
    sid = useRef(''),
    dirty = useRef(false),
    timer = useRef(0),
    saving = useRef<Promise<void>>(),
    switching = useRef(false)
  const [vstamp, bump] = useState(0)
  const [epoch, remount] = useState(0)
  function display(next?: Doc) {
    curr.current = next
    setDoc(next)
    dirty.current = false
    setConflict(false)
    setStatus('已保存')
    remount((n) => n + 1)
    if (next) localStorage.setItem('active:' + sid.current, next.id)
  }
  function replace(d: Doc) {
    setDocs((prev) => [d, ...prev.filter((x) => x.id !== d.id)])
  }
  function patch(changes: Partial<Doc>) {
    if (!curr.current || switching.current) return
    curr.current = { ...curr.current, ...changes }
    setDoc(curr.current)
    dirty.current = true
    setStatus('待保存')
    clearTimeout(timer.current)
    timer.current = window.setTimeout(() => {
      void flush().catch(() => {})
    }, 700)
  }
  async function flush(): Promise<void> {
    clearTimeout(timer.current)
    if (saving.current) {
      await saving.current
      return flush()
    }
    if (!dirty.current || !curr.current) return
    const request = curr.current
    setStatus('保存中')
    saving.current = api<Doc>(base(sid.current) + '/docs/' + request.id, request, 'PUT')
      .then((saved) => {
        const newer = curr.current !== request
        curr.current = newer
          ? { ...curr.current!, revision: saved.revision, updatedAt: saved.updatedAt }
          : saved
        replace(saved)
        setDoc(curr.current)
        dirty.current = newer
        setStatus(newer ? '待保存' : '已保存')
      })
      .catch((e) => {
        if (e instanceof ApiError && e.status === 409) setConflict(true)
        setStatus('保存失败')
        err(e)
        throw e
      })
      .finally(() => {
        saving.current = undefined
      })
    await saving.current
    if (dirty.current) await flush()
  }
  async function locked(operation: () => Promise<void>, bypass = false) {
    if (switching.current) return
    switching.current = true
    setBusy(true)
    try {
      if (!bypass) await flush()
      await operation()
    } catch (e) {
      if (status !== '保存失败') err(e)
    } finally {
      switching.current = false
      setBusy(false)
    }
  }
  async function enter(next: Space) {
    const path = base(next.id)
    const [list, items] = await Promise.all([api<Doc[]>(path + '/docs'), api<Asset[]>(path + '/assets')])
    setSpace({ ...next, seeded: true })
    sid.current = next.id
    setDocs(list)
    setAssets(items)
    localStorage.setItem('space', next.id)
    const active=list.find((d) => d.id === localStorage.getItem('active:' + next.id)) || list[0]
    display(active ? await api<Doc>(path + '/docs/' + active.id) : undefined)
  }
  async function init() {
    const list = await api<Space[]>('/api/workspaces')
    await enter(list.find((w) => w.id === localStorage.getItem('space')) || list[0])
    setSpaces(list.map((w) => (w.id === sid.current ? { ...w, seeded: true } : w)))
  }
  // The mount effect uses the same mutable document and write queue throughout.
  const initial = useRef({ init, flush })
  useEffect(() => {
    const { init, flush } = initial.current
    void init().catch((e) => setFatal(e.message))
    const leave = (e: BeforeUnloadEvent) => {
      if (dirty.current) {
        e.preventDefault()
        e.returnValue = true
      }
    }
    const hide = () => {
      if (document.hidden && dirty.current) void flush().catch(() => {})
    }
    window.addEventListener('beforeunload', leave)
    document.addEventListener('visibilitychange', hide)
    return () => {
      window.removeEventListener('beforeunload', leave)
      document.removeEventListener('visibilitychange', hide)
    }
  }, [])
  async function createSpace(name: string) {
    await locked(async () => {
      const next = await api<Space>('/api/workspaces', { name })
      setSpaces((p) => [...p, next])
      await enter(next)
    })
  }
  async function select(id: string) {
    await locked(async () => {
      const d = await api<Doc>(base(sid.current) + '/docs/' + id)
      setDocs((prev) => prev.map((x) => (x.id === id ? d : x)))
      display(d)
    })
  }
  async function create(input: Partial<Doc> = {}, rescue = false) {
    await locked(async () => {
      const d = await api<Doc>(base(sid.current) + '/docs', input)
      replace(d)
      display(d)
    }, rescue)
  }
  async function version(label = '') {
    await flush()
    const active = curr.current!
    const v = await api<Version>(base(sid.current) + '/docs/' + active.id + '/versions', {
      label,
      revision: active.revision,
    })
    bump((i) => i + 1)
    return v
  }
  async function restore(id: string) {
    await locked(async () => {
      const d = await api<Doc>(base(sid.current) + '/docs/' + curr.current!.id + '/restore', {
        versionId: id,
        revision: curr.current!.revision,
      })
      replace(d)
      display(d)
      toast.success('已恢复为新版本，之前的内容仍在版本记录里')
    })
  }
  async function applyPair(d: Doc, drafts: Record<'wechat' | 'xhs', Variant>) {
    if (curr.current?.id !== d.id || curr.current.revision !== d.revision || dirty.current)
      throw new Error('文稿已改变，请重新读取后再试。')
    const updated = await api<Doc>(base(sid.current) + '/docs/' + d.id + '/variants', {
      revision: d.revision,
      ...drafts,
    })
    replace(updated)
    curr.current = updated
    setDoc(updated)
    bump((i) => i + 1)
    setStatus('已保存')
  }
  async function addAsset(input: Partial<Asset>, at = sid.current) {
    const a = await api<Asset>(base(at) + '/assets', input)
    if (at === sid.current) setAssets((list) => [a, ...list])
    return a
  }
  async function refresh() {
    await locked(async () => {
      await enter({ ...space!, seeded: true })
      toast.success('已刷新私有文稿')
    })
  }
  return {
    vstamp,
    spaces,
    space,
    docs,
    assets,
    doc,
    epoch,
    patch,
    flush,
    enter: (w: Space) => locked(() => enter(w)),
    createSpace,
    create,
    select,
    version,
    restore,
    addAsset,
    applyPair,
    refresh,
    status,
    fatal,
    busy,
    conflict,
    curr,
  }
}
export type Studio = ReturnType<typeof useStudio>
