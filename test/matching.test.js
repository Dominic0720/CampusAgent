const { test } = require('node:test')
const assert = require('node:assert/strict')
const { initial, parse, matches, pushItem } = require('../engine')

test('单车别名、中文数字、同校区和预算上限', () => {
  const rule = parse('东校区收辆单车，预算三百元')
  assert.equal(rule.max, 300)
  assert.deepEqual(
    initial.filter((x) => matches(x, rule)).map((x) => x.price),
    [238],
  )
  assert.ok(matches({ ...initial[0], price: 300 }, rule))
  assert.ok(!matches({ ...initial[0], price: 301 }, rule))
  assert.ok(!matches({ ...initial[0], campus: '南校园' }, rule))
})
test('用途、未设预算、零预算和未知类别', () => {
  assert.equal(parse('想给宿舍降温').category, '风扇')
  assert.equal(parse('骑车去上课').max, null)
  assert.equal(parse('想收免费风扇，0元').max, 0)
  assert.equal(initial.filter((x) => matches(x, parse('求电脑'))).length, 0)
})
test('必须包含字段同时检查标题和描述', () => {
  const rule = { ...parse('自行车'), keyword: '刹车' }
  assert.deepEqual(
    initial.filter((x) => matches(x, rule)).map((x) => x.id),
    ['p0'],
  )
})
test('多条求购同时命中同件商品只推送一次，暂停期间不提醒', () => {
  const state = {
    items: [],
    messages: [],
    watches: ['自行车', '东校园单车'].map((text, i) => ({
      ...parse(text),
      id: i,
      active: true,
    })),
  }
  pushItem(state, initial[0])
  pushItem(state, initial[0])
  assert.equal(state.items.length, 1)
  assert.equal(state.messages.length, 1)
  assert.deepEqual(state.messages[0].watchIds, [0, 1])
  assert.equal(state.messages[0].read, false)
  state.watches.forEach((w) => (w.active = false))
  pushItem(state, { ...initial[0], id: 'new' })
  assert.equal(state.items.length, 2)
  assert.equal(state.messages.length, 1)
})
