;(function (root) {
  'use strict'
  const campuses = [
    '不限校区',
    '东校园',
    '南校园',
    '北校园',
    '珠海校区',
    '深圳校区',
  ]
  const categories = {
    自行车: /自行车|单车|山地车|通勤车|代步车|骑车|骑行|骑去|骑着|脚踏车|bike/i,
    风扇: /风扇|电扇|小扇|降温|吹风|凉快|散热/,
    台灯: /灯|照明|夜读/,
    耳机: /耳机|降噪|听歌|耳麦|headphones/i,
    教材: /课本|教材|高数|微积分|书籍|数分|教科书/,
    相机: /相机|摄影|拍照|拍立得|数码摄像|camera/i,
  }
  const goods = [
    [
      '自行车',
      '薄荷绿通勤单车 · 带车篮',
      238,
      1,
      '林同学',
      '车篮和车锁一起送，刹车灵敏，后挡泥板有几道小划痕。',
      '东区图书馆',
      '九成新',
    ],
    [
      '自行车',
      '黑色山地车 21 速变速',
      420,
      1,
      '陈同学',
      '适合骑行，刚换过内胎，可试骑。',
      '体育馆南门',
      '八成新',
    ],
    [
      '自行车',
      '奶白色自行车 · 毕业转让',
      180,
      2,
      '小周',
      '日常通勤车，座椅高度可调，附车锁。',
      '南区食堂',
      '八成新',
    ],
    [
      '风扇',
      '薄荷绿桌面循环扇',
      35,
      1,
      '许小满',
      '三档风速，USB 供电，适合放在宿舍书桌上。',
      '东区生活园',
      '九成新',
    ],
    [
      '台灯',
      '可调光 LED 护眼台灯',
      58,
      1,
      '阿宁',
      '三种色温，无极调光，带电源线。',
      '东区图书馆',
      '九成新',
    ],
    [
      '耳机',
      '白色头戴式降噪耳机',
      269,
      2,
      '林夏',
      '蓝牙连接，带耳机包，耳罩有轻微使用痕迹。',
      '南区图书馆',
      '九成新',
    ],
    [
      '教材',
      '高等数学教材及习题册',
      22,
      1,
      '郑同学',
      '全套打包，部分章节有铅笔笔记。',
      '教学楼 A 栋',
      '八成新',
    ],
    [
      '风扇',
      '便携静音小风扇',
      19,
      4,
      '小刘',
      '可充电，宿舍降温用，送充电线。',
      '教学楼前',
      '九成新',
    ],
    [
      '相机',
      '复古数码相机 · 含存储卡',
      399,
      1,
      '罗同学',
      '适合校园随拍，含电池和充电器。',
      '东区食堂',
      '八成新',
    ],
  ].map(
    ([category, title, price, c, seller, description, place, quality], i) => ({
      id: 'p' + i,
      category,
      title,
      price,
      campus: campuses[c],
      seller,
      description,
      place,
      quality,
      img: i,
    }),
  )
  const initial = [0, 3, 5, 4, 1, 6, 2, 8, 7].map((i) => goods[i])
  function chinese(s) {
    if (/^\d+$/.test(s)) return Number(s)
    let result = 0,
      digit = 0
    for (const k of s.replace(/两/g, '二')) {
      const scale = { 十: 10, 百: 100, 千: 1000, 万: 10000 }[k]
      if (scale) {
        result += (digit || 1) * scale
        digit = 0
      } else digit = '零一二三四五六七八九'.indexOf(k)
    }
    return result + digit
  }
  function parse(input) {
    const text = input
      .normalize('NFKC')
      .replace(/\s/g, '')
      .replace(/校区不限|不限校区|全校/g, '不限校区')
    const category =
      Object.keys(categories).find((key) => categories[key].test(text)) || ''
    const campus =
      campuses.find((x) => text.includes(x)) ||
      ['东', '南', '北', '珠海', '深圳']
        .map((x, i) =>
          text.includes(x + '区') ||
          text.includes(x + '校区') ||
          text.includes(x + '校园') ||
          text.includes(x + '校')
            ? campuses[i + 1]
            : null,
        )
        .find(Boolean) ||
      campuses[0]
    const money =
      text.match(
        /(?:预算(?:在|是)?|不超过|最多|低于|[¥￥]|上限|不高于)(\d+|[零一二三四五六七八九十百千万两]+)/,
      ) ||
      text.match(
        /(\d+|[零一二三四五六七八九十百千万两]+)(?:元|块|以内|以下|封顶)/,
      ) ||
      text.match(/^(\d+)$/)
    const range = text.match(/\d+[-~至到](\d+)/)
    const max = range ? Number(range[1]) : money ? chinese(money[1]) : null
    return { category, campus, max, keyword: '' }
  }
  function matches(item, rule) {
    return (
      !!rule.category &&
      item.category === rule.category &&
      (rule.campus === campuses[0] || rule.campus === item.campus) &&
      (rule.max === null || item.price <= rule.max) &&
      (!rule.keyword ||
        (item.title + item.description)
          .toLowerCase()
          .includes(rule.keyword.toLowerCase()))
    )
  }
  function reason(item, rule) {
    const tags = [item.campus, rule.category]
    if (rule.max !== null)
      tags.push(
        item.price === rule.max
          ? '正好符合预算'
          : '低于预算 ¥' + (rule.max - item.price),
      )
    if (rule.keyword) tags.push('含“' + rule.keyword + '”')
    return tags.join(' · ')
  }
  function pushItem(state, item) {
    if (state.items.some((x) => x.id === item.id)) return
    state.items.unshift(item)
    const hits = state.watches.filter((w) => w.active && matches(item, w))
    if (hits.length)
      state.messages.unshift({
        id: 'hit' + item.id,
        item: item.id,
        kind: 'hit',
        read: false,
        text: reason(item, hits[0]),
        at: Date.now(),
        watchIds: hits.map((w) => w.id),
      })
  }
  const api = {
    campuses,
    categories: Object.keys(categories),
    initial,
    parse,
    matches,
    reason,
    pushItem,
  }
  if (typeof module !== 'undefined') module.exports = api
  else root.Market = api
})(globalThis)
