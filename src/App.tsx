import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Circle,
  Download,
  FilePlus2,
  ImagePlus,
  Layers,
  Redo2,
  Save,
  Shapes,
  Square,
  Trash2,
  Type,
  Undo2,
  Upload,
} from 'lucide-react'
import { type ChangeEvent, type PointerEvent as ReactPointerEvent, type ReactNode, useMemo, useRef, useState } from 'react'
import './App.css'

const STORAGE_KEY = 'canvas-editor-document'
const CANVAS_WIDTH = 1080
const CANVAS_HEIGHT = 1350

type ElementKind = 'text' | 'shape' | 'image'
type ShapeKind = 'rect' | 'ellipse'
type TextAlign = 'left' | 'center' | 'right'

type BaseElement = {
  id: string
  type: ElementKind
  x: number
  y: number
  width: number
  height: number
  opacity: number
  rotation: number
}

type TextElement = BaseElement & {
  type: 'text'
  text: string
  fill: string
  fontSize: number
  fontWeight: number
  align: TextAlign
}

type ShapeElement = BaseElement & {
  type: 'shape'
  shape: ShapeKind
  fill: string
  stroke: string
  strokeWidth: number
  radius: number
}

type ImageElement = BaseElement & {
  type: 'image'
  src: string
}

type CanvasElement = TextElement | ShapeElement | ImageElement

type Design = {
  id: string
  name: string
  width: number
  height: number
  background: string
  elements: CanvasElement[]
}

type HistoryState = {
  past: Design[]
  future: Design[]
}

type DragMode = 'move' | 'resize-nw' | 'resize-ne' | 'resize-sw' | 'resize-se'

type Interaction = {
  mode: DragMode
  elementId: string
  startX: number
  startY: number
  startElement: CanvasElement
}

const colors = ['#101828', '#f04438', '#f79009', '#12b76a', '#0ba5ec', '#7a5af8', '#f8f4e9', '#ffffff']

const photoTile =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent(`
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 480">
  <defs>
    <linearGradient id="sky" x1="0" x2="1" y1="0" y2="1">
      <stop offset="0" stop-color="#81c7d4"/>
      <stop offset="0.52" stop-color="#d8e8d3"/>
      <stop offset="1" stop-color="#f2b66d"/>
    </linearGradient>
  </defs>
  <rect width="640" height="480" fill="url(#sky)"/>
  <circle cx="512" cy="104" r="58" fill="#fff5b8"/>
  <path d="M0 390 L160 215 L288 360 L430 188 L640 420 L640 480 L0 480 Z" fill="#334e68"/>
  <path d="M160 215 L216 279 L188 262 L136 306 Z" fill="#f8fafc" opacity=".9"/>
  <path d="M430 188 L506 272 L456 250 L398 294 Z" fill="#f8fafc" opacity=".82"/>
</svg>`)

const templates: Design[] = [
  {
    id: 'studio-pitch',
    name: 'Studio Pitch',
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
    background: '#f8f4e9',
    elements: [
      makeShape('rect', 92, 104, 896, 296, '#101828', '#101828', 0, 42),
      makeText('Design systems that ship.', 142, 150, 760, 170, '#ffffff', 72, 800, 'left'),
      makeText('Sprint notes / Q3', 146, 310, 410, 54, '#fdb022', 32, 700, 'left'),
      makeShape('ellipse', 704, 536, 260, 260, '#0ba5ec', '#0ba5ec', 0, 0),
      makeShape('rect', 122, 564, 568, 388, '#ffffff', '#e4e7ec', 6, 34),
      makeText('Prototype faster with focused editing tools and clean handoff exports.', 174, 642, 470, 188, '#344054', 42, 650, 'left'),
      makeShape('rect', 124, 1024, 830, 134, '#f04438', '#f04438', 0, 26),
      makeText('Launch Review', 182, 1062, 488, 58, '#ffffff', 44, 800, 'left'),
    ],
  },
  {
    id: 'product-card',
    name: 'Product Card',
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
    background: '#eaf5f0',
    elements: [
      makeShape('rect', 78, 82, 924, 1186, '#ffffff', '#d0d5dd', 8, 46),
      makeImage(142, 148, 796, 540, photoTile),
      makeText('Field Kit', 164, 748, 360, 82, '#101828', 78, 850, 'left'),
      makeText('A tactile identity set for launches, pitch decks, and campaign pages.', 168, 858, 680, 132, '#475467', 40, 600, 'left'),
      makeShape('rect', 166, 1064, 244, 78, '#12b76a', '#12b76a', 0, 24),
      makeText('Ready', 210, 1084, 160, 44, '#ffffff', 34, 800, 'center'),
      makeShape('ellipse', 798, 1036, 94, 94, '#f79009', '#f79009', 0, 0),
    ],
  },
  {
    id: 'event-poster',
    name: 'Event Poster',
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
    background: '#101828',
    elements: [
      makeShape('rect', 104, 98, 872, 500, '#1d2939', '#344054', 4, 38),
      makeShape('ellipse', 144, 158, 320, 320, '#7a5af8', '#7a5af8', 0, 0),
      makeShape('ellipse', 604, 252, 228, 228, '#fdb022', '#fdb022', 0, 0),
      makeText('NIGHT SHIFT', 136, 670, 806, 150, '#ffffff', 98, 900, 'left'),
      makeText('Creative ops, live demos, and practical sessions.', 144, 832, 700, 116, '#d0d5dd', 42, 650, 'left'),
      makeShape('rect', 146, 1070, 346, 82, '#ffffff', '#ffffff', 0, 22),
      makeText('Jul 24 / Seoul', 184, 1092, 270, 42, '#101828', 34, 800, 'center'),
    ],
  },
]

function uid(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

function makeText(
  text: string,
  x: number,
  y: number,
  width: number,
  height: number,
  fill: string,
  fontSize: number,
  fontWeight: number,
  align: TextAlign,
): TextElement {
  return {
    id: uid('text'),
    type: 'text',
    x,
    y,
    width,
    height,
    opacity: 1,
    rotation: 0,
    text,
    fill,
    fontSize,
    fontWeight,
    align,
  }
}

function makeShape(
  shape: ShapeKind,
  x: number,
  y: number,
  width: number,
  height: number,
  fill: string,
  stroke: string,
  strokeWidth: number,
  radius: number,
): ShapeElement {
  return {
    id: uid('shape'),
    type: 'shape',
    x,
    y,
    width,
    height,
    opacity: 1,
    rotation: 0,
    shape,
    fill,
    stroke,
    strokeWidth,
    radius,
  }
}

function makeImage(x: number, y: number, width: number, height: number, src: string): ImageElement {
  return {
    id: uid('image'),
    type: 'image',
    x,
    y,
    width,
    height,
    opacity: 1,
    rotation: 0,
    src,
  }
}

function cloneDesign(design: Design): Design {
  return {
    ...design,
    id: uid('design'),
    elements: design.elements.map((element) => ({ ...element, id: uid(element.type) })),
  }
}

function blankDesign(): Design {
  return {
    id: uid('design'),
    name: 'Untitled',
    width: CANVAS_WIDTH,
    height: CANVAS_HEIGHT,
    background: '#ffffff',
    elements: [
      makeText('Untitled design', 132, 152, 720, 104, '#101828', 70, 800, 'left'),
      makeShape('rect', 132, 316, 380, 238, '#0ba5ec', '#0ba5ec', 0, 32),
    ],
  }
}

function loadInitialDesign() {
  const saved = window.localStorage.getItem(STORAGE_KEY)

  if (!saved) {
    return cloneDesign(templates[0])
  }

  try {
    const parsed = JSON.parse(saved) as { design?: Design }
    return parsed.design ? parsed.design : cloneDesign(templates[0])
  } catch {
    return cloneDesign(templates[0])
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

function wrapText(text: string, maxCharacters: number) {
  const lines: string[] = []

  text.split('\n').forEach((paragraph) => {
    const words = paragraph.split(' ')
    let line = ''

    words.forEach((word) => {
      const candidate = line ? `${line} ${word}` : word
      if (candidate.length > maxCharacters && line) {
        lines.push(line)
        line = word
      } else {
        line = candidate
      }
    })

    lines.push(line)
  })

  return lines
}

function App() {
  const [design, setDesign] = useState<Design>(loadInitialDesign)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [history, setHistory] = useState<HistoryState>({ past: [], future: [] })
  const [notice, setNotice] = useState('Ready')
  const svgRef = useRef<SVGSVGElement | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)
  const interactionRef = useRef<Interaction | null>(null)

  const selectedElement = useMemo(
    () => design.elements.find((element) => element.id === selectedId) ?? null,
    [design.elements, selectedId],
  )

  function commit(nextDesign: Design, nextSelection = selectedId) {
    setHistory((current) => ({
      past: [...current.past.slice(-39), design],
      future: [],
    }))
    setDesign(nextDesign)
    setSelectedId(nextSelection)
  }

  function updateElement(id: string, updater: (element: CanvasElement) => CanvasElement) {
    commit({
      ...design,
      elements: design.elements.map((element) => (element.id === id ? updater(element) : element)),
    })
  }

  function addElement(element: CanvasElement) {
    commit(
      {
        ...design,
        elements: [...design.elements, element],
      },
      element.id,
    )
  }

  function applyTemplate(template: Design) {
    const nextDesign = cloneDesign(template)
    commit(nextDesign, nextDesign.elements[0]?.id ?? null)
    setNotice(template.name)
  }

  function newDesign() {
    const nextDesign = blankDesign()
    commit(nextDesign, nextDesign.elements[0]?.id ?? null)
    setNotice('New design')
  }

  function undo() {
    if (!history.past.length) {
      return
    }

    const previous = history.past[history.past.length - 1]
    setHistory({
      past: history.past.slice(0, -1),
      future: [design, ...history.future],
    })
    setDesign(previous)
    setSelectedId(previous.elements[0]?.id ?? null)
    setNotice('Undo')
  }

  function redo() {
    if (!history.future.length) {
      return
    }

    const next = history.future[0]
    setHistory({
      past: [...history.past, design],
      future: history.future.slice(1),
    })
    setDesign(next)
    setSelectedId(next.elements[0]?.id ?? null)
    setNotice('Redo')
  }

  function saveDesign() {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ design, savedAt: new Date().toISOString() }))
    setNotice('Saved')
  }

  function loadDesign() {
    const saved = window.localStorage.getItem(STORAGE_KEY)
    if (!saved) {
      setNotice('No saved file')
      return
    }

    try {
      const parsed = JSON.parse(saved) as { design?: Design }
      if (!parsed.design) {
        setNotice('No saved file')
        return
      }

      commit(parsed.design, parsed.design.elements[0]?.id ?? null)
      setNotice('Loaded')
    } catch {
      setNotice('Load failed')
    }
  }

  function deleteSelected() {
    if (!selectedId) {
      return
    }

    commit(
      {
        ...design,
        elements: design.elements.filter((element) => element.id !== selectedId),
      },
      null,
    )
    setNotice('Deleted')
  }

  function pointerToCanvas(event: ReactPointerEvent<SVGElement>) {
    const svg = svgRef.current
    if (!svg) {
      return { x: 0, y: 0 }
    }

    const bounds = svg.getBoundingClientRect()
    const scaleX = design.width / bounds.width
    const scaleY = design.height / bounds.height

    return {
      x: (event.clientX - bounds.left) * scaleX,
      y: (event.clientY - bounds.top) * scaleY,
    }
  }

  function beginInteraction(event: ReactPointerEvent<SVGElement>, element: CanvasElement, mode: DragMode) {
    event.preventDefault()
    event.stopPropagation()
    const point = pointerToCanvas(event)
    interactionRef.current = {
      mode,
      elementId: element.id,
      startX: point.x,
      startY: point.y,
      startElement: element,
    }

    setHistory((current) => ({
      past: [...current.past.slice(-39), design],
      future: [],
    }))
    setSelectedId(element.id)
  }

  function updateInteraction(event: ReactPointerEvent<SVGSVGElement>) {
    const interaction = interactionRef.current
    if (!interaction) {
      return
    }

    const point = pointerToCanvas(event)
    const deltaX = point.x - interaction.startX
    const deltaY = point.y - interaction.startY
    const nextElement = resizeOrMove(interaction.startElement, interaction.mode, deltaX, deltaY)

    setDesign((current) => ({
      ...current,
      elements: current.elements.map((element) => (element.id === interaction.elementId ? nextElement : element)),
    }))
  }

  function endInteraction() {
    if (interactionRef.current) {
      interactionRef.current = null
      setNotice('Updated')
    }
  }

  function handleImageUpload(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''

    if (!file) {
      return
    }

    const reader = new FileReader()
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        addElement(makeImage(220, 250, 640, 430, reader.result))
        setNotice('Image added')
      }
    }
    reader.readAsDataURL(file)
  }

  async function exportPng() {
    const svg = svgRef.current
    if (!svg) {
      return
    }

    const copy = svg.cloneNode(true) as SVGSVGElement
    copy.querySelectorAll('[data-export-hidden="true"]').forEach((node) => node.remove())
    copy.setAttribute('xmlns', 'http://www.w3.org/2000/svg')
    copy.setAttribute('width', String(design.width))
    copy.setAttribute('height', String(design.height))

    const serialized = new XMLSerializer().serializeToString(copy)
    const image = new Image()
    const canvas = document.createElement('canvas')
    canvas.width = design.width
    canvas.height = design.height
    const context = canvas.getContext('2d')

    if (!context) {
      return
    }

    image.onload = () => {
      context.drawImage(image, 0, 0)
      const link = document.createElement('a')
      link.download = `${design.name.replace(/\s+/g, '-').toLowerCase() || 'design'}.png`
      link.href = canvas.toDataURL('image/png')
      link.click()
      setNotice('PNG exported')
    }
    image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark">
            <Layers size={20} aria-hidden="true" />
          </div>
          <div>
            <p className="eyebrow">CanvasEditor</p>
            <input
              aria-label="Design name"
              className="title-input"
              value={design.name}
              onChange={(event) => commit({ ...design, name: event.target.value })}
            />
          </div>
        </div>

        <div className="top-actions" aria-label="Document actions">
          <IconButton label="Undo" onClick={undo} disabled={!history.past.length}>
            <Undo2 size={18} aria-hidden="true" />
          </IconButton>
          <IconButton label="Redo" onClick={redo} disabled={!history.future.length}>
            <Redo2 size={18} aria-hidden="true" />
          </IconButton>
          <IconButton label="Save" onClick={saveDesign}>
            <Save size={18} aria-hidden="true" />
          </IconButton>
          <IconButton label="Load" onClick={loadDesign}>
            <Upload size={18} aria-hidden="true" />
          </IconButton>
          <button className="primary-action" type="button" onClick={exportPng}>
            <Download size={18} aria-hidden="true" />
            PNG
          </button>
        </div>
      </header>

      <section className="workspace">
        <aside className="library panel" aria-label="Library">
          <div className="panel-header">
            <h2>Templates</h2>
            <button className="compact-button" type="button" onClick={newDesign}>
              <FilePlus2 size={17} aria-hidden="true" />
              New
            </button>
          </div>

          <div className="template-list">
            {templates.map((template) => (
              <button className="template-button" type="button" key={template.id} onClick={() => applyTemplate(template)}>
                <MiniPreview design={template} />
                <span>{template.name}</span>
              </button>
            ))}
          </div>

          <h2>Elements</h2>
          <div className="tool-grid">
            <button type="button" onClick={() => addElement(makeText('Text block', 170, 220, 500, 90, '#101828', 54, 800, 'left'))}>
              <Type size={19} aria-hidden="true" />
              Text
            </button>
            <button type="button" onClick={() => addElement(makeShape('rect', 210, 300, 360, 220, '#7a5af8', '#7a5af8', 0, 28))}>
              <Square size={19} aria-hidden="true" />
              Rect
            </button>
            <button type="button" onClick={() => addElement(makeShape('ellipse', 260, 300, 280, 280, '#f79009', '#f79009', 0, 0))}>
              <Circle size={19} aria-hidden="true" />
              Oval
            </button>
            <button type="button" onClick={() => fileInputRef.current?.click()}>
              <ImagePlus size={19} aria-hidden="true" />
              Image
            </button>
          </div>
          <input ref={fileInputRef} className="file-input" type="file" accept="image/*" onChange={handleImageUpload} />
        </aside>

        <section className="stage-wrap" aria-label="Canvas stage">
          <div className="stage-topline">
            <span>{notice}</span>
            <span>
              {design.elements.length} layers / {design.width}x{design.height}
            </span>
          </div>

          <div className="canvas-frame">
            <svg
              ref={svgRef}
              className="canvas"
              viewBox={`0 0 ${design.width} ${design.height}`}
              role="img"
              aria-label="Editable design canvas"
              onPointerMove={updateInteraction}
              onPointerUp={endInteraction}
              onPointerCancel={endInteraction}
              onPointerLeave={endInteraction}
              onPointerDown={() => setSelectedId(null)}
            >
              <rect width={design.width} height={design.height} fill={design.background} />
              {design.elements.map((element) => (
                <ElementNode
                  key={element.id}
                  element={element}
                  selected={element.id === selectedId}
                  onSelect={(event) => beginInteraction(event, element, 'move')}
                  onResize={(event, mode) => beginInteraction(event, element, mode)}
                />
              ))}
            </svg>
          </div>
        </section>

        <aside className="inspector panel" aria-label="Inspector">
          <div className="panel-header">
            <h2>Inspector</h2>
            <IconButton label="Delete" onClick={deleteSelected} disabled={!selectedElement}>
              <Trash2 size={17} aria-hidden="true" />
            </IconButton>
          </div>

          <label className="field-label">
            Background
            <ColorControl value={design.background} onChange={(value) => commit({ ...design, background: value })} />
          </label>

          {selectedElement ? (
            <ElementInspector element={selectedElement} onChange={(updater) => updateElement(selectedElement.id, updater)} />
          ) : (
            <div className="empty-state">
              <Shapes size={26} aria-hidden="true" />
              <span>No layer selected</span>
            </div>
          )}
        </aside>
      </section>
    </main>
  )
}

function resizeOrMove(element: CanvasElement, mode: DragMode, deltaX: number, deltaY: number): CanvasElement {
  if (mode === 'move') {
    return {
      ...element,
      x: clamp(element.x + deltaX, -element.width + 48, CANVAS_WIDTH - 48),
      y: clamp(element.y + deltaY, -element.height + 48, CANVAS_HEIGHT - 48),
    }
  }

  let x = element.x
  let y = element.y
  let width = element.width
  let height = element.height

  if (mode.includes('e')) {
    width = Math.max(48, element.width + deltaX)
  }
  if (mode.includes('s')) {
    height = Math.max(48, element.height + deltaY)
  }
  if (mode.includes('w')) {
    width = Math.max(48, element.width - deltaX)
    x = element.x + element.width - width
  }
  if (mode.includes('n')) {
    height = Math.max(48, element.height - deltaY)
    y = element.y + element.height - height
  }

  return { ...element, x, y, width, height }
}

function IconButton({
  children,
  disabled = false,
  label,
  onClick,
}: {
  children: ReactNode
  disabled?: boolean
  label: string
  onClick: () => void
}) {
  return (
    <button className="icon-button" type="button" aria-label={label} title={label} onClick={onClick} disabled={disabled}>
      {children}
    </button>
  )
}

function MiniPreview({ design }: { design: Design }) {
  return (
    <svg viewBox={`0 0 ${design.width} ${design.height}`} aria-hidden="true">
      <rect width={design.width} height={design.height} fill={design.background} />
      {design.elements.slice(0, 5).map((element) => {
        if (element.type === 'text') {
          return (
            <rect
              key={element.id}
              x={element.x}
              y={element.y}
              width={element.width}
              height={Math.min(element.height, element.fontSize * 1.2)}
              fill={element.fill}
              opacity={element.opacity}
              rx="10"
            />
          )
        }

        if (element.type === 'image') {
          return <rect key={element.id} x={element.x} y={element.y} width={element.width} height={element.height} fill="#98a2b3" rx="24" />
        }

        return element.shape === 'ellipse' ? (
          <ellipse
            key={element.id}
            cx={element.x + element.width / 2}
            cy={element.y + element.height / 2}
            rx={element.width / 2}
            ry={element.height / 2}
            fill={element.fill}
            opacity={element.opacity}
          />
        ) : (
          <rect
            key={element.id}
            x={element.x}
            y={element.y}
            width={element.width}
            height={element.height}
            fill={element.fill}
            opacity={element.opacity}
            rx={element.radius}
          />
        )
      })}
    </svg>
  )
}

function ElementNode({
  element,
  onResize,
  onSelect,
  selected,
}: {
  element: CanvasElement
  onResize: (event: ReactPointerEvent<SVGElement>, mode: DragMode) => void
  onSelect: (event: ReactPointerEvent<SVGElement>) => void
  selected: boolean
}) {
  return (
    <g className="canvas-layer" opacity={element.opacity} transform={`rotate(${element.rotation} ${element.x + element.width / 2} ${element.y + element.height / 2})`}>
      <g onPointerDown={onSelect}>
        {element.type === 'text' && <TextSvg element={element} />}
        {element.type === 'shape' && <ShapeSvg element={element} />}
        {element.type === 'image' && <ImageSvg element={element} />}
      </g>

      {selected && (
        <g data-export-hidden="true" className="selection-layer">
          <rect x={element.x} y={element.y} width={element.width} height={element.height} fill="none" stroke="#0ba5ec" strokeWidth="4" strokeDasharray="14 10" />
          {(['resize-nw', 'resize-ne', 'resize-sw', 'resize-se'] as DragMode[]).map((mode) => {
            const x = mode.includes('w') ? element.x : element.x + element.width
            const y = mode.includes('n') ? element.y : element.y + element.height
            return (
              <rect
                key={mode}
                className={`resize-handle ${mode}`}
                x={x - 13}
                y={y - 13}
                width="26"
                height="26"
                rx="6"
                fill="#ffffff"
                stroke="#0ba5ec"
                strokeWidth="5"
                onPointerDown={(event) => onResize(event, mode)}
              />
            )
          })}
        </g>
      )}
    </g>
  )
}

function TextSvg({ element }: { element: TextElement }) {
  const maxCharacters = Math.max(8, Math.floor(element.width / (element.fontSize * 0.52)))
  const lines = wrapText(element.text, maxCharacters).slice(0, Math.max(1, Math.floor(element.height / (element.fontSize * 1.12))))
  const anchor = element.align === 'center' ? 'middle' : element.align === 'right' ? 'end' : 'start'
  const textX = element.align === 'center' ? element.x + element.width / 2 : element.align === 'right' ? element.x + element.width : element.x

  return (
    <text x={textX} y={element.y + element.fontSize} fill={element.fill} fontSize={element.fontSize} fontWeight={element.fontWeight} textAnchor={anchor} dominantBaseline="alphabetic">
      {lines.map((line, index) => (
        <tspan key={`${line}-${index}`} x={textX} dy={index === 0 ? 0 : element.fontSize * 1.12}>
          {line}
        </tspan>
      ))}
    </text>
  )
}

function ShapeSvg({ element }: { element: ShapeElement }) {
  if (element.shape === 'ellipse') {
    return (
      <ellipse
        cx={element.x + element.width / 2}
        cy={element.y + element.height / 2}
        rx={element.width / 2}
        ry={element.height / 2}
        fill={element.fill}
        stroke={element.stroke}
        strokeWidth={element.strokeWidth}
      />
    )
  }

  return (
    <rect
      x={element.x}
      y={element.y}
      width={element.width}
      height={element.height}
      fill={element.fill}
      stroke={element.stroke}
      strokeWidth={element.strokeWidth}
      rx={element.radius}
    />
  )
}

function ImageSvg({ element }: { element: ImageElement }) {
  return <image x={element.x} y={element.y} width={element.width} height={element.height} href={element.src} preserveAspectRatio="xMidYMid slice" />
}

function ElementInspector({
  element,
  onChange,
}: {
  element: CanvasElement
  onChange: (updater: (element: CanvasElement) => CanvasElement) => void
}) {
  const alignmentOptions = [
    { value: 'left' as TextAlign, icon: <AlignLeft size={17} aria-hidden="true" /> },
    { value: 'center' as TextAlign, icon: <AlignCenter size={17} aria-hidden="true" /> },
    { value: 'right' as TextAlign, icon: <AlignRight size={17} aria-hidden="true" /> },
  ]

  return (
    <div className="inspector-stack">
      {element.type === 'text' && (
        <>
          <label className="field-label">
            Text
            <textarea value={element.text} onChange={(event) => onChange((current) => ({ ...current, text: event.target.value } as CanvasElement))} />
          </label>
          <label className="field-label">
            Fill
            <ColorControl value={element.fill} onChange={(value) => onChange((current) => ({ ...current, fill: value } as CanvasElement))} />
          </label>
          <label className="field-label">
            Size
            <input
              type="range"
              min="18"
              max="120"
              value={element.fontSize}
              onChange={(event) => onChange((current) => ({ ...current, fontSize: Number(event.target.value) } as CanvasElement))}
            />
          </label>
          <div className="segmented" aria-label="Text alignment">
            {alignmentOptions.map(({ icon, value }) => (
              <button
                key={value}
                type="button"
                className={element.align === value ? 'active' : ''}
                aria-label={`Align ${value}`}
                onClick={() => onChange((current) => ({ ...current, align: value } as CanvasElement))}
              >
                {icon}
              </button>
            ))}
          </div>
        </>
      )}

      {element.type === 'shape' && (
        <>
          <label className="field-label">
            Fill
            <ColorControl value={element.fill} onChange={(value) => onChange((current) => ({ ...current, fill: value } as CanvasElement))} />
          </label>
          <label className="field-label">
            Stroke
            <ColorControl value={element.stroke} onChange={(value) => onChange((current) => ({ ...current, stroke: value } as CanvasElement))} />
          </label>
          <label className="field-label">
            Radius
            <input
              type="range"
              min="0"
              max="80"
              value={element.radius}
              disabled={element.shape === 'ellipse'}
              onChange={(event) => onChange((current) => ({ ...current, radius: Number(event.target.value) } as CanvasElement))}
            />
          </label>
        </>
      )}

      <div className="measure-grid">
        <NumberField label="X" value={Math.round(element.x)} onChange={(value) => onChange((current) => ({ ...current, x: value } as CanvasElement))} />
        <NumberField label="Y" value={Math.round(element.y)} onChange={(value) => onChange((current) => ({ ...current, y: value } as CanvasElement))} />
        <NumberField label="W" value={Math.round(element.width)} onChange={(value) => onChange((current) => ({ ...current, width: Math.max(24, value) } as CanvasElement))} />
        <NumberField label="H" value={Math.round(element.height)} onChange={(value) => onChange((current) => ({ ...current, height: Math.max(24, value) } as CanvasElement))} />
      </div>

      <label className="field-label">
        Opacity
        <input
          type="range"
          min="0.1"
          max="1"
          step="0.05"
          value={element.opacity}
          onChange={(event) => onChange((current) => ({ ...current, opacity: Number(event.target.value) } as CanvasElement))}
        />
      </label>
    </div>
  )
}

function NumberField({ label, onChange, value }: { label: string; onChange: (value: number) => void; value: number }) {
  return (
    <label>
      <span>{label}</span>
      <input type="number" value={value} onChange={(event) => onChange(Number(event.target.value))} />
    </label>
  )
}

function ColorControl({ onChange, value }: { onChange: (value: string) => void; value: string }) {
  return (
    <div className="color-control">
      <input type="color" value={value} aria-label="Custom color" onChange={(event) => onChange(event.target.value)} />
      <div className="swatches" aria-label="Color swatches">
        {colors.map((color) => (
          <button
            key={color}
            type="button"
            aria-label={color}
            className={value.toLowerCase() === color ? 'selected' : ''}
            style={{ background: color }}
            onClick={() => onChange(color)}
          />
        ))}
      </div>
    </div>
  )
}

export default App
