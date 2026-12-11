import { DEFAULT_DAILY_CREDITS } from '../shared/modelCredits.js'
import fs from 'node:fs'
import path from 'node:path'
import { createHash, randomBytes, randomInt } from 'node:crypto'
import tls from 'node:tls'
import { TEST_ACCOUNT_IDENTITIES, testAccountIdentity } from '../shared/accountIdentity.js'

const EMAIL_PATTERN = /^[^\s@]+@onewo\.com$/i
const CODE_TTL = 10 * 60 * 1000
const SHORT_SESSION_TTL = 12 * 60 * 60 * 1000
const REMEMBER_SESSION_TTL = 30 * 24 * 60 * 60 * 1000
const ADMIN_EMAIL = 'zhangwj159@onewo.com'
// This account is seeded once so it can log in without the registration flow.
// Store only a slow password hash here; a user-selected password is never reset on restart.
const BUILTIN_USERS = [
  {
    id: 'built-in-richart-onewo',
    email: 'richart@onewo.com',
    passwordHash: 'ab9775ffe94a6e842ac61a3fb5640542:0a833b747110d9471a5e6f3ebb16e396fe5605065618bcd403b340c09326fc519bb18653c1436e29bac674c366799737b6038a561c5e9b3d11269fae5234b715',
  },
]
const DAILY_CREDIT_OVERRIDES = new Map([
  ['cheny453@onewo.com', 999],
  ['zhangwj159@onewo.com', 999],
  ['yem15@onewo.com', 500],
])
export const REGISTRATION_WHITELIST = new Set([
  'caoyh21@onewo.com', 'chenj529@onewo.com', 'chent05@onewo.com', 'huangpd01@onewo.com', 'shenxx09@onewo.com', 'tangf16@onewo.com', 'wangyc48@onewo.com',
  'zhoumt10@onewo.com', 'chenjl76@onewo.com', 'cheny453@onewo.com',
  'helg03@onewo.com', 'huangjq59@onewo.com', 'ligy70@onewo.com',
  'lind01@onewo.com', 'changyy06@onewo.com', 'yem15@onewo.com', 'zhangwj159@onewo.com', 'zhouz76@onewo.com', 'wangnf@onewo.com',
])

function normalizeEmail(value) { return String(value || '').trim().toLowerCase() }
function dailyCreditLimit(email) { return DAILY_CREDIT_OVERRIDES.get(normalizeEmail(email)) || DEFAULT_DAILY_CREDITS }
function currentCreditDay() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}
function tokenHash(value) { return createHash('sha256').update(value).digest('hex') }
function bearer(req) {
  const match = String(req.headers.authorization || '').match(/^Bearer\s+(.+)$/i)
  return match?.[1] || ''
}

export function installAuth(app, { dataDir, allowTestAccounts = false }) {
  function identityFor(email) {
    return testAccountIdentity(email) || (['lind01@onewo.com', 'changyy06@onewo.com'].includes(normalizeEmail(email)) ? 'yanxuanjia' : REGISTRATION_WHITELIST.has(email) ? 'marketing' : null)
  }
  function listAccountIdentities() {
    return [
      ...[...REGISTRATION_WHITELIST].map(email => ({ email, identity: identityFor(email), test: false })),
      ...Object.entries(TEST_ACCOUNT_IDENTITIES).map(([email, identity]) => ({ email, identity, test: true, enabled: allowTestAccounts })),
    ]
  }
  const storeFile = path.join(dataDir, 'auth.json')
  fs.mkdirSync(dataDir, { recursive: true })
  let store = { users: [], codes: [], sessions: [], cloudCards: [] }
  try { store = { ...store, ...JSON.parse(fs.readFileSync(storeFile, 'utf8')) } } catch { /* first run */ }

  function writeStore(value) {
    const temporary = storeFile + '.tmp'
    fs.writeFileSync(temporary, JSON.stringify(value, null, 2), { mode: 0o600 })
    fs.renameSync(temporary, storeFile)
  }
  function save() { writeStore(store) }
  let storeChanged = false
  for (const builtInUser of BUILTIN_USERS) {
    if (store.users.some((user) => user.email === builtInUser.email)) continue
    const creditLimit = dailyCreditLimit(builtInUser.email)
    store.users.push({
      ...builtInUser,
      credits: creditLimit,
      creditLimit,
      creditsUpdatedOn: currentCreditDay(),
      createdAt: new Date().toISOString(),
    })
    storeChanged = true
  }
  for (const user of store.users) {
    const limit = dailyCreditLimit(user.email)
    if (!Number.isInteger(user.credits) || user.credits < 0 || user.creditsUpdatedOn !== currentCreditDay() || user.creditLimit !== limit) {
      // Carry today's spending forward when an existing account's quota changes.
      const validDayBalance = user.creditsUpdatedOn === currentCreditDay() &&
        Number.isInteger(user.credits) && user.credits >= 0 && Number.isInteger(user.creditLimit)
      const spentToday = validDayBalance ? Math.max(0, user.creditLimit - user.credits) : 0
      user.credits = Math.max(0, limit - spentToday)
      user.creditsUpdatedOn = currentCreditDay()
      user.creditLimit = limit
      storeChanged = true
    }
  }
  if (storeChanged) save()
  function cleanup() {
    const now = Date.now()
    store.codes = store.codes.filter((item) => item.expiresAt > now)
    store.sessions = store.sessions.filter((item) => item.expiresAt > now)
  }
  function refreshDailyCredits(user) {
    const today = currentCreditDay()
    if (user.creditsUpdatedOn === today) return false
    user.credits = dailyCreditLimit(user.email)
    user.creditsUpdatedOn = today
    user.creditLimit = dailyCreditLimit(user.email)
    return true
  }
  function sessionFor(req) {
    cleanup()
    const hash = tokenHash(bearer(req))
    const session = store.sessions.find((item) => item.tokenHash === hash)
    if (!session) return null
    const user = store.users.find((item) => item.id === session.userId)
    if (user && testAccountIdentity(user.email) && !allowTestAccounts) return null
    if (user && refreshDailyCredits(user)) save()
    return user ? { session, user } : null
  }
  function publicUser(user) { return { id: user.id, email: user.email, identity: identityFor(user.email), credits: user.credits + (user.permanentCredits || 0), permanentCredits: user.permanentCredits || 0, createdAt: user.createdAt } }
  function listUsers() {
    let changed = false
    for (const user of store.users) if (refreshDailyCredits(user)) changed = true
    if (changed) save()
    return store.users.map(publicUser)
  }
  function ensureWhitelisted(email) {
    if (!REGISTRATION_WHITELIST.has(email)) {
      const error = new Error('没有权限，请联系管理员zhangwj159')
      error.status = 403
      throw error
    }
  }
  function spendCredits(userId, amount, receipt = {}) {
    const user = store.users.find((item) => item.id === userId)
    if (!user) {
      const error = new Error('登录已过期，请重新登录')
      error.status = 401
      throw error
    }
    refreshDailyCredits(user)
    if (user.credits + (user.permanentCredits || 0) < amount) {
      const error = new Error(`积分不足，本次需要 ${amount} 分`)
      error.status = 402
      throw error
    }
    const daily = Math.min(user.credits, amount)
    const permanent = amount - daily
    Object.assign(receipt, { day: currentCreditDay(), permanent })
    user.credits -= daily
    user.permanentCredits = (user.permanentCredits || 0) - permanent
    save()
    return publicUser(user)
  }
  function refundCredits(userId, amount, receipt, previouslyRefunded = 0) {
    const user = store.users.find((item) => item.id === userId)
    if (!user) return null
    refreshDailyCredits(user)
    if (amount) {
      const permanent = Math.min(amount, Math.max(0, (receipt?.permanent || 0) - previouslyRefunded))
      user.permanentCredits = (user.permanentCredits || 0) + permanent
      if (!receipt || receipt.day === currentCreditDay()) {
        user.credits = Math.min(dailyCreditLimit(user.email), user.credits + amount - permanent)
      }
      save()
    }
    return publicUser(user)
  }
  function getUserCredits(userId) {
    const user = store.users.find((item) => item.id === userId)
    if (!user) return 0
    if (refreshDailyCredits(user)) save()
    return user.credits + (user.permanentCredits || 0)
  }
  function chargeAvailableCredits(userId, amount) {
    const user = store.users.find((item) => item.id === userId)
    if (!user) return { charged: 0, remaining: 0, exhausted: true }
    refreshDailyCredits(user)
    const available = user.credits + (user.permanentCredits || 0)
    const charge = Math.min(available, Math.max(0, Math.round(amount)))
    if (charge > 0) {
      const daily = Math.min(user.credits, charge)
      const permanent = charge - daily
      user.credits -= daily
      user.permanentCredits = (user.permanentCredits || 0) - permanent
      save()
    }
    const remaining = user.credits + (user.permanentCredits || 0)
    return { user: publicUser(user), charged: charge, remaining, exhausted: charge < amount || remaining <= 0 }
  }
  function issueSession(user, remember) {
    refreshDailyCredits(user)
    const token = randomBytes(32).toString('base64url')
    const expiresAt = Date.now() + (remember ? REMEMBER_SESSION_TTL : SHORT_SESSION_TTL)
    store.sessions.push({ tokenHash: tokenHash(token), userId: user.id, expiresAt })
    save()
    return { token, expiresAt, user: publicUser(user) }
  }
  async function sendCode(email, code) {
    const host = process.env.SMTP_HOST
    const username = process.env.SMTP_USERNAME
    const password = process.env.SMTP_PASSWORD
    if (!host || !username || !password) return false
    const socket = tls.connect({ host, port: Number(process.env.SMTP_PORT || 465), servername: host, rejectUnauthorized: true })
    socket.setTimeout(20_000)
    let buffer = ''
    const waiting = []
    function drainResponses() {
      while (waiting.length) {
        const lines = buffer.split('\r\n')
        if (lines.length < 2) break
        let end = -1
        for (let index = 0; index < lines.length - 1; index += 1) if (/^\d{3} /.test(lines[index])) { end = index; break }
        if (end < 0) break
        const response = lines.slice(0, end + 1).join('\r\n')
        buffer = lines.slice(end + 1).join('\r\n')
        waiting.shift()(response)
      }
    }
    socket.on('data', (chunk) => { buffer += chunk.toString('utf8'); drainResponses() })
    const read = () => new Promise((resolve, reject) => {
      waiting.push(resolve)
      drainResponses()
      const fail = (error) => { socket.destroy(); reject(error) }
      socket.once('error', fail)
      socket.once('timeout', () => fail(new Error('SMTP 连接超时')))
    })
    const command = async (value, expected, stage = '连接') => {
      if (value) socket.write(`${value}\r\n`)
      const response = await read()
      if (!expected.some((code) => response.startsWith(String(code)))) {
        console.error('login-smtp-rejected', { stage, code: response.slice(0, 3) })
        const error = new Error(stage === '账号验证'
          ? '验证码邮件服务暂不可用，请联系管理员zhangwj159检查发信账号的 SMTP 授权'
          : '验证码邮件发送失败，请联系管理员zhangwj159处理')
        error.status = 503
        throw error
      }
    }
    try {
      await command('', [220])
      await command(`EHLO ${process.env.SMTP_HELO || 'onewo.com'}`, [250])
      await command('AUTH LOGIN', [334], '账号验证')
      await command(Buffer.from(username).toString('base64'), [334], '账号验证')
      await command(Buffer.from(password).toString('base64'), [235], '账号验证')
      await command(`MAIL FROM:<${username}>`, [250])
      await command(`RCPT TO:<${email}>`, [250, 251])
      await command('DATA', [354])
      const subject = `=?UTF-8?B?${Buffer.from('D-Gen 登录验证码').toString('base64')}?=`
      const senderName = `=?UTF-8?B?${Buffer.from('D-Gen 蝶发AI工作台').toString('base64')}?=`
      const html = `<div style="font-family:sans-serif;color:#1a2e1f"><h2>欢迎使用D-Gen 蝶发AI工作台</h2><p>你的登录验证码是：</p><p style="font-size:28px;font-weight:700;letter-spacing:6px">${code}</p><p>验证码 10 分钟内有效。如非本人操作，请忽略此邮件。</p></div>`
      socket.write(`From: ${senderName} <${username}>\r\nTo: <${email}>\r\nSubject: ${subject}\r\nMIME-Version: 1.0\r\nContent-Type: text/html; charset=UTF-8\r\nContent-Transfer-Encoding: 8bit\r\n\r\n${html.replace(/\r?\n\./g, '\r\n..')}\r\n.\r\n`)
      const delivered = await read()
      if (!delivered.startsWith('250')) throw new Error('邮件服务器未接受验证码邮件')
      await command('QUIT', [221]).catch(() => {})
      return true
    } finally { socket.end() }
  }

  const pendingCodeEmails = new Set()
  app.post('/api/auth/login/code', async (req, res, next) => {
    try {
      cleanup()
      const email = normalizeEmail(req.body.email)
      if (testAccountIdentity(email)) {
        return allowTestAccounts ? res.json({ ok: true, test: true }) : res.status(400).json({ error: '测试账号仅在本地测试环境可用' })
      }
      if (!EMAIL_PATTERN.test(email)) return res.status(400).json({ error: '仅支持 @onewo.com 企业邮箱' })
      try { if (!store.users.some(user => user.email === email)) ensureWhitelisted(email) } catch (error) { return res.status(error.status || 403).json({ error: error.message }) }
      const recent = store.codes.find((item) => item.email === email && item.sentAt > Date.now() - 60_000)
      if (recent) return res.status(429).json({ error: `验证码已发送，请 ${Math.max(1, Math.ceil((recent.sentAt + 60_000 - Date.now()) / 1000))} 秒后重试` })
      if (pendingCodeEmails.has(email)) return res.status(429).json({ error: '验证码正在发送，请稍候' })
      const code = String(randomInt(100000, 1000000))
      pendingCodeEmails.add(email)
      try {
        if (!await sendCode(email, code)) return res.status(503).json({ error: '验证码邮件服务暂不可用，请联系管理员zhangwj159' })
        store.codes = store.codes.filter((item) => item.email !== email)
        store.codes.push({ email, codeHash: tokenHash(code), purpose: 'login', attempts: 0, sentAt: Date.now(), expiresAt: Date.now() + CODE_TTL })
        save()
        res.json({ ok: true })
      } finally { pendingCodeEmails.delete(email) }
    } catch (error) { next(error) }
  })

  function verifyCode(email, code) {
    cleanup()
    const record = store.codes.find((item) => item.email === email && item.purpose === 'login')
    if (!record || record.expiresAt <= Date.now()) return { error: '验证码已过期，请重新获取' }
    if (record.attempts >= 5) return { error: '验证码错误次数过多，请重新获取', status: 429 }
    if (record.codeHash !== tokenHash(code)) {
      record.attempts += 1
      save()
      return { error: '验证码不正确' }
    }
    return { record }
  }

  app.post('/api/auth/login', (req, res) => {
    const email = normalizeEmail(req.body.email)
    const code = String(req.body.code || '').trim()
    const isTestLogin = Boolean(testAccountIdentity(email))
    if (isTestLogin && !allowTestAccounts) return res.status(400).json({ error: '测试账号仅在本地测试环境可用' })
    if (!isTestLogin && !EMAIL_PATTERN.test(email)) return res.status(400).json({ error: '仅支持 @onewo.com 企业邮箱' })
    let user = store.users.find(item => item.email === email)
    if (isTestLogin && code !== '666666') return res.status(400).json({ error: '验证码不正确' })
    if (!isTestLogin) {
      try { if (!user) ensureWhitelisted(email) } catch (error) { return res.status(error.status || 403).json({ error: error.message }) }
      if (!/^\d{6}$/.test(code)) return res.status(400).json({ error: '请输入 6 位验证码' })
      const verification = verifyCode(email, code)
      if (verification.error) return res.status(verification.status || 400).json({ error: verification.error })
      store.codes = store.codes.filter(item => item !== verification.record)
    }
    if (!user) {
      const creditLimit = dailyCreditLimit(email)
      user = { id: randomBytes(16).toString('hex'), email, credits: creditLimit, creditLimit, creditsUpdatedOn: currentCreditDay(), createdAt: new Date().toISOString() }
      store.users.push(user)
    }
    res.json(issueSession(user, Boolean(req.body.remember)))
  })

  app.get('/api/auth/me', (req, res) => {
    const auth = sessionFor(req)
    if (!auth) return res.status(401).json({ error: '登录已过期，请重新登录' })
    res.json({ user: publicUser(auth.user), expiresAt: auth.session.expiresAt })
  })

  app.post('/api/auth/logout', (req, res) => {
    const hash = tokenHash(bearer(req))
    store.sessions = store.sessions.filter((item) => item.tokenHash !== hash)
    save()
    res.json({ ok: true })
  })

  function requireAuth(req, res, next) {
    const auth = sessionFor(req)
    if (!auth) return res.status(401).json({ error: '请先登录' })
    req.user = publicUser(auth.user)
    next()
  }

  function requireAdmin(req, res, next) {
    const auth = sessionFor(req)
    if (!auth) return res.status(401).json({ error: '请先登录' })
    if (normalizeEmail(auth.user.email) !== ADMIN_EMAIL) return res.status(403).json({ error: '无权访问后台管理' })
    req.user = publicUser(auth.user)
    next()
  }

  const creditsPerCloudPoint = 2
  const normalizeCard = (value) => typeof value === 'string' ? value.trim().toUpperCase() : ''
  const validCard = (code) => /^[A-Z0-9_-]{8,128}$/.test(code)
  const cardDetails = ({ cloudPoints }) => ({ cloudPoints, credits: cloudPoints * creditsPerCloudPoint })

  function cardRequest(req, res, redeem) {
    const code = normalizeCard(req.body?.code)
    if (!validCard(code)) return res.status(400).json({ error: '卡密格式不正确，请只粘贴卡密' })
    const card = store.cloudCards.find((item) => item.hash === tokenHash(code))
    if (!card) return res.status(404).json({ error: '未找到此卡密，请核对卡密或确认管理员已导入' })
    if (card.redeemedAt) return res.status(409).json({ error: '此卡密已兑换' })
    const details = cardDetails(card)
    if (!redeem) return res.json(details)
    if (req.body?.expectedCredits !== details.credits) return res.status(409).json({ error: '兑换比例已变更，请重新查询后确认' })
    const user = store.users.find((item) => item.id === req.user.id)
    const updatedUser = { ...user, permanentCredits: (user.permanentCredits || 0) + details.credits }
    const updatedCard = { ...card, redeemedAt: new Date().toISOString(), redeemedBy: user.id, credited: details.credits }
    const updatedStore = {
      ...store,
      users: store.users.map((item) => item === user ? updatedUser : item),
      cloudCards: store.cloudCards.map((item) => item === card ? updatedCard : item),
    }
    writeStore(updatedStore)
    store = updatedStore
    return res.json({ ...details, user: publicUser(updatedUser) })
  }

  app.post('/api/auth/cloud-cards/preview', requireAuth, (req, res) => cardRequest(req, res, false))
  app.post('/api/auth/cloud-cards/redeem', requireAuth, (req, res) => cardRequest(req, res, true))
  app.post('/api/admin/cloud-cards', requireAdmin, (req, res) => {
    res.json({ cards: store.cloudCards.map(({ hash, suffix, masked, code, redeemedAt, redeemedBy, credited, cloudPoints }) => ({
      id: hash, suffix, masked, canCopy: Boolean(code && !redeemedAt), redeemedAt, credited, cloudPoints, faceCredits: redeemedAt && credited != null ? credited : cardDetails({ cloudPoints }).credits,
      account: store.users.find((user) => user.id === redeemedBy)?.email,
    })) })
  })
  app.post('/api/admin/cloud-cards/export', requireAdmin, (_req, res) => {
    res.set('Cache-Control', 'no-store')
    const accounts = new Map(store.users.map(({ id, email }) => [id, email]))
    const cards = [...store.cloudCards].sort((a, b) => (b.redeemedAt || '').localeCompare(a.redeemedAt || ''))
    res.json({ cards: cards.map(({ code, masked, suffix, cloudPoints, redeemedAt, redeemedBy, credited }) => ({
      code: (!redeemedAt && code) || masked || '***' + String(suffix || '').slice(-4),
      cloudPoints,
      redeemedAt,
      credited,
      account: accounts.get(redeemedBy) || '',
    })) })
  })
  app.post('/api/admin/cloud-cards/copy', requireAdmin, (req, res) => {
    res.set('Cache-Control', 'no-store')
    const card = store.cloudCards.find(({ hash }) => hash === req.body?.id)
    if (card?.redeemedAt) return res.status(409).json({ error: '此卡已兑换' })
    if (!card?.code) return res.status(404).json({ error: '此卡没有保存完整卡密' })
    res.json({ code: card.code })
  })
  app.post('/api/admin/cloud-cards/import', requireAdmin, (req, res) => {
    const replace = req.body?.replace === true
    const input = req.body?.cards
    if (!Array.isArray(input) || !input.length || input.length > 1000) return res.status(400).json({ error: '每批须有 1 至 1000 张卡' })
    const known = new Set([...store.cloudCards.map((card) => card.hash), ...(store.retiredCloudCardHashes || [])])
    const retiredHashes = replace ? [...known] : null
    const added = []
    for (const item of input) {
      const code = normalizeCard(item?.code)
      const cloudPoints = item?.cloudPoints
      if (!validCard(code) || !Number.isSafeInteger(cloudPoints) || cloudPoints < 1 || cloudPoints > 1000000) return res.status(400).json({ error: '存在无效卡密或面额' })
      const hash = tokenHash(code)
      if (known.has(hash)) return res.status(409).json({ error: '卡密重复，整批未导入' })
      known.add(hash)
      added.push({ hash, code, masked: code.length >= 10 ? code.slice(0, 5) + '***' + code.slice(-4) : '***' + code.slice(-4), suffix: code.slice(-6), cloudPoints })
    }
    const updatedStore = {
      ...store,
      cloudCards: replace ? added : [...store.cloudCards, ...added],
      ...(replace ? { retiredCloudCardHashes: retiredHashes } : {}),
    }
    writeStore(updatedStore)
    store = updatedStore
    res.json({ count: added.length, replaced: replace })
  })

  return { requireAuth, requireAdmin, listUsers, listAccountIdentities, spendCredits, refundCredits, chargeAvailableCredits, getUserCredits }
}
