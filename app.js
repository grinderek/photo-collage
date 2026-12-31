import { layouts, frames } from './layouts.js'
import { icon } from './icons.js'

const $ = id => document.getElementById(id)
const defaults = { gap: 10, radius: 8, color: '#ffffff' }
const colors = {
  '#ffffff': 'Белый', '#262530': 'Графитовый', '#e3dcff': 'Лавандовый',
  '#ffdae5': 'Розовый', '#ffe8c8': 'Персиковый', '#ccefe2': 'Мятный', '#d2e7ff': 'Голубой'
}
const clamp = (n, min, max) => Math.max(min, Math.min(n, max))
const makePhoto = image => ({ image, zoom: 1, x: .5, y: .5 })
let state = { photos: [], demo: true, format: '1:1', template: 0, ...defaults }
let selected = -1
let loading = false
let gesture = null
const past = [], future = []
let timer

function notify(text) {
  clearTimeout(timer)
  $('toast').textContent = text
  $('toast').hidden = false
  timer = setTimeout(() => $('toast').hidden = true, 3300)
}

// Snapshots share the decoded images. Only crop coordinates change while dragging.
function snapshot() {
  return { ...state, photos: state.photos.map(photo => ({ ...photo })) }
}
function record(previous = snapshot()) {
  past.push(previous)
  if (past.length > 30) past.shift()
  // Keep history bounded even after several full imports.
  while (new Set(past.flatMap(s => s.photos.map(p => p.image))).size > 18) past.shift()
  future.length = 0
  historyControls()
}
function restore(from, to) {
  if (!from.length || loading || gesture) return
  to.push(snapshot())
  state = from.pop()
  selected = -1
  render()
}
function historyControls() {
  $('undo').disabled = loading || !past.length
  $('redo').disabled = loading || !future.length
}
$('undo').onclick = () => restore(past, future)
$('redo').onclick = () => restore(future, past)

const count = () => Math.max(2, state.photos.length)
const layout = () => layouts[count()][state.template]
const ratio = () => {
  const [w, h] = state.format.split(':').map(Number)
  return w / h
}
function dimensions(longEdge) {
  const r = ratio()
  return [Math.round(longEdge * Math.min(1, r)), Math.round(longEdge / Math.max(1, r))]
}
function geometry(w, h) {
  const unit = Math.min(w, h) / 720
  return { cells: frames(layout(), w, h, state.gap * unit), radius: state.radius * unit }
}
function scaled(photo, w, h) {
  const { image, zoom } = photo
  const factor = Math.max(w / image.width, h / image.height) * zoom
  return [image.width * factor, image.height * factor]
}
function paint(canvas) {
  const { width, height } = canvas
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = state.color
  ctx.fillRect(0, 0, width, height)
  const { cells, radius } = geometry(width, height)
  ctx.imageSmoothingQuality = 'high'
  state.photos.forEach((photo, i) => {
    const [x, y, w, h] = cells[i]
    const [dw, dh] = scaled(photo, w, h)
    ctx.save()
    ctx.beginPath()
    if (!radius && !state.gap) {
      ctx.rect(Math.round(x), Math.round(y), Math.round(x+w)-Math.round(x), Math.round(y+h)-Math.round(y))
    } else {
      ctx.roundRect(x, y, w, h, radius)
    }
    ctx.clip()
    ctx.drawImage(photo.image, x - (dw - w) * photo.x, y - (dh - h) * photo.y, dw, dh)
    ctx.restore()
  })
}

function resize() {
  const stage = document.querySelector('.stage')
  const available = stage.clientWidth - 2 * parseFloat(getComputedStyle(stage).paddingLeft)
  const edge = Math.min(available / Math.min(1, ratio()), stage.clientHeight * Math.max(1, ratio()), 1100)
  const [w, h] = dimensions(Math.max(1, edge))
  Object.assign($('paper').style, { width: w + 'px', height: h + 'px' })
  const canvas = $('canvas')
  const [cw, ch] = dimensions(Math.round(Math.min(2400, edge * Math.max(2, devicePixelRatio))))
  if (canvas.width !== cw || canvas.height !== ch) {
    canvas.width = cw
    canvas.height = ch
  }
  draw()
}
function draw() {
  paint($('canvas'))
  const { cells, radius } = geometry($('paper').clientWidth, $('paper').clientHeight)
  for (const [i, el] of Array.from($('cells').children).entries()) {
    const [x, y, w, h] = cells[i]
    Object.assign(el.style, { left: x+'px', top: y+'px', width: w+'px', height: h+'px', borderRadius: radius+'px' })
  }
}
function renderCells() {
  $('cells').replaceChildren()
  layout().forEach((_, i) => {
    const cell = document.createElement('button')
    cell.className = 'cell'
    cell.dataset.index = i
    if (state.photos[i]) {
      cell.setAttribute('aria-label', 'Редактировать фото ' + (i + 1))
      cell.onpointerdown = e => beginDrag(e, i)
      cell.onpointermove = moveDrag
      cell.onpointerup = endDrag
      cell.onpointercancel = cancelDrag
      cell.onlostpointercapture = cancelDrag
      cell.onclick = e => { if (!e.detail) select(i) }
    } else {
      cell.classList.add('empty')
      cell.innerHTML = icon('plus') + 'Добавить фото'
      cell.onclick = () => choose()
    }
    $('cells').append(cell)
  })
}
function renderTemplates() {
  const n = count()
  if (+$('templates').dataset.count !== n) {
    $('templates').dataset.count = n
    $('templates').replaceChildren()
    layouts[n].forEach((template, i) => {
      const button = document.createElement('button')
      button.setAttribute('aria-label', 'Шаблон ' + (i+1))
      const rects = frames(template, 54, 46, 3).map(([x,y,w,h]) =>
        `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="2.5"/>`)
      button.innerHTML = '<svg aria-hidden="true" viewBox="2 2 50 42" preserveAspectRatio="none">' + rects.join('') + '</svg>'
      button.onclick = () => {
        if (state.template !== i) {
          record()
          state.template = i
          select(-1)
          renderTemplates()
          draw()
        }
      }
      $('templates').append(button)
    })
  }
  Array.from($('templates').children).forEach((button, i) => button.setAttribute('aria-pressed', i === state.template))
}
function renderPhotos() {
  $('photos').replaceChildren()
  $('count').textContent = state.photos.length
  state.photos.forEach(({ image }, i) => {
    const thumb = document.createElement('div')
    thumb.className = 'thumb'
    const show = document.createElement('button')
    show.setAttribute('aria-label', 'Выбрать фото ' + (i+1))
    const preview = document.createElement('canvas')
    preview.width = preview.height = 160
    const size = Math.min(image.width, image.height)
    preview.getContext('2d').drawImage(image, (image.width-size)/2, (image.height-size)/2, size, size, 0, 0, 160, 160)
    const img = new Image()
    img.alt = ''
    img.src = preview.toDataURL()
    show.append(img)
    show.onclick = () => {
      select(selected === i ? -1 : i)
      if (selected !== -1 && matchMedia('(max-width:760px)').matches) window.scrollTo({ top: 0 })
    }
    const erase = document.createElement('button')
    erase.className = 'erase'
    erase.setAttribute('aria-label', 'Убрать фото ' + (i+1))
    erase.innerHTML = icon('close')
    erase.onclick = () => remove(i)
    thumb.append(show, erase)
    $('photos').append(thumb)
  })
}
function select(index) {
  selected = index
  const photo = state.photos[index]
  $('general').hidden = !!photo
  $('editing').hidden = !photo
  if (photo) {
    $('scale').textContent = Math.round(photo.zoom * 100) + '%'
    $('less').disabled = photo.zoom <= 1
    $('more').disabled = photo.zoom >= 4
  }
  document.querySelectorAll('.cell, .thumb button:first-child').forEach((el) => {
    const i = el.classList.contains('cell') ? +el.dataset.index : Array.from($('photos').children).indexOf(el.parentElement)
    el.classList.toggle('active', index === i)
  })
  $('hintText').textContent = photo ? 'Двигайте фото внутри рамки для кадрирования' :
    state.photos.length < 2 ? 'Для коллажа нужно от 2 до 9 фото' : 'Перетащите фото, чтобы поменять их местами'
}
function render() {
  historyControls()
  $('format').value = state.format
  $('formatName').textContent = $('format').selectedOptions[0].text
  const [w,h] = dimensions(16)
  Object.assign($('shape').style, { width: w+'px', height: h+'px' })
  $('clear').disabled = !state.photos.length
  $('shuffle').disabled = $('download').disabled = state.photos.length < 2
  $('add').disabled = loading || state.photos.length >= 9
  $('add').lastChild.textContent = state.photos.length >= 9 ? 'Максимум 9 фото' : 'Добавить фото'
  renderPhotos()
  renderTemplates()
  renderCells()
  styles()
  resize()
  select(selected)
}
function swap(i,j) {
  const photos = state.photos
  ;[photos[i], photos[j]] = [photos[j], photos[i]]
}
function beginDrag(e, i) {
  if (e.button !== 0 || gesture || loading) return
  const el = e.currentTarget
  el.setPointerCapture(e.pointerId)
  gesture = { id: e.pointerId, i, startX: e.clientX, startY: e.clientY, prev: snapshot(), target: i }
}
function moveDrag(e) {
  if (gesture?.id !== e.pointerId) return
  const { i, prev, startX, startY } = gesture
  const dx = e.clientX - startX, dy = e.clientY - startY
  if (!gesture.dragging && Math.hypot(dx, dy) < 5) return
  gesture.dragging = true
  const el = e.currentTarget
  const rect = el.getBoundingClientRect()
  const original = prev.photos[i]
  const [dw, dh] = scaled(original, rect.width, rect.height)
  const target = document.elementFromPoint(e.clientX, e.clientY)?.closest('.cell:not(.empty)')
  gesture.target = target ? Number(target.dataset.index) : i
  for (const cell of $('cells').children) cell.classList.toggle('over', el !== cell && target === cell)
  const p = state.photos[i]
  p.x = dw - rect.width > .1 && gesture.target === i ? clamp(original.x - dx / (dw - rect.width), 0, 1) : original.x
  p.y = dh - rect.height > .1 && gesture.target === i ? clamp(original.y - dy / (dh - rect.height), 0, 1) : original.y
  paint($('canvas'))
}
function endDrag(e) {
  if (gesture?.id !== e.pointerId) return
  const { i, prev, target, dragging } = gesture
  gesture = null
  if (!dragging) return select(selected === i ? -1 : i)
  if (target !== i) {
    record(prev)
    swap(i, target)
    selected = -1
    render()
  } else {
    const p = state.photos[i]
    if (prev.photos[i].x !== p.x || prev.photos[i].y !== p.y) record(prev)
    select(i)
  }
}
function cancelDrag(e) {
  if (gesture?.id !== e.pointerId) return
  state = gesture.prev
  gesture = null
  render()
}
function zoom(step) {
  const p = state.photos[selected]
  if (!p) return
  record()
  p.zoom = clamp(p.zoom + step, 1, 4)
  select(selected)
  draw()
}
$('less').onclick = () => zoom(-.25)
$('more').onclick = () => zoom(.25)
$('done').onclick = () => select(-1)
$('remove').onclick = () => remove(selected)
$('replace').onclick = () => choose(selected)
$('clear').onclick = () => {
  record()
  state.photos = []
  state.demo = false
  state.template = 0
  selected = -1
  render()
}
$('format').onchange = e => {
  record()
  state.format = e.target.value
  render()
}
$('shuffle').onclick = () => {
  record()
  for (let i = state.photos.length - 1; i > 0; i--) swap(i, Math.floor(Math.random() * i))
  render()
}
document.querySelector('.workspace').addEventListener('click', e => {
  if (!e.target.closest('.cell,.toolbar')) select(-1)
})
document.addEventListener('keydown', e => {
  if ($('export').open || loading || gesture) return
  if (e.key === 'Escape') select(-1)
  if (e.ctrlKey || e.metaKey) {
    if (e.code === 'KeyZ' || e.code === 'KeyY') {
      e.preventDefault()
      if (e.shiftKey || e.code === 'KeyY') $('redo').click()
      else $('undo').click()
    }
  }
})
function remove(i) {
  record()
  state.photos.splice(i, 1)
  state.template = 0
  selected = -1
  render()
}

for (const [color, title] of Object.entries(colors)) {
  const button = document.createElement('button')
  button.title = title
  button.setAttribute('aria-label', title)
  button.dataset.color = color
  button.style.setProperty('--color', color)
  button.onclick = () => {
    if (color === state.color) return
    record()
    state.color = color
    styles()
    draw()
  }
  $('swatches').insertBefore(button, $('custom').parentElement)
}
function styles() {
  for (const key of ['gap', 'radius']) {
    const input = $(key)
    input.value = state[key]
    input.style.setProperty('--pct', 100 * state[key] / input.max + '%')
    $(key+'Value').textContent = state[key] + ' px'
  }
  for (const swatch of $('swatches').children) {
    const active = swatch.dataset.color ? state.color === swatch.dataset.color : !colors[state.color]
    swatch.classList.toggle('active', active)
    if (swatch.dataset.color) swatch.setAttribute('aria-pressed', active)
  }
  $('custom').value = state.color
  $('custom').parentElement.style.setProperty('--color', state.color)
}
for (const id of ['gap', 'radius', 'custom']) {
  const input = $(id)
  let started = false
  input.oninput = () => {
    if (!started) record()
    started = true
    if (id === 'custom') state.color = input.value
    else state[id] = +input.value
    styles()
    draw()
  }
  input.onchange = input.onblur = () => { started = false }
}
$('reset').onclick = () => {
  record()
  Object.assign(state, defaults)
  styles()
  draw()
}

let replacement = -1
function choose(index = -1) {
  if (loading) return
  replacement = index
  $('files').multiple = index < 0
  $('files').click()
}
$('add').onclick = () => choose()
$('files').onchange = e => {
  importPhotos([...e.target.files], replacement)
  e.target.value = ''
}

async function decode(url) {
  const img = new Image()
  img.src = url
  await img.decode()
  return img
}
async function readFile(file) {
  if (file.type === 'image/svg+xml' || /\.svgz?$/i.test(file.name)) throw Error('Unsupported file')
  const url = URL.createObjectURL(file)
  try {
    const img = await decode(url)
    const size = Math.max(img.naturalWidth, img.naturalHeight)
    if (!size) throw Error('Empty image')
    // Freeze animated images and cap memory for large phone camera files.
    const factor = Math.min(1, 2400 / size)
    const buffer = document.createElement('canvas')
    buffer.width = Math.max(1, Math.round(img.naturalWidth * factor))
    buffer.height = Math.max(1, Math.round(img.naturalHeight * factor))
    const ctx = buffer.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(img, 0, 0, buffer.width, buffer.height)
    return makePhoto(buffer)
  } finally {
    URL.revokeObjectURL(url)
  }
}
async function importPhotos(files, index = -1) {
  if (!files.length || loading || gesture) return
  const base = state.demo && index < 0 ? [] : state.photos
  const limit = index < 0 ? 9 - base.length : 1
  if (!limit) return notify('В коллаже уже 9 фото. Уберите или замените одно из них.')
  loading = true
  $('add').disabled = true
  document.querySelector('main').inert = true
  $('download').disabled = true
  historyControls()
  const photos = []
  let invalid = 0
  for (const file of files) {
    if (photos.length === limit) break
    try { photos.push(await readFile(file)) } catch { invalid++ }
  }
  if (photos.length) {
    record()
    state.demo = false
    if (index >= 0) state.photos[index] = photos[0]
    else {
      const combined = [...base, ...photos]
      if (Math.max(2, combined.length) !== count()) state.template = 0
      state.photos = combined
    }
    selected = -1
  }
  if (invalid) notify('Некоторые файлы не открылись. Попробуйте JPG, PNG или WebP.')
  else if (files.length > limit) notify('Добавлено фото: ' + limit + '. В коллаже может быть до 9 фото.')
  else if (state.photos.length === 1) notify('Добавьте ещё одно фото для коллажа')
  loading = false
  document.querySelector('main').inert = false
  render()
  if (photos.length && matchMedia('(max-width:760px)').matches) window.scrollTo({ top: 0 })
}
window.addEventListener('dragover', e => {
  if (!e.dataTransfer.types.includes('Files')) return
  e.preventDefault()
  if (!loading && !$('export').open) $('drop').hidden = false
})
window.addEventListener('dragleave', e => {
  if (!e.relatedTarget) $('drop').hidden = true
})
window.addEventListener('drop', e => {
  e.preventDefault()
  $('drop').hidden = true
  if (!$('export').open) importPhotos([...e.dataTransfer.files])
})

$('download').onclick = () => {
  select(-1)
  const previous = $('size').value || '2160'
  $('size').replaceChildren()
  for (const edge of [1080, 2160, 3240]) {
    const dims = dimensions(edge)
    $('size').add(new Option(dims.join(' × '), edge))
  }
  $('size').value = previous
  $('export').showModal()
}
$('save').onclick = async () => {
  const canvas = document.createElement('canvas')
  const type = $('type').value
  const [width,height] = dimensions(+$('size').value)
  $('save').disabled = true
  try {
    canvas.width = width
    canvas.height = height
    paint(canvas)
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/' + type, .95))
    if (!blob) throw Error('Encoding failed')
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = 'mosaic-' + width + 'x' + height + (type === 'jpeg' ? '.jpg' : '.png')
    document.body.append(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(a.href), 60000)
    $('export').close()
  } catch {
    $('export').close()
    notify('Не удалось сохранить коллаж. Попробуйте меньший размер.')
  } finally {
    canvas.width = canvas.height = 0
    $('save').disabled = false
  }
}

new ResizeObserver(resize).observe(document.querySelector('.stage'))
render()
try {
  const samples = await Promise.all([0,1,2,3].map(i => decode('./assets/sample-' + i + '.webp')))
  if (state.demo && !loading) {
    state.photos = samples.map(makePhoto)
    render()
  }
} catch {
  notify('Добавьте свои фотографии, чтобы создать коллаж')
}
