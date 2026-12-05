const byId = id => document.getElementById(id)
const official = (name, url, detail) => ({name, url, detail, kind: 'tv', id: 'tv:' + name})
const tv = [
  official('DR1', 'https://www.dr.dk/drtv/kanal/dr1_20875', 'DRTV · Gratis login'),
  official('DR2', 'https://www.dr.dk/drtv/kanal/dr2_20876', 'DRTV · Gratis login'),
  official('DR Ramasjang', 'https://www.dr.dk/drtv/kanal/dr-ramasjang_20886', 'DRTV · Gratis login'),
  official('TVA Live', 'https://www.dr.dk/drtv/tv-guide', 'DRTV · Vælg TVA Live i tv-guiden'),
  official('Folketinget', 'https://www.ft.dk/da/aktuelt/tv-fra-folketinget/direkte', 'Direkte under møder'),
  official('TV 2 Kosmopol', 'https://www.tv2kosmopol.dk/', 'Regionalt tv · Hovedstaden'),
  official('TV 2 Østjylland', 'https://www.tv2ostjylland.dk/', 'Regionalt tv · Østjylland'),
  official('TV 2 Fyn', 'https://www.tv2fyn.dk/', 'Regionalt tv · Fyn'),
  official('TV MIDTVEST', 'https://www.tvmidtvest.dk/', 'Regionalt tv · Midt- og Vestjylland'),
  official('TV 2 Nord', 'https://www.tv2nord.dk/', 'Regionalt tv · Nordjylland'),
  official('TV SYD', 'https://www.tvsyd.dk/', 'Regionalt tv · Sydjylland'),
  official('TV 2 ØST', 'https://www.tv2east.dk/', 'Regionalt tv · Øst- og Sydsjælland'),
  official('TV 2/Bornholm', 'https://www.tv2bornholm.dk/', 'Regionalt tv · Bornholm'),
]
const wave = byId('wave')
for (let i = 0; i < 67; i++) {
  const bar = document.createElement('i')
  const shape = Math.abs(Math.sin(i * .211) * .65 + Math.cos(i * .087) * .35)
  bar.style.height = (5 + 74 * shape * (.54 + .46 * Math.abs(Math.sin(i * 2.14)))) + '%'
  wave.append(bar)
}

const audio = byId('audio')
const query = byId('query')
const stations = byId('stations')
const toggle = byId('toggle')
const notice = byId('notice')
const source = byId('stream-source')
const more = byId('more')
const tabs = [...document.querySelectorAll('[data-view]')]
const colors = ['#dbf987','#eeb681','#b7b1eb','#89c9ba','#eea8b4','#e9d391']
const batch = 24
let limit = batch
let view = 'radio'
let radio = []
let loadState = 'loading'
let current
let candidates = []
let attempt = 0
let favorites
try { favorites = new Set(JSON.parse(localStorage.getItem('frekvens-favorites') || '[]')) }
catch { favorites = new Set() }

function safeUrl(value) {
  try {
    const url = new URL(value)
    if (url.protocol === 'http:' || url.protocol === 'https:') {
      url.protocol = 'https:'
      return url.href
    }
  } catch {}
  return ''
}

function render() {
  const all = view === 'radio' ? radio : view === 'tv' ? tv : [...radio, ...tv].filter(item => favorites.has(item.id))
  const term = query.value.trim().toLocaleLowerCase('da')
  const rows = all.filter(item => [item.name, item.detail, item.tags].join(' ').toLocaleLowerCase('da').includes(term))
  byId('section-name').textContent = {radio:'Radiokanaler', tv:'Live-tv', favorites:'Dine favoritter'}[view]
  byId('count').textContent = rows.length === 1 ? '1 kanal' : rows.length + ' kanaler'
  let message = ''
  if (view === 'radio' && loadState === 'loading') message = 'Henter radiokanaler …'
  else if (view === 'radio' && loadState === 'failed') message = 'Radiokataloget kunne ikke hentes. Prøv at genindlæse siden.'
  else if (view === 'tv') message = 'Kanalerne åbner hos udbyderen. Adgang kan afhænge af, hvor du befinder dig.'
  else if (!rows.length) message = term ? 'Ingen kanaler matcher din søgning.' : 'Tryk på hjertet ved en kanal for at gemme den her.'
  notice.hidden = !message
  notice.textContent = message
  stations.replaceChildren(...rows.slice(0, limit).map(card))
  more.hidden = rows.length <= limit
}

function card(item) {
  const card = document.createElement('article')
  card.className = 'card'
  card.dataset.id = item.id
  card.classList.toggle('active', current?.id === item.id)
  const external = item.kind === 'tv'
  const action = document.createElement(external ? 'a' : 'button')
  action.className = 'station'
  if (external) {
    action.href = item.url
    action.target = '_blank'
    action.rel = 'noopener noreferrer'
  } else {
    action.type = 'button'
    action.addEventListener('click', () => start(item))
  }
  const tile = document.createElement('span')
  tile.className = 'tile'
  tile.setAttribute('aria-hidden','true')
  const parts = item.name.replace(/^DR /i, '').trim().split(/[\s.-]+/)
  tile.textContent = (parts.length > 1 ? parts.slice(0,3).map(part => part[0]).join('') : parts[0].slice(0,3)).toUpperCase()
  tile.style.setProperty('--tile', colors[[...item.name].reduce((sum, char) => sum + char.charCodeAt(0), 0) % colors.length])
  const copy = document.createElement('span')
  copy.className = 'station-copy'
  const title = document.createElement('strong')
  title.textContent = item.name
  const detail = document.createElement('small')
  detail.textContent = item.detail
  const cue = document.createElement('span')
  cue.className = 'cue'
  cue.setAttribute('aria-hidden','true')
  cue.textContent = external ? '▣' : '▶'
  copy.append(title, detail)
  action.append(tile, copy, cue)

  const favorite = document.createElement('button')
  favorite.className = 'icon'
  favorite.type = 'button'
  favorite.setAttribute('aria-label', 'Favorit: ' + item.name)
  function showFavorite() {
    const saved = favorites.has(item.id)
    favorite.textContent = saved ? '♥' : '♡'
    favorite.setAttribute('aria-pressed', saved)
  }
  favorite.addEventListener('click', () => {
    if (favorites.has(item.id)) favorites.delete(item.id)
    else favorites.add(item.id)
    try { localStorage.setItem('frekvens-favorites', JSON.stringify([...favorites])) } catch {}
    if (view === 'favorites') render()
    else showFavorite()
  })
  showFavorite()
  card.append(action, favorite)
  return card
}

function status(message) { byId('state').textContent = message }

function play() {
  const selected = current
  const expected = attempt
  audio.play().catch(error => {
    if (current !== selected || expected !== attempt || error.name === 'AbortError') return
    if (error.name === 'NotAllowedError') status('Tryk på afspil for at lytte.')
    else fail()
  })
}

function loadStream() {
  const url = candidates[attempt]
  if (!url) {
    status('Streamen er utilgængelig i denne browser.')
    return
  }
  status('Forbinder …')
  audio.src = url
  play()
}

function fail() {
  if (!current || attempt >= candidates.length) return
  attempt += 1
  loadStream()
}

function start(item) {
  if (current === item) {
    if (audio.paused) {
      if (attempt >= candidates.length) { attempt = 0; loadStream() }
      else play()
    } else audio.pause()
    return
  }
  audio.pause()
  audio.removeAttribute('src')
  audio.load()
  current = item
  attempt = 0
  candidates = item.streams
  byId('track').textContent = item.name
  source.hidden = !item.homepage
  if (item.homepage) source.href = item.homepage
  byId('player').hidden = false
  stations.querySelectorAll('.card').forEach(el => el.classList.toggle('active', el.dataset.id === item.id))
  loadStream()
}

function updateToggle() {
  toggle.textContent = audio.paused ? '▶' : 'Ⅱ'
  toggle.setAttribute('aria-label', audio.paused ? 'Afspil' : 'Sæt på pause')
}
audio.addEventListener('playing', () => { updateToggle(); status('Spiller live') })
audio.addEventListener('waiting', () => { if (!audio.paused && current) status('Forbinder …') })
audio.addEventListener('pause', () => {
  updateToggle()
  if (current && audio.paused && !audio.error && audio.readyState) status('Sat på pause')
})
audio.addEventListener('error', fail)
toggle.addEventListener('click', () => { if (current) start(current) })
byId('volume').addEventListener('input', event => { audio.volume = Number(event.target.value) })
audio.volume = Number(byId('volume').value)
byId('close').addEventListener('click', () => {
  current = undefined
  audio.pause()
  audio.removeAttribute('src')
  audio.load()
  byId('player').hidden = true
  stations.querySelector('.active')?.classList.remove('active')
  tabs.find(tab => tab.dataset.view === view)?.focus()
})
for (const tab of tabs) tab.addEventListener('click', () => {
  view = tab.dataset.view
  limit = batch
  tabs.forEach(button => button.setAttribute('aria-pressed', button === tab))
  render()
})
query.addEventListener('input', () => { limit = batch; render() })
more.addEventListener('click', () => {
  const next = limit
  limit += batch
  render()
  stations.children[next]?.querySelector('.station')?.focus()
})

render()
fetch('radio.json').then(response => {
  if (!response.ok) throw new Error('Radio catalog unavailable')
  return response.json()
}).then(rows => {
  const grouped = new Map()
  for (const [name, stream, homepage, tags, hls] of rows) {
    const key = name.replace(/ \((aac|mp3)\)$/i, '').toLocaleLowerCase('da')
    const url = safeUrl(stream)
    if (!url) continue
    const station = grouped.get(key) || { name, kind:'radio', id:'radio:' + key, tags, streams:[], homepage:safeUrl(homepage), detail:name.startsWith('DR ') ? 'DR · Live-radio' : 'Dansk netradio' }
    if (!station.streams.includes(url)) station.streams[hls ? 'push' : 'unshift'](url)
    if (!station.homepage) station.homepage = safeUrl(homepage)
    grouped.set(key, station)
  }
  const alphabet = new Intl.Collator('da', { sensitivity: 'base', numeric: true })
  const pChannel = /^(?:(?:DR|Danmarks Radio)\s+)?P(\d+)\b/i
  radio = [...grouped.values()].sort((a, b) => {
    const pA = a.name.match(pChannel)
    const pB = b.name.match(pChannel)
    if (pA && pB) {
      return Number(pA[1]) - Number(pB[1]) ||
        alphabet.compare(a.name.slice(pA[0].length), b.name.slice(pB[0].length))
    }
    if (pA) return -1
    if (pB) return 1
    return alphabet.compare(a.name, b.name)
  })
  loadState = 'loaded'
  render()
}).catch(() => { loadState = 'failed'; render() })
