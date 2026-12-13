import { library } from '../../public/drop-questions/questions.mjs'
import { wheelDeck } from '../../public/drop-questions/wheel-deck.mjs'
const split = (s) => s.split('|')
const alias = { Kıvılcım: 'İlkler', Flört: 'Çekim', İtiraf: 'Sırlar' }
export const topics = Object.keys(wheelDeck)
const levels = [1, 2, 3, 1, 1, 1, 3, 1, 5]
const themes = [
  /öp|dudak/i,
  /kıskan/i,
  /film|dizi|sinema/i,
  /hafta sonu|tatil|seyahat/i,
  /hediye|sürpriz/i,
  /fotoğraf|galeri/i,
  /mesaj|telefon/i,
  /ilk (buluş|randevu)/i,
  /sarıl|kucak/i,
  /dans|şarkı|müzik/i,
  /itiraf|sırr/i,
  /dokun|temas/i,
  /ses|fısıld/i,
  /gece|sabah/i,
  /rüya|hayal/i,
  /yemek|kahve|tatlı/i,
  /gül|komik/i,
  /kıyafet|giy/i,
  /cesaret|utan/i,
  /koku|parfüm/i,
]
const extra = [
  'İlk buluşmayı bir mahkeme tutanağı gibi anlatsan aleyhime hangi delili sunardın?|Birbirimizi yanlış numara sayesinde tanısaydık konuşmayı uzatmak için ne yazardın?|İlk kez bir arkadaşına benden bahsederken hangi detayı sansürledin?|Tanıştığımız gün benim yerime sen olsaydın ilk neyi fark ederdin?|İlk konuşmamızın bir dakikasını dinleyebilsen hangi anı seçerdin?',
  'Bir kafede yabancı olsak beni masandan kalkmadan nasıl yanına çağırırdın?|Sana tek kelime yazma hakkım var. Hangi kelime tüm planlarını değiştirir?|Bana bilerek geç cevap verdiğin en tatlı mesajım hangisiydi?|Beni bir sahnede üç saniyede çekici göstermek istesen kamerayı nereye tutardın?|Kollarımı sana açmadan önce yüzümde ne görüyorsun?',
  'Yanında olsam telefonundan hangi taslağı bana okurdun?|Beni ilk tanıdığında hakkımda tuttuğun hangi tahmin fena hâlde yanlıştı?|Beni kıskandığını belli etmemek için yaptığın en komik şey neydi?|Bir gece aklına gelip sabaha vazgeçtiğin teklif neydi?|Benim yanımda hangi konuda havalı görünmeye çalışıyorsun?',
  'Bir kavuşma sahnesi yazalım. Uçaktan indim, senin ilk repliğin ne?|Benimle birlikte sıkılmayı bile özlediğin bir gün oldu mu?|Özlediğinde dinlediğin bir ses kaydımı tarif eder misin?|Bu akşam sana bir eşya gönderebilsem hangisi yanındaymışım gibi hissettirir?|Aramızdaki mesafeyi bir geceliğine silsek sabaha neyi ertelerdik?',
  'Bir sahil kasabasında birlikte dükkân açsak kapıya ne yazardık?|Gece yarısından sonra tek müşteri biziz. Şefe ne hazırlatırdın?|Bir sabah aynı rüyada buluşsak birbirimizi hangi işaretten tanırdık?|Bir otel odasını tek bir anımızla dekore etsen ilk neyi koyardın?|İkimize bir sahne adı seçsen ilk konserimizi nerede verirdik?',
  'Kameranın kaydetmediği ama aklında kalan en güzel beş saniyemiz ne?|Bana kızgınken gülmemek için kendini tuttuğun bir anı anlatır mısın?|Bir günümüzü menüye koysan yemeğin adı ne olurdu?|Bir fotoğrafımızın kadraj dışında kalan hikâyesi neydi?|Şimdi ilk defa anlatsan inanmayacağım tesadüfümüz hangisi?',
  'Önümüzdeki on saniye ben hiçbir şeye şaşırmayacağım. Bana ne söylersin?|Bir bahsi kaybetsen bile yapmayı seveceğin görev ne?|Çok ciddi bir sesle bana en saçma flört cümleni söyler misin?|Beni kırmadan taklit edeceğin ilk huyum ne olur?|Cümleyi bitirir misin? Bunu hep bana sormanı istedim…',
  'Bir tartışmada seninle aynı tarafta olduğumu hangi kelime hatırlatır?|Hangimiz tatil planını yapar, hangimiz son dakika bozar?|Birlikte kullandığımız bir kelimenin sözlük anlamını değiştirsek ne yazardık?|İkimizin en iyi ortak icadı hangi alışkanlığımız?|Birimiz yorulunca diğerinin yapabileceği en küçük iyilik ne?',
  'Sana ilk hangi isteğimi fısıldasam gülümseyerek bana yaklaşırdın?|Bir gecenin ilk on dakikasında bütün inisiyatif sende olsa neyi özellikle yavaş yapardın?|Sana dokunmadan sana yakın olduğumu nasıl hissettirebilirim?|Birlikte denemeyi istediğin bir şeyi konuşmak için nasıl bir giriş yapmamı istersin?|Yakınlaştığımız bir anın hangi ayrıntısını tekrar tekrar hatırlıyorsun?',
]
export const deck = []
for (const [i, topic] of topics.entries()) {
  const cat = Object.keys(library).find((k) => (alias[k] || k) === topic)
  for (const q of [...wheelDeck[topic], ...library[cat], ...split(extra[i])]) {
    const family = themes.findIndex((r) => r.test(q))
    deck.push({
      topic,
      q,
      level: Math.max(
        levels[i],
        /öpüc|öpüş|öpme|dudak|boyn|dokunuş|flört/i.test(q) ? 2 : 1,
      ),
      family: family < 0 ? topic : 'f' + family,
    })
  }
}
export const pick = (a) => a[Math.floor(Math.random() * a.length)]
export const shuffle = (a) => {
  a = [...a]
  for (let i = a.length - 1; i > 0; i--) {
    let j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}
export function question(s, topic, max = s.level) {
  const eligible = deck.filter(
    (x) => x.level <= max && (!topic || x.topic === topic),
  )
  if (!eligible.length) return question(s, null, max)
  let list = eligible.filter((x) => !s.seen.includes(deck.indexOf(x)))
  if (!list.length) {
    const used = new Set(eligible.map((x) => deck.indexOf(x)))
    s.seen = s.seen.filter((i) => !used.has(i))
    list = eligible
  }
  const fresh = list.filter((x) => !s.families.includes(x.family))
  const card = pick(fresh.length ? fresh : list)
  s.seen.push(deck.indexOf(card))
  s.families = [...s.families.slice(-6), card.family]
  return card.q
}
export const tasks = split(
  'Partnerinin sana bir lakap bulmasını sağla|Sana ilk buluşmanızdan bir anı anlattır|Ona bir şarkı mırıldat|Birlikte gideceğiniz şehri ona söylet|Konuşmada bir meyve adı geçmesini sağla|Sana komik bir sesli taklit yaptır|İkinize özel bir işaret buldur|Seni güldürmeye çalışmasını sağla|Ona çocukluk hayalini anlattır|Sana bir film önermesini sağla|Senden bir ipucu istemesini sağla|Onun bir şeye üç kelimelik isim bulmasını sağla',
)
export const dimensions = split(
  'Romantizm|Mizah|Merak|Cesaret|Heyecan|Sürpriz|Nostalji|Yakınlık',
)
export const choices = split(
  'Bir gecelik kaçamak|Deniz feneri|Dağ evi|Çatı katı|Gece treni',
)
export const sets = `Bir kapı seç|Plakçı|Dans kulübü|Kitapçı|Gece pazarı
Seni en hızlı ne güldürür|Taklidim|Sakarlığım|Kötü şakam|Sessiz bakışım
Bir saatliğine yetenek seç|Zihin okuma|Işınlanma|Zamanı durdurma|Görünmezlik
Sana kahvaltıyı nasıl getireyim|Yatağa|Piknik sepetinde|Sürpriz notla|Kendi tarifimle
Bir sır için ne verirsin|Şarkı|Bir itiraf|Dans|Bir dilek
Filmin son karesi|Koşan iki kişi|Boş masa|Açılan zarf|Kapanan kapı
Hangi günü tekrar yaşarsın|İlk görüşme|Bir yolculuk|Bir kutlama|Plansız bir gün
Aramızdaki gizli işaret|Göz kırpma|Üç nokta|Mavi kalp|Çift dokunuş
Bir düeti seç|Tango|Karaoke|Piyano|Rap atışması
Yolumuzu kaybettik|Harita aç|Yürümeye devam|Birine sor|Kafeye gir
Hangi hediye kalır|El yazısı|Koku|Fotoğraf|Konser bileti
Bir akşam kuralı|Telefon yok|Plansız|Sadece sorular|Roller değişsin
Kimin hikâyesi olalım|Rakip aşçılar|İki casus|Eski dostlar|Yabancılar
Seni anlatan renk|Bordo|Fildişi|Gece mavisi|Zümrüt
İlk neyi fark edersin|Ses|Eller|Bakış|Gülümseme
Küçük bir kaçamak|Son vapur|Gizli bahçe|Çatı sineması|Sahilde kahve
Bir koku seç|Yağmur|Tarçın|Deniz|Taze kahve
Şimdi hangisini duymak istersin|İyi ki varsın|Hazırlan|Kapıya bak|Bir hayalim var
Hikâyemizin türü|Komedi|Gizem|Macera|Müzikal
Beni ne ele verir|Kaşlarım|Gülüşüm|Susmam|Konuşma hızım`
  .split('\n')
  .map(split)
export const situations = split(
  'Birbirimize gizlice aynı hediyeyi almışız|Şarkımızı bir sokak müzisyeni çalıyor|Eski mesajlarımızdan birini sana sesli okuyorum|Birlikte hiç bilmediğimiz bir şehre gidiyoruz|Sana ilk izlenimimi anlatıyorum|Plansız bir gece yürüyüşüne çıkıyoruz|Birbirimizin kıyafetlerini seçiyoruz|Davetiyesiz bir maskeli baloya geldik|Uyumadan önce sana bir mektup okuyorum|Arkadaşların yanında sana serenat yapıyorum|Bir günlüğüne rollerimizi değiştiriyoruz|Sana özel bir yemek tarifi uyduruyorum|Sana ilk kez şiir yazıyorum|Bir düğünde beraber dans ediyoruz|Fotoğraf kabininde son kareye bir saniye var|Birbirimize on yıl sonra açılacak notlar bırakıyoruz|Aynı rüyayı gördüğümüzü öğreniyoruz|İlk buluşmamızı taklit ediyoruz|Senin sesinle kaydedilmiş bir sabah alarmım var|Bir pazar günü bizi kimse bulamıyor',
)
export const venues = split(
  'Otel barı|Gece treni|Maskeli balo|Yağmur altında bir kitapçı|Son uçuş kapısı|Bir düğünün terası|Issız bir tatil köyü',
)
export const events = split(
  'Işıklar söndü. Tek mum masanızda.|Son araç beş dakika sonra kalkıyor.|Garson yanlışlıkla size iki kişilik rezervasyon getirdi.|Dışarıda yağmur başladı. Tek şemsiye var.|Bir not düştü. Üzerinde ikinizin de tanıdığı bir isim yazıyor.|Şarkı değişti. Pistin ortası boş.|Bir fotoğrafçı bu anı çekmek için izin istiyor.|Sabah oldu. Son bir cümle hakkınız var.',
)
export const lots = split(
  'Bir sonraki oyunu önerme hakkı|Sana özel üç cümlelik bir mektup|Bir şarkı ithafı|Birlikte yapılacak sürpriz plan|Partnerinin en komik taklidi|Gizli bir iltifat|Bir randevu hayali|Bir sonraki filmin seçimi',
)
export const stakes = split('Birlikte gülmek|Romantizm|İtiraf|Çekim|Mahrem')
export const challenges = split(
  'Birbirinize tek kelimelik iltifat edin|Bir kahkaha taklidi yap|Bir sonraki buluşmanın ilk cümlesini yaz|Bir şarkıyı üç emojiyle anlat|Birlikte yeni bir selamlaşma uydurun|Bir anıyı haber spikeri gibi anlat|Partnerinin en sevimli huyunu tarif et|Beraber bir gezegen adı uydurun',
)
