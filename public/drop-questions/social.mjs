import { getClient } from '/games/shared/net.js'
import { album } from './postcards.mjs'
import { book } from './keepsakes.mjs'
const $ = (id) => document.getElementById(id)
const add = (root, tag, text = '') => {
  const n = document.createElement(tag)
  n.textContent = text
  root.append(n)
  return n
}
const root = $('inside')
function field(form, label, type = 'text', max = 20) {
  const input = add(form, 'input')
  input.type = type
  input.maxLength = max
  input.placeholder = label
  input.setAttribute('aria-label', label)
  input.required = true
  return input
}
function action(form, title, fn, primary = false) {
  const b = add(form, 'button', title)
  if (primary) b.className = 'hot'
  if (fn) {
    b.type = 'button'
    b.onclick = async () => {
      b.disabled = true
      try {
        await fn()
      } catch {
        notice('İşlem tamamlanamadı. Bağlantını kontrol et.')
      } finally {
        b.disabled = false
      }
    }
  }
  return b
}
function notice(text) {
  let n = $('feedback') || add(root, 'small')
  n.id = 'feedback'
  n.setAttribute('role', 'status')
  n.textContent = text
}
function open(title) {
  root.replaceChildren()
  $('modalTitle').textContent = title
  if (!$('modal').open) $('modal').showModal()
}
async function rpc(op = 'list', arg = '') {
  const client = await getClient()
  const { data, error } = await client.rpc('dropq_social', { op, arg })
  if (error) throw error
  return data
}
let signed = false
async function refresh() {
  const client = await getClient()
  const {
    data: { session },
  } = await client.auth.getSession()
  signed = !!session
  $('account').textContent = signed ? 'Arkadaşlar' : 'Giriş yap'
  $('register').hidden = signed || $('lobby').hidden
  if (signed) {
    const me = await rpc()
    if (me?.nick && $('nick') && !$('nick').value) $('nick').value = me.nick
  }
}
function login(signup) {
  open(signup ? 'Kayıt ol' : 'Giriş yap')
  add(
    root,
    'p',
    'BAKHY hesabınla arkadaş ekleyebilir ve birlikte oynadığın günleri takip edebilirsin.',
  )
  const f = add(root, 'form'),
    email = field(f, 'E-posta', 'email', 254),
    pass = field(f, 'Şifre', 'password', 128)
  email.autocomplete = 'email'
  pass.autocomplete = signup ? 'new-password' : 'current-password'
  if (signup) pass.minLength = 8
  if (signup)
    add(
      f,
      'small',
      'En az 8 karakter. Hesabını e-postayla doğrulaman gerekecek.',
    )
  const submit = action(f, signup ? 'Kayıt ol' : 'Giriş yap', null, true)
  action(f, signup ? 'Zaten üyeyim' : 'Yeni hesap', () => login(!signup))
  f.onsubmit = async (e) => {
    e.preventDefault()
    submit.disabled = true
    try {
      const client = await getClient(),
        credentials = { email: email.value.trim(), password: pass.value }
      const { data, error } = signup
        ? await client.auth.signUp({
            ...credentials,
            options: { emailRedirectTo: location.origin + '/drop-questions/' },
          })
        : await client.auth.signInWithPassword(credentials)
      if (error) {
        notice(
          error.status === 429
            ? 'Biraz bekleyip yeniden dene.'
            : signup
              ? 'Kayıt tamamlanamadı. E-posta ve şifreni kontrol et.'
              : 'Giriş yapılamadı. Bilgilerini ve e-posta onayını kontrol et.',
        )
        return
      }
      pass.value = ''
      if (!data.session) {
        notice(
          'Onay e-postası için gelen kutunu kontrol et. Onaydan sonra giriş yapabilirsin.',
        )
        return
      }
      await refresh()
      await friends()
    } catch {
      notice('Sunucuya ulaşılamadı.')
    } finally {
      submit.disabled = false
    }
  }
  email.focus()
}
async function friends(data) {
  open('Arkadaşlar')
  const me = data || (await rpc())
  if (!me) {
    add(
      root,
      'p',
      'Arkadaşlarının göreceği takma adı seç. E-posta adresin paylaşılmaz.',
    )
    const f = add(root, 'form'),
      nick = field(f, 'Takma ad')
    action(f, 'Profil oluştur', null, true)
    f.onsubmit = async (e) => {
      e.preventDefault()
      try {
        const user = await rpc('profile', nick.value.trim())
        $('nick').value = user.nick
        await friends(user)
      } catch {
        notice('Profil oluşturulamadı. Takma adını kontrol et.')
      }
    }
  } else {
    add(root, 'strong', me.nick)
    add(root, 'small', 'Arkadaş kodun')
    add(root, 'code', me.code).className = 'copy'
    action(root, 'Kodu kopyala', async () => {
      await navigator.clipboard.writeText(me.code)
      notice('Kopyalandı.')
    })
    action(root, 'Yenile', () => friends())
    const f = add(root, 'form'),
      code = field(f, 'Arkadaş kodu', 'text', 16)
    action(f, 'İstek gönder', null, true)
    f.onsubmit = async (e) => {
      e.preventDefault()
      try {
        await friends(await rpc('invite', code.value))
        notice('İstek listeni güncelledik.')
      } catch {
        notice('Arkadaş kodunu ve bekleyen isteklerini kontrol et.')
      }
    }
    add(
      root,
      'p',
      'Birlikte oyun bitirdiğiniz her gün seri büyür. Bakü saatine göre bir gün atlarsanız sıfırlanır.',
    )
    for (const friend of me.friends) {
      const item = add(root, 'section')
      add(item, 'h3', friend.nick)
      add(
        item,
        'small',
        friend.accepted
          ? friend.days
            ? '🔥 ' +
              friend.days +
              ' gün' +
              (friend.today
                ? ' · Bugün tamamlandı'
                : ' · Bugün birlikte oynayın')
            : 'Birlikte oynayıp seri başlatın'
          : friend.incoming
            ? 'Arkadaşlık isteği'
            : 'Yanıt bekleniyor',
      )
      if (friend.accepted) {
        const duo = add(item, 'div')
        duo.className = 'duo'
        for (const [label, value] of [
          ['Birlikte oyun', friend.matches || 0],
          ['Seri', friend.days],
          ['En uzun seri', friend.best || friend.days],
        ]) {
          const col = add(duo, 'div')
          add(col, 'strong', String(value))
          add(col, 'small', label)
        }
        action(
          item,
          'İkimizin alanı',
          () => album(friend, () => friends()),
          true,
        )
        action(item, 'Anı defterim', book)
      }
      if (!friend.accepted && friend.incoming)
        action(
          item,
          'Kabul et',
          async () => friends(await rpc('accept', friend.code)),
          true,
        )
      action(
        item,
        friend.accepted
          ? 'Arkadaşlıktan çıkar'
          : friend.incoming
            ? 'Reddet'
            : 'İsteği geri çek',
        async () => {
          if (
            !friend.accepted ||
            confirm(
              'Bu arkadaşlığı ve ortak seriyi sonlandırmak istiyor musun?',
            )
          )
            await friends(await rpc('remove', friend.code))
        },
      )
    }
    action(root, 'Oyun profilini sil', async () => {
      if (
        !confirm(
          'Drop Questions profilin, arkadaşlıkların ve serilerin silinecek. BAKHY hesabın korunacak. Devam edilsin mi?',
        )
      )
        return
      await rpc('delete')
      $('nick').value = ''
      $('modal').close()
    })
  }
  action(root, 'Çıkış yap', async () => {
    const { error } = await (await getClient()).auth.signOut({ scope: 'local' })
    if (error) throw error
    location.assign('/drop-questions/')
  })
}
export function social() {
  $('book').onclick = book
  $('account').onclick = () =>
    signed ? friends().catch(() => notice('Liste alınamadı.')) : login(false)
  $('register').onclick = () => login(true)
  refresh().catch(() => {})
}
export async function complete(ticket) {
  if (!signed || !ticket) return
  try {
    await rpc('play', ticket)
  } catch {
    $('network').textContent = 'Oyun tamamlandı ancak seri kaydedilemedi.'
  }
}
