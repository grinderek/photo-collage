const paths = {
  undo: 'M9 5 3 11l6 6 M3 11h11a6 6 0 0 1 6 6v2',
  redo: 'M15 5l6 6-6 6 M21 11H10a6 6 0 0 0-6 6v2',
  download: 'M12 3v12 M7 10l5 5 5-5 M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  plus: 'M12 4v16 M4 12h16',
  minus: 'M4 12h16',
  trash: 'M3 6h18 M9 6V3h6v3 M5 6l1 13q0 2 2 2h8q2 0 2-2l1-13 M10 10v7 M14 10v7',
  reset: 'M3 10a9 9 0 1 1 2 8 M3 4v6h6',
  shuffle: 'M3 6h2c6 0 8 12 14 12h2 M18 15l3 3-3 3 M3 18h2q2.5 0 5-3.5 M14 9.5Q16.5 6 19 6h2 M18 3l3 3-3 3',
  move: 'M3 12h18 M12 3v18 M6 9l-3 3 3 3 M18 9l3 3-3 3 M9 6l3-3 3 3 M9 18l3 3 3-3',
  close: 'M6 6l12 12 M18 6 6 18',
  check: 'M4 12l5 5L20 6',
  down: 'M6 9l6 6 6-6',
  replace: 'M3 7h17l-4-4 M21 17H4l4 4'
}

export function icon(name) {
  return `<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[name]}"/></svg>`
}

for (const el of document.querySelectorAll('[data-icon]')) {
  el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon))
  if (el.title) el.setAttribute('aria-label', el.title)
}
