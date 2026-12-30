'use strict'
const $ = (s) => document.querySelector(s)
const { initial, categories, campuses, parse, matches, reason, pushItem } =
  Market
const storageKey = 'campus-agent-v1'
const fresh = () => ({
  items: initial.slice(),
  watches: [],
  messages: [],
  saved: [],
  hidden: [],
  chats: {},
})
let state = fresh()
try {
  state = JSON.parse(localStorage.getItem(storageKey)) || state
} catch {}
let page = 'home',
  tab = '全部',
  query = '',
  filter = null,
  source = '',
  editing = '',
  toastTimer,
  requestId = 0
const modal = $('#modal')
const id = () =>
  Date.now().toString(36) + Math.random().toString(36).slice(2, 8)
const item = (k) => state.items.find((x) => x.id === k)
const esc = (v) =>
  String(v ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  )
const icon = (n) =>
  '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
  icons[n] +
  '</svg>'
document
  .querySelectorAll('[data-icon]')
  .forEach((el) => (el.innerHTML = icon(el.dataset.icon)))
const btn = (action, title, key = '', cls = 'outline', glyph = '') =>
  '<button type="button" class="' +
  cls +
  '" data-act="' +
  action +
  '" data-key="' +
  esc(key) +
  '">' +
  (glyph ? icon(glyph) : '') +
  esc(title) +
  '</button>'
const price = (p) => '<span class="price"><small>¥</small>' + p + '</span>'
const photo = (x, cls = '') =>
  '<img class="' +
  cls +
  '" src="assets/' +
  x.img +
  '.webp" alt="' +
  esc(x.title) +
  '">'
const pages = {
  home: ['Compass', '逛集市'],
  watch: ['BellRing', '我的求购'],
  saved: ['Heart', '收藏'],
  inbox: ['MessageCircle', '消息'],
}
const examples = ['300 元内收单车', '宿舍降温', '降噪耳机']
function toast(text) {
  clearTimeout(toastTimer)
  $('#toast').textContent = text
  toastTimer = setTimeout(() => ($('#toast').textContent = ''), 3300)
}
function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state))
  } catch {
    toast('浏览器存储不可用，本次更改仅在当前页面有效')
  }
}
function dialog(title, html) {
  modal.innerHTML =
    '<div class="spread modal-head"><h2>' +
    esc(title) +
    '</h2><button class="round" aria-label="关闭" data-act="close">' +
    icon('X') +
    '</button></div><div class="modal-body">' +
    html +
    '</div>'
  if (!modal.open) modal.showModal()
  modal.scrollTop = 0
}
function unread() {
  return state.messages.filter((m) => !m.read).length
}
function navigation() {
  $('#nav').innerHTML = Object.entries(pages)
    .map(
      ([key, [glyph, name]]) =>
        '<button data-act="' +
        key +
        '" class="' +
        (page === key ? 'on' : '') +
        '">' +
        icon(glyph) +
        name +
        (key === 'inbox' && unread()
          ? '<span class="num">' + unread() + '</span>'
          : '') +
        '</button>',
    )
    .join('')
}
function card(x, rule) {
  const saved = state.saved.includes(x.id)
  return (
    '<article class="card"><button class="product" data-act="detail" data-key="' +
    x.id +
    '">' +
    photo(x) +
    '<span class="quality">' +
    esc(x.quality) +
    '</span><div class="info"><h3>' +
    esc(x.title) +
    '</h3><div class="spread">' +
    price(x.price) +
    '<span class="metadata">' +
    icon('MapPin') +
    esc(x.campus) +
    '</span></div></div></button>' +
    '<button class="save ' +
    (saved ? 'on' : '') +
    '" aria-label="' +
    (saved ? '取消收藏' : '收藏商品') +
    '" data-act="save" data-key="' +
    x.id +
    '">' +
    icon('Heart') +
    '</button>' +
    (rule
      ? '<div class="reason">' +
        esc(reason(x, rule)) +
        '</div>' +
        btn('hide', '不合适', x.id, 'dismiss', 'CircleMinus')
      : '') +
    '</article>'
  )
}
function empty(title, note, button = '') {
  return (
    '<div class="empty">' +
    icon('Inbox') +
    '<h3>' +
    title +
    '</h3><p class="sub">' +
    note +
    '</p>' +
    button +
    '</div>'
  )
}
const grid = (list, rule) =>
  '<div class="grid">' + list.map((x) => card(x, rule)).join('') + '</div>'
function select(name, label, values, value, placeholder = '') {
  return (
    '<label>' +
    label +
    '<select required name="' +
    name +
    '">' +
    (placeholder ? '<option value="">' + placeholder + '</option>' : '') +
    values
      .map(
        (s) =>
          '<option ' +
          (s === value ? 'selected' : '') +
          '>' +
          esc(s) +
          '</option>',
      )
      .join('') +
    '</select></label>'
  )
}
function fields(r) {
  return (
    select('category', '商品类别', categories, r.category, '请选择类别') +
    select('campus', '交易校区', campuses, r.campus) +
    '<label>最高预算（元）<input name="max" type="number" min="0" max="999999" placeholder="不限" value="' +
    esc(r.max) +
    '"></label>' +
    '<label>必须包含<input name="keyword" placeholder="可选，如车篮" maxlength="24" value="' +
    esc(r.keyword) +
    '"></label>'
  )
}
const summary = (r) =>
  [
    r.category,
    r.campus,
    r.max === null ? '预算不限' : '¥' + r.max + ' 以内',
    r.keyword ? '含“' + r.keyword + '”' : '',
  ]
    .filter(Boolean)
    .join(' · ')
const signature = (r) =>
  JSON.stringify([r.category, r.campus, r.max, r.keyword])
function readRule(form) {
  const v = Object.fromEntries(new FormData(form))
  return {
    category: v.category,
    campus: v.campus,
    max: v.max === '' ? null : Number(v.max),
    keyword: v.keyword.trim(),
  }
}
function home() {
  return (
    '<section class="hero"><img src="assets/hero.webp" alt=""><div class="eyebrow">' +
    icon('Sparkles') +
    '智能求购助手</div>' +
    '<h1>想找什么闲置？</h1><form class="search" id="search">' +
    icon('Search') +
    '<input required maxlength="160" aria-label="求购描述" placeholder="比如，东校园 300 元以内的自行车" value="' +
    esc(query) +
    '">' +
    '<button class="primary">帮我找 ' +
    icon('ArrowRight') +
    '</button></form><div class="examples"><span>试试</span>' +
    examples.map((t) => btn('example', t, t, '')).join('') +
    '</div></section>' +
    (filter
      ? '<section class="panel"><div class="spread"><h3>确认求购条件</h3>' +
        btn('home', '清空', '', 'link') +
        '</div><p class="sub">' +
        esc(source) +
        ' · 只按下方条件筛选，其他偏好可填入「必须包含」。</p>' +
        '<form id="rule" class="fields">' +
        fields(filter) +
        '<button class="primary">' +
        icon('BellPlus') +
        (editing ? '更新求购' : '有新货提醒我') +
        '</button></form></section>'
      : '') +
    '<section id="results"></section>'
  )
}
function results() {
  const all = filter
    ? state.items.filter((x) => matches(x, filter))
    : state.items.filter((x) => tab === '全部' || x.category === tab)
  const list = filter ? all.filter((x) => !state.hidden.includes(x.id)) : all
  const tabs =
    '<div class="tabs">' +
    ['全部', ...categories]
      .map((t) => btn('tab', t, t, 'chip ' + (tab === t ? 'on' : '')))
      .join('') +
    '</div>'
  $('#results').innerHTML =
    '<div class="spread section"><h2>' +
    (filter ? '匹配结果 · ' + list.length : '最新闲置') +
    '</h2>' +
    (filter
      ? list.length < all.length
        ? btn('restore', '恢复已隐藏商品', '', 'link')
        : ''
      : tabs) +
    '</div>' +
    (list.length
      ? grid(list, filter)
      : empty(
          filter.category ? '还没找到合适的闲置' : '请选择商品类别',
          filter.category
            ? '调整条件，或保存求购，等符合条件的新商品上架。'
            : '演示集市支持六类商品，可在上方手动选择。',
        ))
}
function watchPage() {
  return (
    '<div class="spread"><h2>我的求购</h2>' +
    btn('home', '新建求购', '', 'primary', 'Plus') +
    '</div><p class="sub">有新商品符合条件时，提醒会保存在消息里。</p>' +
    (state.watches
      .map(
        (w) =>
          '<article class="panel"><div class="spread"><h3>' +
          esc(summary(w)) +
          '</h3><span class="tag">' +
          (w.active ? '正在关注' : '已暂停') +
          '</span></div><p class="sub">' +
          esc(w.query) +
          '</p><div class="actions">' +
          btn(
            'view',
            '查看匹配 (' +
              state.items.filter(
                (x) => matches(x, w) && !state.hidden.includes(x.id),
              ).length +
              ')',
            w.id,
            'primary',
          ) +
          btn('edit', '修改', w.id, 'outline', 'Pencil') +
          btn(
            'pause',
            w.active ? '暂停' : '恢复',
            w.id,
            'outline',
            w.active ? 'Pause' : 'Play',
          ) +
          btn('remove', '删除', w.id, 'outline', 'Trash2') +
          '</div></article>',
      )
      .join('') ||
      empty(
        '还没有保存求购',
        '搜索闲置后，点击「有新货提醒我」。',
        btn('example', '试试求购单车', examples[0], 'primary'),
      ))
  )
}
function inbox() {
  const messages = state.messages
    .map((m) => {
      const x = item(m.item)
      return (
        '<button class="panel item-line ' +
        (m.read ? '' : 'fresh') +
        '" data-act="message" data-key="' +
        m.id +
        '">' +
        photo(x) +
        '<div class="body"><div class="spread"><b class="link">' +
        (m.read ? '' : '<span class="dot"></span>') +
        (m.kind === 'hit' ? '求购匹配' : esc(x.seller) + ' 回复了你') +
        '</b><small class="note">' +
        new Date(m.at).toLocaleString('zh-CN', {
          month: 'numeric',
          day: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }) +
        '</small></div><h3>' +
        esc(x.title) +
        ' · ¥' +
        x.price +
        '</h3><p class="note">' +
        esc(m.text) +
        '</p></div>' +
        icon('ChevronRight') +
        '</button>'
      )
    })
    .join('')
  return (
    '<div class="spread"><h2>消息' +
    (unread() ? ' · ' + unread() + ' 条未读' : '') +
    '</h2>' +
    (unread() ? btn('read', '全部已读', '', 'link', 'Check') : '') +
    '</div>' +
    (messages ||
      empty(
        '暂无消息',
        '保存求购后，用右上角的「模拟上新」体验新货提醒。',
        btn('watch', '查看求购', '', 'primary'),
      ))
  )
}
function render() {
  navigation()
  const saved = state.saved.map(item)
  $('#app').innerHTML =
    page === 'home'
      ? home()
      : page === 'watch'
        ? watchPage()
        : page === 'inbox'
          ? inbox()
          : '<h2>我的收藏 · ' +
            saved.length +
            '</h2><br>' +
            (saved.length
              ? grid(saved)
              : empty(
                  '暂无收藏',
                  '点击商品图片右上角的爱心，稍后再看。',
                  btn('home', '逛集市', '', 'primary'),
                ))
  if (page === 'home') results()
}
function go(next) {
  requestId++
  page = next
  if (page === 'home') {
    query = ''
    filter = null
    editing = ''
    tab = '全部'
  }
  modal.close()
  render()
  window.scrollTo(0, 0)
}
async function search(text) {
  text = text.trim()
  if (!text) return toast('请输入想找的物品')
  const seq = ++requestId
  let rule = parse(text)
  let mode = '本地规则解析'
  if (
    location.protocol === 'http:' &&
    ['localhost', '127.0.0.1'].includes(location.hostname) &&
    window.localAgent
  ) {
    const button = $('#search button')
    button.disabled = true
    button.textContent = '解析中…'
    try {
      const response = await fetch('./api/parse', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text }),
        signal: AbortSignal.timeout(15000),
      })
      if (!response.ok) throw Error()
      rule = await response.json()
      mode = '本机模型解析'
    } catch {
      mode = '本机模型未响应，已用规则解析'
    }
  }
  if (seq !== requestId) return
  query = text
  filter = rule
  source = mode
  editing = ''
  page = 'home'
  render()
  window.scrollTo(0, 0)
}
function details(x) {
  dialog(
    '商品详情',
    photo(x, 'detail') +
      '<div class="spread"><h3>' +
      esc(x.title) +
      '</h3>' +
      price(x.price) +
      '</div><p class="sub">' +
      esc([x.quality, x.campus, x.place, x.seller].join(' · ')) +
      '</p><p>' +
      esc(x.description) +
      '</p>' +
      btn('chat', '联系卖家', x.id, 'primary wide', 'MessageCircle'),
  )
}
function chat(x) {
  const log = state.chats[x.id] || []
  dialog(
    x.seller + ' · 模拟会话',
    '<div class="item-line">' +
      photo(x) +
      '<strong>' +
      esc(x.title) +
      '<br>¥' +
      x.price +
      '</strong></div><div class="chat">' +
      log
        .map(
          (m) =>
            '<div class="bubble ' +
            (m.mine ? 'mine' : '') +
            '">' +
            esc(m.text) +
            '</div>',
        )
        .join('') +
      '</div><form id="send" data-key="' +
      x.id +
      '" class="bubblebox"><input required maxlength="180" name="body" aria-label="发送内容" placeholder="输入消息" value="' +
      (log.length ? '' : '你好，还在吗？在哪里可以自提？') +
      '"><button class="primary">发送</button></form><p class="sub">模拟卖家将自动回复，消息仅保存在本机。</p>',
  )
  $('.chat').scrollTop = $('.chat').scrollHeight
}
function simulate() {
  const rule = state.watches.find((w) => w.active) || filter
  const sample =
    initial.find((x) => rule && matches(x, rule)) ||
    initial.find((x) => rule && x.category === rule.category) ||
    initial[0]
  const pick =
    rule?.campus && rule.campus !== campuses[0] ? rule.campus : sample.campus
  dialog(
    '模拟卖家上新',
    '<p class="sub">选择同类商品作为配图，调整售价和校区，验证求购提醒。</p><form id="publish">' +
      select(
        'product',
        '示例商品',
        initial.map((x) => x.title),
        sample.title,
      ) +
      '<div class="fields">' +
      select('campus', '所在校区', campuses.slice(1), pick) +
      '<label>售价（元）<input required name="price" type="number" min="0" max="999999" value="' +
      Math.min(rule?.max ?? sample.price, sample.price) +
      '"></label></div>' +
      '<label class="wide">商品标题<input name="title" maxlength="36" placeholder="可选，默认沿用示例标题"></label><label class="wide">补充描述<input name="description" maxlength="100" placeholder="如送车篮、今晚可取"></label><button class="primary wide">确认上新</button></form>',
  )
}
function update() {
  persist()
  render()
}
document.addEventListener('input', (e) => {
  if (e.target.closest('#rule')) {
    filter = readRule($('#rule'))
    results()
  }
  if (e.target.closest('#search')) {
    requestId++
    const b = $('#search button')
    if (b.disabled) {
      b.disabled = false
      b.textContent = '帮我找'
    }
  }
})
document.addEventListener('change', (e) => {
  if (e.target.name === 'product')
    $('#publish [name=price]').value = initial.find(
      (x) => x.title === e.target.value,
    ).price
})
document.addEventListener('submit', (e) => {
  e.preventDefault()
  const form = e.target
  const values = Object.fromEntries(new FormData(form))
  if (form.id === 'search') return search(form.querySelector('input').value)
  if (form.id === 'rule') {
    const rule = readRule(form)
    if (
      state.watches.some(
        (w) => w.id !== editing && signature(w) === signature(rule),
      )
    )
      return toast('已存在相同求购，请到「我的求购」查看')
    if (editing)
      Object.assign(
        state.watches.find((w) => w.id === editing),
        rule,
        { query },
      )
    else state.watches.unshift({ ...rule, id: id(), active: true, query })
    persist()
    go('watch')
    toast(editing ? '求购已更新' : '已保存，试试右上角的「模拟上新」')
  }
  if (form.id === 'publish') {
    const x = initial.find((a) => a.title === values.product)
    const before = unread()
    pushItem(state, {
      ...x,
      id: id(),
      title: values.title.trim() || '新上架 · ' + x.title,
      campus: values.campus,
      price: +values.price,
      seller: '杨同学',
      place: '校内面交',
      description: values.description.trim() || x.description,
    })
    modal.close()
    update()
    toast(
      unread() > before
        ? '有新商品符合求购！请查看「消息」'
        : '上新成功，未命中启用中的求购',
    )
  }
  if (form.id === 'send' && values.body.trim()) {
    const x = item(form.dataset.key)
    const log = state.chats[x.id] || (state.chats[x.id] = [])
    const text =
      '还在的，' + x.campus + ' · ' + x.place + '，方便的话今晚七点见。'
    log.push({ mine: true, text: values.body.trim() }, { mine: false, text })
    state.messages = state.messages.filter(
      (m) => m.kind !== 'reply' || m.item !== x.id,
    )
    state.messages.unshift({
      id: id(),
      kind: 'reply',
      text,
      item: x.id,
      read: false,
      at: Date.now(),
    })
    modal.close()
    update()
    toast('模拟卖家已回复，请在「消息」中查看')
  }
})
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-act]')
  if (!b) return
  const { act, key } = b.dataset
  const w = state.watches.find((a) => a.id === key)
  if (Object.hasOwn(pages, act)) return go(act)
  switch (act) {
    case 'close':
      return modal.close()
    case 'example':
      return search(key)
    case 'detail':
      return details(item(key))
    case 'chat':
      return chat(item(key))
    case 'tab':
      tab = key
      return results()
    case 'simulate':
      return simulate()
    case 'save':
      state.saved = state.saved.includes(key)
        ? state.saved.filter((i) => i !== key)
        : [key, ...state.saved]
      break
    case 'hide':
      state.hidden.push(key)
      toast('已从匹配结果隐藏，可随时恢复')
      break
    case 'restore':
      state.hidden = []
      break
    case 'pause':
      w.active = !w.active
      break
    case 'view':
    case 'edit':
      go('home')
      filter = { ...w }
      editing = w.id
      query = w.query
      source = '已保存的求购'
      render()
      if (act === 'edit') $('#rule select').focus()
      return
    case 'remove':
      return dialog(
        '删除这条求购？',
        '<p>' +
          esc(summary(w)) +
          '</p>' +
          btn('delete', '确认删除', key, 'danger wide'),
      )
    case 'delete':
      state.watches = state.watches.filter((a) => a.id !== key)
      modal.close()
      break
    case 'read':
      state.messages.forEach((m) => (m.read = true))
      break
    case 'message': {
      const m = state.messages.find((a) => a.id === key)
      m.read = true
      update()
      return m.kind === 'hit' ? details(item(m.item)) : chat(item(m.item))
    }
    case 'settings':
      return dialog(
        '演示设置',
        '<p>当前使用' +
          (window.localAgent
            ? '本机模型，异常时自动使用规则'
            : '本地规则解析') +
          '。示例商品、求购、收藏和模拟会话都保存在本浏览器。</p><p class="sub">重置将清除本原型的本地数据，并恢复初始商品。</p>' +
          btn('reset', '重置演示数据', '', 'danger wide', 'RotateCcw'),
      )
    case 'reset':
      return dialog(
        '确认重置演示数据？',
        '<p>已保存的求购、消息和收藏将被清除。</p>' +
          btn('confirmReset', '确认重置', '', 'danger wide'),
      )
    case 'confirmReset':
      state = fresh()
      persist()
      return go('home')
  }
  update()
})
render()
