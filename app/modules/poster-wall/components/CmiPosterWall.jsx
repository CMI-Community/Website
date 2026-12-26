import { PosterPreview } from "../../media/ViewportMedia"
import { RollingTrack } from "../../media/RollingTrack"
import { linkWindow } from "../../welcome/interaction";
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BackgroundRadio } from './BackgroundRadio.jsx'
import { CommunityDock } from './CommunityDock.jsx'
import { FeedbackPanel } from './FeedbackPanel.jsx'
import { createFeedbackRepository } from './feedbackRepository.js'
import { orderPosters } from '../poster-ordering'
import { comparePosterPalettes, shufflePosters } from '../poster-colors'
import { loadPosterPalettes } from './posterPaletteLoader.js'

const SORT_ORDERS = [
  { value: 'date-desc', en: 'Newest', label: '时间倒序', title: '时间倒序（未来 → 过去）' },
  { value: 'date-asc', en: 'Oldest', label: '时间正序', title: '时间正序（过去 → 未来）' },
  { value: 'random', en: 'Random', label: '随机排序', title: '随机排序' },
  { value: 'color', en: 'Color', label: '色彩排序', title: '色彩排序（按色谱）' },
]

const DIRECTIONS = [
  { value: 'left', en: 'Left', label: '向左', glyph: '←' },
  { value: 'right', en: 'Right', label: '向右', glyph: '→' },
  { value: 'up', en: 'Up', label: '向上', glyph: '↑' },
  { value: 'down', en: 'Down', label: '向下', glyph: '↓' },
]

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max)
}

function boundedNumber(value, fallback, min, max) {
  const number = Number(value)
  return Number.isFinite(number) ? clamp(number, min, max) : fallback
}

function randomSample(items, limit) {
  const pool = [...items]
  for (let index = pool.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(Math.random() * (index + 1))
    ;[pool[index], pool[swapIndex]] = [pool[swapIndex], pool[index]]
  }
  return pool.slice(0, limit)
}

function useElementSize(ref) {
  const [size, setSize] = useState({ width: 1280, height: 800 })

  useEffect(() => {
    if (!ref.current) return undefined
    const update = () => {
      const rect = ref.current.getBoundingClientRect()
      setSize({ width: rect.width, height: rect.height })
    }
    update()
    const observer = new ResizeObserver(update)
    observer.observe(ref.current)
    return () => observer.disconnect()
  }, [ref])

  return size
}

function getPosterUrl(poster, assetBase) {
  if (poster.imagePath.startsWith('/') || /^https:\/\//i.test(poster.imagePath)) {
    return poster.imagePath
  }
  const base = assetBase.endsWith('/') ? assetBase : `${assetBase}/`
  return `${base}${poster.imagePath}`
}

function splitIntoLanes(items, count) {
  const lanes = Array.from({ length: count }, () => [])
  items.forEach((item, index) => lanes[index % count].push(item))
  return lanes
}

function PosterTile({ zh, poster, assetBase, onSelect, index, eager = false, duplicate = false, windowed = false }) {
  return (
    <button
      className="cmi-poster-tile"
      type="button"
      onClick={() => onSelect(poster)}
      aria-label={`${zh ? "查看海报：" : "View poster: "}${poster.title}`}
      data-poster-key={poster.id}
      tabIndex={duplicate ? -1 : undefined}
      aria-hidden={duplicate ? 'true' : undefined}
      style={{ '--tile-index': index }}
    >
      <span className="cmi-poster-tile__image-wrap">
        {windowed ? <PosterPreview src={getPosterUrl(poster, assetBase)} /> : <img
          src={getPosterUrl(poster, assetBase)}
          alt={poster.title}
          loading={eager ? 'eager' : 'lazy'}
          decoding="async"
          draggable="false"
        />}
      </span>
      <span className="cmi-poster-tile__meta" aria-hidden="true">
        <span>{poster.publishedDate.slice(0, 4)}</span>
        <span>{poster.series.name}</span>
      </span>
    </button>
  )
}

function SynchronousFlow({ zh, posters, assetBase, direction, speed, paused, onSelect, size, windowed }) {
  const vertical = direction === 'up' || direction === 'down'
  const laneCount = vertical
    ? clamp(Math.ceil(size.width / 190), 3, 8)
    : clamp(Math.ceil(size.height / 215), 3, 5)
  const tileWidth = vertical
    ? Math.max(1, (size.width - 20 - (laneCount - 1) * 9) / laneCount)
    : Math.max(1, (size.height - 153 - (laneCount - 1) * 9) / laneCount * 0.8)
  const tileHeight = tileWidth / 0.8
  const minimumItems = vertical
    ? laneCount * (Math.ceil(Math.max(1, size.height - 153) / (tileHeight + 9)) + 1)
    : laneCount * (Math.ceil(size.width / (tileWidth + 9)) + 1)
  const repeatCount = !windowed && posters.length ? Math.max(1, Math.ceil(minimumItems / posters.length)) : 0
  const items = Array.from({ length: repeatCount }, () => posters).flat()
  const span = Math.ceil(items.length / laneCount) * ((vertical ? tileHeight : tileWidth) + 9)

  return (
    <div
      className={`cmi-flow-wall cmi-flow-wall--sync cmi-flow-wall--${vertical ? 'vertical' : 'horizontal'} cmi-flow-wall--${direction}`}
      data-paused={paused ? 'true' : 'false'}
      aria-label={zh ? `同步滚动海报墙，${DIRECTIONS.find(item => item.value === direction)?.label}` : `Synchronized poster wall, ${direction}`}
      style={{
        '--sync-lanes': laneCount,
        '--sync-tile-width': `${tileWidth}px`,
        '--duration': `${Math.max(1, span / (32 * speed))}s`,
        '--lane-delay': '0s',
      }}
    >
      {windowed ? <RollingTrack
        className="cmi-flow-track" setClass="cmi-flow-set"
        count={posters.length} lanes={laneCount} vertical={vertical}
        reverse={direction === 'right' || direction === 'down'}
        distance={() => (vertical ? tileHeight : tileWidth) + 9}
        extent={vertical ? size.height : size.width}
        seconds={((vertical ? tileHeight : tileWidth) + 9) / (32 * speed)}
        renderItem={(index, duplicate) => <PosterTile windowed zh={zh} poster={posters[index]}
          assetBase={assetBase} onSelect={onSelect} index={index} duplicate={duplicate} />}
      /> : <div className="cmi-flow-track">
        {[0, 1].map(repeat => (
          <div className="cmi-flow-set" key={repeat} aria-hidden={repeat === 1 ? 'true' : undefined}>
            {items.map((poster, index) => (
              <PosterTile
                zh={zh}
                key={`${repeat}-${index}-${poster.id}`}
                poster={poster}
                assetBase={assetBase}
                onSelect={onSelect}
                index={index}
                eager={repeat === 0 && index < minimumItems}
                duplicate={repeat === 1 || index >= posters.length}
              />
            ))}
          </div>
        ))}
      </div>}
    </div>
  )
}

function FlowWall({ zh, posters, assetBase, direction, speed, paused, onSelect, size, windowed }) {
  const vertical = direction === 'up' || direction === 'down'
  const laneCount = vertical
    ? clamp(Math.ceil(size.width / 190), 3, 8)
    : clamp(Math.ceil(size.height / 215), 3, 5)
  const lanes = useMemo(() => splitIntoLanes(posters, laneCount), [posters, laneCount])
  const length = vertical
    ? (size.width - 20 - (laneCount - 1) * 9) / laneCount / 0.8
    : Math.max(1, (size.height - (size.width <= 840 ? 197 : 153) - (laneCount - 1) * 9) / laneCount) * 0.8

  return (
    <div
      className={`cmi-flow-wall cmi-flow-wall--${vertical ? 'vertical' : 'horizontal'} cmi-flow-wall--${direction}`}
      data-paused={paused ? 'true' : 'false'}
      aria-label={zh ? `流动海报墙，${DIRECTIONS.find((item) => item.value === direction)?.label}` : `Scrolling poster wall, ${direction}`}
    >
      {lanes.map((lane, laneIndex) => (
        <div className="cmi-flow-lane" key={`${direction}-${laneIndex}`}>
          {windowed ? <RollingTrack
            className="cmi-flow-track" setClass="cmi-flow-set"
            count={lane.length} vertical={vertical}
            reverse={direction === 'right' || direction === 'down'}
            distance={() => length + 9} extent={vertical ? size.height : size.width}
            seconds={(length + 9) / ((44 - laneIndex * 3) * speed)}
            renderItem={(index, duplicate) => <PosterTile windowed zh={zh} poster={lane[index]}
              assetBase={assetBase} onSelect={onSelect} index={index} duplicate={duplicate} />}
          /> : <div
            className="cmi-flow-track"
            style={{
              '--duration': `${(72 + laneIndex * 13) / speed}s`,
              '--lane-delay': `${laneIndex * -7.3}s`,
            }}
          >
            {[0, 1].map((repeat) => (
              <div className="cmi-flow-set" key={repeat} aria-hidden={repeat === 1 ? 'true' : undefined}>
                {lane.map((poster, posterIndex) => (
                  <PosterTile
                    zh={zh}
                    key={`${repeat}-${poster.id}`}
                    poster={poster}
                    assetBase={assetBase}
                    onSelect={onSelect}
                    index={laneIndex * 20 + posterIndex}
                    eager={repeat === 0 && posterIndex < 2}
                    duplicate={repeat === 1}
                  />
                ))}
              </div>
            ))}
          </div>}
        </div>
      ))}
    </div>
  )
}

function FlipWall({ zh, posters, assetBase, paused, onSelect, size, frequency, flipSpeed, probability, batchSize, windowed }) {
  const compact = size.width < 720
  const gap = compact ? 3 : 5
  const horizontalPadding = compact ? 8 : 14
  const columns = clamp(Math.round(size.width / (compact ? 104 : 160)), 3, 10)
  const estimatedCellWidth = (size.width - horizontalPadding - gap * (columns - 1)) / columns
  const availableHeight = Math.max(300, size.height - (compact ? 216 : 146))
  const rows = clamp(Math.round(availableHeight / (estimatedCellWidth / 0.75)), 3, 6)
  const count = columns * rows
  const safeFrequency = boundedNumber(frequency, 72, 30, 120)
  const safeFlipSpeed = boundedNumber(flipSpeed, 1, 0.5, 2)
  const safeProbability = boundedNumber(probability, 18, 5, 45)
  const safeBatchSize = Math.round(boundedNumber(batchSize, 3, 1, 8))
  const flipDuration = clamp(Math.round(900 / safeFlipSpeed), 380, 1800)
  const [cells, setCells] = useState(() => [])
  const cellsRef = useRef(cells)

  useEffect(() => {
    const next = Array.from({ length: count }, (_, index) => ({
      front: index % posters.length,
      back: (Math.floor((index * posters.length) / count) + Math.ceil(posters.length / 2)) % posters.length,
      flipping: false,
      turn: 0,
    }))
    cellsRef.current = next
    setCells(next)
  }, [count, posters.length])

  useEffect(() => {
    cellsRef.current = cells
  }, [cells])

  useEffect(() => {
    if (paused || !cells.length || !posters.length) return undefined
    let timer
    let active = true

    const schedule = (retrySoon = false) => {
      const baseDelay = 60000 / safeFrequency
      const jitteredDelay = retrySoon
        ? Math.min(180, baseDelay * 0.28)
        : baseDelay * (0.86 + Math.random() * 0.28)
      timer = window.setTimeout(() => {
        if (!active) return
        const available = cellsRef.current
          .map((cell, index) => ({ cell, index }))
          .filter(({ cell }) => !cell.flipping)
        const activeCount = cellsRef.current.length - available.length
        const openSlots = Math.max(0, safeBatchSize - activeCount)
        if (!available.length || !openSlots) {
          schedule(true)
          return
        }

        const selected = randomSample(
          available.filter(() => Math.random() < safeProbability / 100),
          openSlots,
        )

        if (!selected.length) {
          schedule()
          return
        }

        const usedPosters = new Set()
        const flips = selected.map(({ cell, index }) => {
          const visiblePoster = cell.turn % 2 === 0 ? cell.front : cell.back
          let nextPoster = Math.floor(Math.random() * posters.length)
          let attempts = 0
          while ((nextPoster === visiblePoster || usedPosters.has(nextPoster)) && attempts < 8) {
            nextPoster = (nextPoster + 1 + Math.floor(Math.random() * 7)) % posters.length
            attempts += 1
          }
          usedPosters.add(nextPoster)
          return { index, nextPoster, targetTurn: cell.turn + 1 }
        })
        const flipsByIndex = new Map(flips.map((flip) => [flip.index, flip]))

        setCells((currentCells) => {
          const nextCells = currentCells.map((cell, index) => {
            const flip = flipsByIndex.get(index)
            if (!flip || cell.flipping) return cell
            return cell.turn % 2 === 0
              ? { ...cell, back: flip.nextPoster, flipping: true, turn: flip.targetTurn }
              : { ...cell, front: flip.nextPoster, flipping: true, turn: flip.targetTurn }
          })
          cellsRef.current = nextCells
          return nextCells
        })

        flips.forEach(({ index: selectedIndex, targetTurn }) => {
          window.setTimeout(() => {
            setCells((currentCells) => {
              const nextCells = currentCells.map((cell, index) =>
                index === selectedIndex && cell.turn === targetTurn ? { ...cell, flipping: false } : cell,
              )
              cellsRef.current = nextCells
              return nextCells
            })
          }, flipDuration + 80)
        })
        schedule()
      }, jitteredDelay)
    }

    schedule()
    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [paused, posters, cells.length, safeFrequency, safeProbability, safeBatchSize, flipDuration])

  const activeCount = cells.filter((cell) => cell.flipping).length

  return (
    <div
      className="cmi-flip-wall"
      style={{ '--flip-columns': columns, '--flip-rows': rows, '--flip-duration': `${flipDuration}ms` }}
      data-paused={paused ? 'true' : 'false'}
      data-active-count={activeCount}
      data-probability={safeProbability}
      data-batch-size={safeBatchSize}
      aria-label={zh ? `动态翻转静态海报墙，每分钟 ${safeFrequency} 个节拍，单卡概率 ${safeProbability}%，最多同时翻动 ${safeBatchSize} 张，速度 ${safeFlipSpeed} 倍` : "Rotating poster wall"}
    >
      {cells.map((cell, index) => {
        const front = posters[cell.front % posters.length]
        const back = posters[cell.back % posters.length]
        const visible = cell.turn % 2 === 0 ? front : back
        if (!front || !back) return null
        return (
          <button
            className={`cmi-flip-cell ${cell.flipping ? 'is-flipping' : ''}`}
            type="button"
            key={index}
            onClick={() => onSelect(visible)}
            aria-label={`${zh ? "查看海报：" : "View poster: "}${visible.title}`}
            data-poster-key={visible.id}
            data-turn={cell.turn}
          >
            <span
              className="cmi-flip-cell__inner"
              style={{ '--flip-rotation': `${cell.turn * 180}deg` }}
            >
              <span className="cmi-flip-cell__face cmi-flip-cell__front">
                {windowed ? (cell.flipping || visible === front) && <PosterPreview src={getPosterUrl(front, assetBase)} />
                  : <img src={getPosterUrl(front, assetBase)} alt="" loading={index < columns * 2 ? 'eager' : 'lazy'} />}
              </span>
              <span className="cmi-flip-cell__face cmi-flip-cell__back">
                {windowed ? (cell.flipping || visible === back) && <PosterPreview src={getPosterUrl(back, assetBase)} />
                  : <img src={getPosterUrl(back, assetBase)} alt="" loading="lazy" />}
              </span>
            </span>
          </button>
        )
      })}
    </div>
  )
}

function DetailDrawer({ zh, poster, assetBase, onClose, onHomepage }) {
  const drawerRef = useRef(null)

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    // Focusing the animated drawer during slide-in can scroll the entire
    // document and put its close button under the sticky site navigation.
    const trigger = document.activeElement
    const overflow = document.body.style.overflow
    if (onHomepage) document.body.style.overflow = 'hidden'
    drawerRef.current?.focus({ preventScroll: true })
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      if (onHomepage) {
        document.body.style.overflow = overflow
        if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true })
      }
    }
  }, [onClose, onHomepage])

  if (!poster) return null
  const issueLabel = poster.series.issue ? (zh ? `第 ${poster.series.issue} 期` : `#${poster.series.issue}`) : (zh ? '社区活动' : 'Community event')

  return (
    <div className="cmi-detail-layer">
      <button className="cmi-detail-backdrop" type="button" aria-label={zh ? "关闭详情" : "Close details"} onClick={onClose} />
      <aside
        className="cmi-detail"
        role="dialog"
        aria-modal="true"
        aria-labelledby="cmi-detail-title"
        tabIndex="-1"
        ref={drawerRef}
      >
        <header className="cmi-detail__header">
          <p>CMI LIVING ARCHIVE</p>
          <button type="button" data-cm-dismiss="" onClick={onClose} aria-label={zh ? "关闭海报详情" : "Close poster details"}>
            <span>{zh ? "关闭" : "Close"}</span>
            <b aria-hidden="true">×</b>
          </button>
        </header>

        <figure className="cmi-detail__poster">
          <img src={getPosterUrl(poster, assetBase)} alt={poster.title} />
          <figcaption>
            {zh ? "档案编号" : "Archive ID"}<br />{poster.id}
          </figcaption>
        </figure>

        <div className="cmi-detail__content">
          <div className="cmi-detail__kicker">
            <span>{poster.publishedDate.replaceAll('-', '.')}</span>
            <span>{poster.category}</span>
          </div>
          <h2 id="cmi-detail-title">{poster.title}</h2>

          <dl className="cmi-detail__facts">
            <div>
              <dt>{zh ? "活动时间" : "Date"}</dt>
              <dd>{poster.eventTime}</dd>
            </div>
            <div>
              <dt>{zh ? "发起 / 组织" : "Organizer"}</dt>
              <dd>{poster.initiator}</dd>
            </div>
            <div>
              <dt>{zh ? "系列" : "Series"}</dt>
              <dd>{poster.series.name} · {issueLabel}</dd>
            </div>
            <div>
              <dt>{zh ? "微信发布" : "Published on WeChat"}</dt>
              <dd>{poster.publishedAt}</dd>
            </div>
          </dl>

          <section className="cmi-detail__section">
            <p className="cmi-detail__eyebrow">{zh ? "内容提要 / ABSTRACT" : "Summary"}</p>
            <p className="cmi-detail__summary">{poster.summary}</p>
          </section>

          <a className="cmi-detail__source" href={poster.articleUrl} {...linkWindow(poster.articleUrl)}>
            <span>{zh ? "打开微信原文" : "View on WeChat"}</span>
            <span aria-hidden="true">↗</span>
          </a>
        </div>
      </aside>
    </div>
  )
}

/**
 * 可独立嵌入的 CMI 社区历史海报墙。
 *
 * @param {object} props
 * @param {boolean} [props.visible=true] Animate only while visible.
 * @param {boolean} [props.near=true] Mount tiles only near the viewport.
 * @param {boolean} [props.windowed=false] Use bounded tracks for the embedded wall.
 * @param {boolean} [props.zh=true] Show Chinese controls.
 * @param {Array<object>} props.posters 海报数据；图片文件名是每条数据的主键。
 * @param {string} props.assetBase 优化后海报图片的公共路径。
 * @param {string} [props.logoUrl='/brand/cmi-community-logo.png'] CMI 社区 Logo 的公共路径。
 * @param {'flow'|'flip'} [props.initialMode='flow'] 初始显示模式。
 * @param {'left'|'right'|'up'|'down'} [props.initialDirection='up'] 初始流动方向。
 * @param {'sync'|'differential'} [props.initialScrollStyle='sync'] 同步或差速滚动。
 * @param {'date-desc'|'date-asc'|'random'|'color'} [props.initialSortOrder='date-desc'] 活动时间排序。
 * @param {number} [props.initialSpeed=1] 初始速度倍率。
 * @param {number} [props.initialFlipFrequency=72] 翻转墙每分钟的概率检查节拍数。
 * @param {number} [props.initialFlipSpeed=1] 翻转动画速度倍率。
 * @param {number} [props.initialFlipProbability=18] 每个节拍中，单张卡片触发翻动的概率百分比。
 * @param {number} [props.initialFlipBatchSize=3] 同一时刻允许翻动的最大卡片数。
 * @param {string} [props.officialAccountQrUrl='/social/cmi-official-account-qr.jpg'] CMI 公众号二维码。
 * @param {object} [props.socialLinks] 社区外部入口，可覆盖 Discord、Bilibili、小红书、Reddit、GitHub 与微信号。
 * @param {object} [props.feedbackRepository] 留言数据适配器；未传入时连接同域 Cloudflare D1 API。
 * @param {boolean} [props.showCommunityLinks=true] 是否展示左下角社区入口。
 * @param {boolean} [props.showFeedback=true] 是否展示导航栏留言入口。
 * @param {boolean} [props.showBackgroundRadio=true] 是否展示 Lofi Girl 背景电台入口。
 * @param {string} [props.lofiChannel='lofigirl'] Lofi Girl 官方 Twitch 频道名。
 * @param {string} [props.lofiChannelUrl='https://www.twitch.tv/lofigirl'] 官方频道链接。
 * @param {boolean} [props.showControls=true] 是否展示内置控制器。
 * @param {string|number} [props.height='100svh'] 组件高度，可在官网板块中设为 `720px` 等值。
 * @param {(poster: object) => void} [props.onPosterSelect] 海报打开回调。
 * @param {string} [props.className=''] 传给组件根节点的附加类名。
 */
export function CmiPosterWall({
  zh = true,
  visible = true,
  near = true,
  windowed = false,
  posters,
  assetBase = '/posters/',
  logoUrl = '/brand/cmi-community-logo.png',
  initialMode = 'flow',
  initialDirection = 'up',
  initialScrollStyle = 'sync',
  initialSortOrder = 'date-desc',
  initialSpeed = 1,
  initialFlipFrequency = 72,
  initialFlipSpeed = 1,
  initialFlipProbability = 18,
  initialFlipBatchSize = 3,
  officialAccountQrUrl = '/social/cmi-official-account-qr.jpg',
  socialLinks,
  feedbackRepository,
  showCommunityLinks = true,
  showFeedback = true,
  showBackgroundRadio = true,
  lofiChannel = 'lofigirl',
  lofiChannelUrl = 'https://www.twitch.tv/lofigirl',
  showControls = true,
  height = '100svh',
  onPosterSelect,
  className = '',
}) {
  const rootRef = useRef(null)
  const size = useElementSize(rootRef)
  const [mode, setMode] = useState(initialMode)
  const [direction, setDirection] = useState(initialDirection)
  const [scrollStyle, setScrollStyle] = useState(initialScrollStyle)
  const [sortOrder, setSortOrder] = useState(initialSortOrder)
  const [randomSeed, setRandomSeed] = useState(1)
  const [palettes, setPalettes] = useState(() => new Map())
  const [paletteProgress, setPaletteProgress] = useState(null)
  const [paletteAttempt, setPaletteAttempt] = useState(0)
  const [speed, setSpeed] = useState(() => boundedNumber(initialSpeed, 1, 0.55, 1.8))
  const [flipFrequency, setFlipFrequency] = useState(() => boundedNumber(initialFlipFrequency, 72, 30, 120))
  const [flipSpeed, setFlipSpeed] = useState(() => boundedNumber(initialFlipSpeed, 1, 0.5, 2))
  const [flipProbability, setFlipProbability] = useState(() =>
    boundedNumber(initialFlipProbability, 18, 5, 45),
  )
  const [flipBatchSize, setFlipBatchSize] = useState(() =>
    Math.round(boundedNumber(initialFlipBatchSize, 3, 1, 8)),
  )
  const [paused, setPaused] = useState(false)
  const [selected, setSelected] = useState(null)
  const [feedbackOpen, setFeedbackOpen] = useState(false)
  const [controlsOpen, setControlsOpen] = useState(false)

  const resolvedFeedbackRepository = useMemo(
    () => feedbackRepository || createFeedbackRepository(),
    [feedbackRepository],
  )

  useEffect(() => {
    if (sortOrder !== 'color' || !visible) return undefined
    let cancelled = false
    setPaletteProgress({ completed: 0, total: posters.length, failed: 0 })
    loadPosterPalettes(posters, assetBase, progress => {
      if (!cancelled) setPaletteProgress(progress)
    }, () => cancelled).then(result => {
      if (!cancelled) setPalettes(result)
    })
    return () => { cancelled = true }
  }, [posters, assetBase, sortOrder, paletteAttempt, visible])

  const orderedPosters = useMemo(() => {
    const chronological = orderPosters(posters, sortOrder === 'date-asc' ? 'date-asc' : 'date-desc')
    if (sortOrder === 'random') return shufflePosters(chronological, randomSeed)
    if (sortOrder === 'color') return chronological.sort((a, b) => comparePosterPalettes(palettes.get(a.id), palettes.get(b.id)))
    return chronological
  }, [posters, sortOrder, randomSeed, palettes])

  const chooseSort = value => {
    if (value === 'random') setRandomSeed(crypto.getRandomValues(new Uint32Array(1))[0])
    setSortOrder(value)
  }

  const selectPoster = useCallback((poster) => {
    setFeedbackOpen(false)
    setControlsOpen(false)
    setSelected(poster)
    onPosterSelect?.(poster)
  }, [onPosterSelect])

  const openFeedback = () => {
    setSelected(null)
    setControlsOpen(false)
    setFeedbackOpen(true)
  }

  const closeFeedback = useCallback(() => setFeedbackOpen(false), [])
  const closeDetail = useCallback(() => setSelected(null), [])
  const FlowDisplay = scrollStyle === 'sync' ? SynchronousFlow : FlowWall

  return (
    <section
      className={`cmi-poster-wall ${className}`}
      ref={rootRef}
      style={{ height }}
      data-mode={mode}
      data-sort-order={sortOrder}
      data-scroll-style={scrollStyle}
      aria-label={zh ? "CMI Community Event Poster Museum 海报墙" : "CMI Community poster wall"}
    >
      <div className="cmi-poster-wall__grain" aria-hidden="true" />
      <header className="cmi-archive-head">
        <div className="cmi-archive-head__brand">
          <img src={logoUrl} alt={zh ? "CMI 社区 Logo" : "CMI Community logo"} />
          <h1 aria-label="CMI Community｜Event Poster Museum，2023–2026">
            <span className="cmi-archive-head__main-title">
              <span className="cmi-archive-head__name">CMI Community</span>
              <span className="cmi-archive-head__divider" aria-hidden="true" />
              <span className="cmi-archive-head__title">Event Poster Museum</span>
            </span>
            <span className="cmi-archive-head__years">2023–2026</span>
          </h1>
        </div>
        <div className="cmi-archive-head__actions">
          {showBackgroundRadio && (
            <BackgroundRadio channel={lofiChannel} channelUrl={lofiChannelUrl} />
          )}
          {showFeedback && (
            <button
              className="cmi-feedback-entry"
              type="button"
              onClick={feedbackOpen ? closeFeedback : openFeedback}
              aria-expanded={feedbackOpen}
              aria-controls="cmi-feedback-title"
            >
              <span aria-hidden="true">＋</span>
              {zh ? "留言" : "Feedback"}
            </button>
          )}
        </div>
      </header>

      {showControls && (
        <>
          {controlsOpen && (
            <button
              className="cmi-controls-backdrop"
              type="button"
              aria-label={zh ? "收起显示设置" : "Hide settings"}
              onClick={() => setControlsOpen(false)}
            />
          )}
          <button
            className="cmi-controls-entry"
            type="button"
            onClick={() => setControlsOpen((value) => !value)}
            aria-expanded={controlsOpen}
            aria-controls="cmi-wall-controls"
          >
            <span>{controlsOpen ? (zh ? '收起' : 'Hide') : (zh ? '设置' : 'Settings')}</span>
            <b aria-hidden="true">{controlsOpen ? '×' : '＋'}</b>
          </button>
          <nav
            className="cmi-wall-controls"
            id="cmi-wall-controls"
            aria-label={zh ? "海报墙显示设置" : "Poster settings"}
            data-mode={mode}
            data-mobile-open={controlsOpen ? 'true' : 'false'}
          >
          <div className="cmi-control-group cmi-control-group--mode" role="group" aria-label={zh ? "显示模式" : "Mode"}>
            <button type="button" aria-pressed={mode === 'flow'} className={mode === 'flow' ? 'is-active' : ''} onClick={() => setMode('flow')}>
              {zh ? "流动墙" : "Scroll"}
            </button>
            <button type="button" aria-pressed={mode === 'flip'} className={mode === 'flip' ? 'is-active' : ''} onClick={() => setMode('flip')}>
              {zh ? "翻转墙" : "Flip"}
            </button>
          </div>

          <div className="cmi-sort-control" role="group" aria-label={zh ? "活动排序" : "Sort events"}>
            <span>{zh ? "排序" : "Sort"}</span>
            <div className="cmi-sort-options">
              {SORT_ORDERS.map(order => (
                <button key={order.value} type="button" title={zh ? order.title : order.en} aria-label={zh ? order.title : order.en}
                  aria-pressed={sortOrder === order.value} className={sortOrder === order.value ? 'is-active' : ''}
                  onClick={() => chooseSort(order.value)}>{zh ? order.label : order.en}</button>
              ))}
            </div>
            {sortOrder === 'random' && <button type="button" className="cmi-sort-again" onClick={() => chooseSort('random')}>{zh ? "重新打乱" : "Shuffle"}</button>}
            {sortOrder === 'color' && (
              <span className="cmi-color-status" role="status" aria-live="polite">
                {!paletteProgress || paletteProgress.completed < paletteProgress.total
                  ? `${zh ? "正在分析色彩" : "Analyzing colors"} ${paletteProgress?.completed ?? 0}/${posters.length}`
                  : `${zh ? "红 → 紫 · 黑白灰" : "Red → violet · Grayscale"}${paletteProgress.failed ? ` · ${paletteProgress.failed} ${zh ? "张未能分析" : "unavailable"}` : ''}`}
                {paletteProgress?.failed > 0 && paletteProgress.completed === paletteProgress.total && (
                  <button type="button" onClick={() => setPaletteAttempt(value => value + 1)}>{zh ? "重试分析" : "Retry"}</button>
                )}
              </span>
            )}
          </div>

          {mode === 'flow' && (
            <>
              <div className="cmi-control-group cmi-control-group--scroll" role="group" aria-label={zh ? "滚动方式" : "Scrolling style"}>
                <button type="button" aria-pressed={scrollStyle === 'sync'} className={scrollStyle === 'sync' ? 'is-active' : ''} onClick={() => setScrollStyle('sync')}>
                  {zh ? "同步滚动" : "In sync"}
                </button>
                <button type="button" aria-pressed={scrollStyle === 'differential'} className={scrollStyle === 'differential' ? 'is-active' : ''} onClick={() => setScrollStyle('differential')}>
                  {zh ? "差速滚动" : "Variable"}
                </button>
              </div>
              <div className="cmi-control-group cmi-control-group--direction" aria-label={zh ? "流动方向" : "Direction"}>
                {DIRECTIONS.map((item) => (
                  <button
                    type="button"
                    key={item.value}
                    className={direction === item.value ? 'is-active' : ''}
                    onClick={() => setDirection(item.value)}
                    aria-pressed={direction === item.value}
                    aria-label={zh ? item.label : item.en}
                    title={zh ? item.label : item.en}
                  >
                    {item.glyph}
                  </button>
                ))}
              </div>
              <label className="cmi-speed-control">
                <span>{zh ? "流速" : "Speed"}</span>
                <input
                  type="range"
                  min="0.55"
                  max="1.8"
                  step="0.05"
                  value={speed}
                  onChange={(event) => setSpeed(boundedNumber(event.target.value, speed, 0.55, 1.8))}
                />
              </label>
            </>
          )}

          {mode === 'flip' && (
            <div className="cmi-flip-tuning" aria-label={zh ? "翻转动画设置" : "Flip settings"}>
              <label className="cmi-tune-control">
                <span>{zh ? "节拍" : "Rate"} <output>{flipFrequency} {zh ? '轮/分' : 'rpm'}</output></span>
                <input
                  type="range"
                  min="30"
                  max="120"
                  step="6"
                  value={flipFrequency}
                  aria-label={zh ? "翻动频率" : "Flip rate"}
                  onChange={(event) =>
                    setFlipFrequency(boundedNumber(event.target.value, flipFrequency, 30, 120))
                  }
                />
              </label>
              <label className="cmi-tune-control">
                <span>{zh ? "单卡概率" : "Chance"} <output>{flipProbability}%</output></span>
                <input
                  type="range"
                  min="5"
                  max="45"
                  step="1"
                  value={flipProbability}
                  aria-label={zh ? "单卡翻动概率" : "Flip probability"}
                  onChange={(event) =>
                    setFlipProbability(boundedNumber(event.target.value, flipProbability, 5, 45))
                  }
                />
              </label>
              <label className="cmi-tune-control">
                <span>{zh ? "同时翻动" : "Batch"} <output>{flipBatchSize} {zh ? '张' : 'posters'}</output></span>
                <input
                  type="range"
                  min="1"
                  max="8"
                  step="1"
                  value={flipBatchSize}
                  aria-label={zh ? "同时翻动数量" : "Batch size"}
                  onChange={(event) =>
                    setFlipBatchSize(Math.round(boundedNumber(event.target.value, flipBatchSize, 1, 8)))
                  }
                />
              </label>
              <label className="cmi-tune-control">
                <span>{zh ? "翻速" : "Speed"} <output>{flipSpeed.toFixed(1)}×</output></span>
                <input
                  type="range"
                  min="0.5"
                  max="2"
                  step="0.1"
                  value={flipSpeed}
                  aria-label={zh ? "翻动速度" : "Flip speed"}
                  onChange={(event) => setFlipSpeed(boundedNumber(event.target.value, flipSpeed, 0.5, 2))}
                />
              </label>
            </div>
          )}

          <button className="cmi-pause-control" type="button" aria-pressed={paused} onClick={() => setPaused((value) => !value)}>
            <span aria-hidden="true">{paused ? '▶' : 'Ⅱ'}</span>
            {paused ? (zh ? '继续' : 'Resume') : (zh ? '暂停' : 'Pause')}
          </button>
          </nav>
        </>
      )}

      <main className="cmi-wall-stage">
        {near && (mode === 'flow' ? (
          <FlowDisplay
            zh={zh}
            key={`${sortOrder}-${scrollStyle}-${direction}`}
            posters={orderedPosters}
            assetBase={assetBase}
            direction={direction}
            speed={speed}
            windowed={windowed}
            paused={!visible || paused || Boolean(selected) || feedbackOpen}
            onSelect={selectPoster}
            size={size}
          />
        ) : (
          <FlipWall
            zh={zh}
            key={`${sortOrder}-${sortOrder === 'random' ? randomSeed : 0}-${sortOrder === 'color' ? palettes.size : 0}`}
            posters={orderedPosters}
            assetBase={assetBase}
            windowed={windowed}
            paused={!visible || paused || Boolean(selected) || feedbackOpen}
            onSelect={selectPoster}
            size={size}
            frequency={flipFrequency}
            flipSpeed={flipSpeed}
            probability={flipProbability}
            batchSize={flipBatchSize}
          />
        ))}
      </main>

      {showCommunityLinks && (
        <CommunityDock qrUrl={officialAccountQrUrl} links={socialLinks} />
      )}

      {selected && (
        <DetailDrawer
          zh={zh}
          poster={selected}
          assetBase={assetBase}
          onClose={closeDetail}
          onHomepage={windowed}
        />
      )}

      {feedbackOpen && (
        <FeedbackPanel repository={resolvedFeedbackRepository} onClose={closeFeedback} />
      )}
    </section>
  )
}
