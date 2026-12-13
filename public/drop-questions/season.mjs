import { wheelDeck } from './wheel-deck.mjs'
import { library } from './questions.mjs'
const rows = (s) => s.split('\n').map((line) => line.split('|'))
const scenes =
  rows(`İlkler|İlk kez göz göze geldik|İlk buluşmaya on dakika kaldı|İlk mesajı sen yazacaksın|İlk defa elin elime değdi|İlk kahvemizi içtik|İlk kez beni arkadaşlarına anlatıyorsun|İlk dansımız başlıyor|İlk defa evine misafir oldum|İlk kez aynı şehirde uyandık|İlk uzun telefon konuşmamız bitti|İlk buluşmada hesap geldi|İlk fotoğrafımız çekiliyor|İlk ortak şarkımız çaldı|İlk gece yürüyüşümüzdeyiz|İlk kez sesimi duydun|İlk kez ikimiz de sustuk|İlk yolculuğumuz başlıyor|İlk öpücüğe bir nefes kaldı|İlk kez beni güldürdün|İlk vedamızı yeniden yaşıyoruz
Çekim|Kalabalıkta gözümü senden ayırmıyorum|Masada dizlerimiz birbirine değdi|Saçımı düzeltmek için yaklaştın|Dans ederken müzik sustu|Boynumda sevdiğin koku var|Yan yana otururken elimi tuttun|Sana yeni bir takma adla seslendim|Kulağına doğru eğildim|Gömleğimin kolunu kıvırıyorum|Kapıdan sana gülümseyerek girdim|Birbirimize çok yakın bir fotoğraf çekiyoruz|Bakışma yarışında son beş saniye|Sen konuşurken dudaklarına baktım|Asansörde yalnız kaldık|Gece yarısı sesli mesajım geldi|Parmaklarımız aynı kitapta buluştu|Sana doğru bir adım attım|Aynada göz göze geldik|Sana ceketimi verdim|İlk kez beni dans ederken gördün
Sırlar|Yanlışlıkla sana bir taslak gönderdim|Adımı telefonunda sakladın|İkimizden başka kimse uyanık değil|Bir dileğini anlatma hakkın var|Sana küçük bir not bıraktım|Yakın arkadaşın bizi sordu|Gizli bir çalma listen var|Bir günlüğüne aklımı okuyabilirsin|Masada kilitli bir kutu bulduk|Bir sır karşılığında bir sır vereceğim|Eski bir mesajımızı buldun|Bir cümleyi silmeden önce yakaladım|Benden sakladığın bir sürpriz var|Bir fotoğrafımız cebinden düştü|Bir rüyanda beni gördün|Bana anonim bir mektup yazıyorsun|Kalbinden geçenler bir anlığına ekranda|Sana dürüstlük için on saniye verdim|Bir itirafın ucundayız|Gelecekteki sen bize bir sır verdi
Özlem|Uçağım yeni indi|Vedaya beş dakika kaldı|Yastığında kokum kalmış|Aramızda üç saat fark var|Gece ekranda uyuyakaldım|Bir ay sonra kapını çaldım|Benden gelen bir paket açtın|Sesimi bir hafta sonra duydun|Son otobüs kalktı|Eski bir videomuz karşına çıktı|Buluşmaya bir gece kaldı|İlk defa doğum gününde uzağım|Sana bir şehirden kartpostal attım|Dönüş biletini aldım|Kafede karşındaki sandalye boş|Beni en sevdiğimiz yerde bekliyorsun|Telefonun şarjı yüzde bir|Görüntülü konuşmamız dondu|Yağmurda beni hatırladın|Kavuştuğumuzda sarılma uzadı
Hayal|Boş bir sinema bize kaldı|Bir adada bir günümüz var|Bir gece için zaman durdu|Gece treninde aynı kompartımandayız|Paris’te yolumuzu kaybettik|Bir otelin çatısında gün batıyor|Birlikte bir caz barı açtık|Bir filmde başrolüz|Bir kır evinde kar yağdı|Sahilde kimse kalmadı|Bir baloda maskeliyiz|Bir günlüğüne yabancıyız|Bir yatın güvertesinde sabahlıyoruz|Şehri yukarıdan izliyoruz|Bir stüdyoda tek mikrofon var|Eski bir plakçıda kilitli kaldık|Tatilin son gecesi uzadı|Bir evin anahtarını paylaştık|Karanlıkta bir mum yaktık|Bir zaman makinesi bulduk
Anılar|Galeride ilk fotoğrafımız açık|En çok güldüğümüz geceyi hatırla|En uzun yürüyüşümüzü düşün|Birlikte yediğimiz bir tatlıyı hatırla|En komik yanlış anlaşılmamızı düşün|İlk hediyelerimizi hatırla|En plansız buluşmamızı düşün|Birlikte dinlediğimiz bir şarkı çaldı|Birbirimize destek olduğumuz bir günü düşün|En tatlı sakarlığımı hatırla|Bir barışma anımızı düşün|En sevdiğin mesajımı yeniden açtın|Birlikte çektiğimiz bir videoyu düşün|Geç saate kadar konuştuğumuz bir akşamı hatırla|Birbirimizi şaşırttığımız bir günü düşün|İçimizden birinin utandığı bir anı hatırla|Eski bir buluşma yerimize döndük|Bir kahkahanı hâlâ hatırlıyorum|Sana söylediğim bir iltifatı düşün|En huzurlu sessizliğimizi hatırla
Cesaret|Bir dakika boyunca ilk adım sende|Sana tek kelimelik bir meydan okuma verdim|Dudak okumaya çalışıyorum|Sıradaki buluşmanın yönetmeni sensin|Bir tur boyunca hiç konuşamıyoruz|Telefonun ses kaydı açık|Bana tek bir emoji gönderebilirsin|Sana bir dilek hakkı verdim|Boş bir kâğıt ve kalem önünde|Birlikte karaoke sırasındayız|Kameraya on saniye bakıyoruz|Benim rolüme girdin|Berabere kaldık ve ödülü sen seçiyorsun|Gözlerimi kapattım ve bekliyorum|Bir dakika boyunca evet ve hayır yasak|Cesaret kartı elinde|Bir mesajı yalnız üç kelimeyle yazacaksın|Birbirimizi güldürmek yasak|Buluşma davetini sen yapıyorsun|Bana bir ipucu bırakacaksın
Uyum|İkimiz de yorgun bir gün geçirdik|Aynı hafta sonu için iki plan yaptık|Ben erken uyandım sen uykulusun|Yeni bir gelenek başlatıyoruz|Benim moralim biraz bozuk|Dışarı çıkmakla evde kalmak arasındayız|İkimizin de telefonları kapalı|Salonun rengini birlikte seçiyoruz|Mutfakta aynı anda yemek yapıyoruz|Birimiz sessizlik istiyor|Bize beklenmedik iki saat kaldı|İkimiz de sürpriz hazırlamışız|Restoranda son lokma kaldı|Birlikte ilk bütçemizi planlıyoruz|Arabada müzik sırası sende|İkimiz de aynı şeyi söylemek üzereyiz|Arkadaşların yanında elini tuttum|Bir yol ayrımına geldik|Birimiz çok heyecanlı diğeri sakin|Bugün ikimiz de şımartılmak istiyoruz
Mahrem|Öpüşmeye bir an ara verdik|Elini belime koymanı istedim|Işığı biraz kıstık|Geceyi yavaşlatmak istiyoruz|Boynuma bir öpücük kondurdun|İkimiz de aynı fanteziyi dile getirdik|Dudaklarımız neredeyse birbirine değiyor|Bir öpücüğün süresini sen belirliyorsun|Özel bir akşam için kapıyı kapattık|Bu gece ilk adımı bana bıraktın|Birbirimize masaj yapıyoruz|Yatağın kenarında yan yana oturuyoruz|Bana bir arzunu fısıldadın|Sabah sarılarak uyandık|İlk kez yeni bir pozisyon konuşuyoruz|Temponun değişmesini istiyorsun|Aynı battaniyenin altına girdik|Birbirimize özel bir işaret seçiyoruz|Sana nerene dokunmamı istediğini sordum|Yakınlaştıktan sonra sessizce sarıldık`)
const prompts =
  rows(`İlkler|O an benden hangi sinyali beklerdin|İç sesin ne söylerdi|Beni etkilemek için hangi küçük numarayı denerdin|Bunu tekrar yaşasak neyi daha erken yapardın|Sence hangimiz daha heyecanlı olurdu, neden|Gerginliğini hangi hareketin ele verirdi|Beni o an üç kelimeyle nasıl anlatırdın|Zamanı nerede durdurmak isterdin|En yakın arkadaşına ne yazardın|Hangi cesur cümleyi söylemeye çekinirdin|Benden hoşlandığını nasıl belli ederdin|O an hangi şarkı çalsın|Benim aklımdan ne geçiyor sence|Bir sonraki buluşmanın sözünü nasıl alırdın|Seni güldürmek için ne yapabilirdim|O anı film yapsak son replik ne olurdu|Bana şimdi hangi tavsiyeyi verirdin
Çekim|O anda bakışın nereye kayar|İlk hangi ayrıntımı fark edersin|Kalp atışını nasıl gizlersin|Beni biraz daha yakına nasıl çağırırsın|Aklından geçen en flörtöz cevap ne|Sence seni etkilemeye çalıştığımı nereden anlarsın|İkimizin arasındaki gerilimi hangi kelime artırır|Bana hangi iltifatı edersin|Hangi hareketim bütün havayı dağıtır|Beni utandırmak için ne söylersin|Bu anı nasıl uzatırsın|Bir sonraki hamleyi kim yapsın, nasıl|Kendine hâkim olamadığın bir gülümseme mi, ciddi bir bakış mı|Bunu bir mesajla nasıl devam ettirirsin|O anda yaklaşmamı istediğini nasıl anlarım|Hangi kıyafetim sahneyi tamamlar|Karşılık vermek için üç saniyen var, ne yaparsın
Sırlar|Bana hangi soruyu sormaya cesaret edersin|Söylemeye çekindiğin en tatlı şey ne|Hangi küçük kıskançlığını itiraf edersin|Bunu aramızda tutmak için hangi kod adını seçersin|Bana dair hangi tahmininin doğru çıkmasını dilersin|Konuyu değiştirmek için nasıl bir şaka yaparsın|Seni ele veren küçük alışkanlığın ne|Beni şaşırtacak bir düşüncen ne|Benim hangi itirafımı duymayı umarsın|Bana söylemediğin hangi iltifatı söylersin|Yüz ifademden ne okumaya çalışırsın|Bir cümleyi yarıda kessen nasıl başlardı|Aramızdaki hangi şakayı kimse anlamaz|Ne söylersem rahatça açılırsın|Bunu bir emojinin arkasına gizlesen hangisini seçersin|Beni ne kadar iyi tanıdığını hangi soruyla kanıtlarsın|Beni ilk tanıdığında hakkımda neyi yanlış tahmin etmiştin
Özlem|İlk duymak istediğin cümle ne|O an en çok hangi küçük alışkanlığımı ararsın|Bana yedi kelimelik bir mesaj yazsan ne yazarsın|Bana hangi ses kaydını dinletirsin|Birlikte yapacağımız ilk plan ne olur|Yanına ışınlansam ilk on saniyede ne yaparsın|Beni güldürmek için hangi anımızı anlatırsın|Hangi kokuyu hatırlarsın|Neyi söylemeden anlamamı istersin|Bu duyguyu hangi şarkıyla paylaşırsın|O an benden nasıl bir sürpriz beklersin|Aramızdaki mesafeyi ne unutturur|Bir sonraki sabahı nasıl hayal edersin|Beni en çok neye sarılırken düşünürsün|Sence hangimiz daha duygusal davranır, neden|Birlikte olduğumuz hangi sıradan günü özlersin|Benim için hangi küçük sözü tutmak istersin
Hayal|İlk sahneyi nasıl açarsın|İkimize tek bir kural koysan ne olur|Gecenin sürprizi ne olsun|Sana nasıl hitap etmemi istersin|Beni dansa nasıl kaldırırsın|Hangimiz başını tatlı bir belaya sokar, nasıl|Yanında hangi tek eşyayı getirdin|İkimizin de yıllarca hatırlayacağı şey ne olur|Son beş dakikayı nasıl geçiririz|Beni nerede öpmek isterdin|Sahneye bir renk ve bir koku seçsen ne olurdu|Hangi çılgın fikrine beni ikna edersin|Telefonuma hangi gizli notu bırakırsın|Şimdi bana ne giydirirdin|Hangi dileğini hemen gerçekleştirirdin|Sahneyi bir komediye çevirecek kazamız ne olur|Bana ilk hangi soruyu sorardın
Anılar|Aklında kalan en net detay ne|Benim unuttuğumu düşündüğün ne var|Bunu tekrar yaşasak ne değişsin|O anki hâlime ne söylemek isterdin|Hangi duygunu benden sakladın|Bunu bir fotoğrafla anlatsan kadrajda ne olur|Sence bu anı ben nasıl anlatırım|Bu anıya nasıl bir isim verirdin|Şimdi gülüp o zaman ciddiye aldığın şey neydi|O günden bugüne bizde ne değişti|Bana dair ne öğrendin|Bunu yeniden canlandırmak için nereye gidelim|Benim hangi mimiklerim aklında kaldı|O anı bir filme koysan hangi şarkı çalardı|O zamanki sen bugünkü bizi görse ne derdi|Bu hikâyeyi anlatmaya hangi cümleyle başlarsın|O anı hatırlatacak bir hediye ne olurdu
Cesaret|Bana nasıl meydan okursun|Beni üç kelimeyle nasıl kızartırsın|En beklenmedik hamlen ne olur|Bir kuralı değiştirebilsen neyi değiştirirsin|Benden bir ödül istesen ne seçersin|Şu an bana hangi soruyu sormaya cesaret edersin|Hangi komik taklidimi yaparsın|İlk kim güler, neden|Tatlı bir iddiaya ne koyarsın|Benden bir itirafı nasıl alırsın|Bana cevaplaması zor hangi iki seçenek sunarsın|Sana meydan okumamı istediğin şey ne|Hangi yaratıcı bahaneyle bana yaklaşırsın|Oyunbozanlık yapmadan nasıl hile yapmış gibi görünürsün|Benden ne yapmamı istersin|Beni şaşırtacak en romantik fikrin ne|Bu anı kazandığını nasıl kutlarsın
Uyum|İlk kim ne önerir|İkimizin de yüzünü güldürecek çözümün ne|Seni düşündüğümü hangi ayrıntıdan anlarsın|Benden hangi küçük jesti beklersin|Birlikte hangi alışkanlığı başlatalım|Rolleri değişsek benim gibi ne yaparsın|İkimizin ortak zaafı ne olur|Söze gerek kalmadan nasıl anlaşırız|Bana nasıl destek olmak istersin|En büyük farkımız burada nasıl ortaya çıkar|Hangi konuda beni şaşırtırsın|Benden beklemediğin ama hoşuna gidecek şey ne|Birimizin hangi huyu günü kurtarır|Bunu eğlenceli bir oyuna nasıl çevirirsin|İlk hangi konuda aynı fikirde oluruz|Kendi alanına ihtiyaç duyduğunu nasıl söylersin|Bu anı daha romantik yapan ayrıntı ne olur
Mahrem|Senden duymamı istediğin en net cümle ne|Hangi dokunuşun biraz daha sürmesini istersin|Bana en çok nereden öpülmek istediğini nasıl söylersin|Bir sonraki adımı sen seçsen nasıl ilerleriz|Neyi ağırdan almak hoşuna gider|O anda kulağına ne fısıldamamı istersin|Temponun tam istediğin gibi olduğunu nasıl anlatırsın|Hangi bakışım heyecanını artırır|Birlikte denemeyi merak ettiğin bir yenilik ne|Sana durup sormamı istediğin şey ne|Hangimiz yönlendirsin, neden|Ne yaparsam daha rahat hissedersin|Bana sakladığın en cesur iltifat ne|Hangi küçük detay arzunu en çok artırır|Ellerimi nerede hissetmek isterdin|Sence en çekici davet cümlem ne olur|Bu anı nasıl bitirmek isterdin`)
const quick =
  rows(`İlkler|Heyecanın kaçta kaç|İlk cümlen ne|Ne giymiş olurdun|Neyi prova ederdin|İlk kim kızarırdı|Neye dikkat ederdin|Hangi bakışımı arardın|Sana nasıl gülümseyeyim|İlk yanlışın ne olurdu|İçinden ne geçirirdin|Beni nasıl güldürürdün|Cesaretin neye yeterdi|Hangi kokuyu seçerdin|Nasıl hatırlanmak isterdin|Bana bir ipucu verir misin|Kime anlatırdın|Anın başlığı ne
Çekim|Kalbin mi aklın mı|Hangi söz seni eritir|Kaç saniye dayanırsın|Elimi tutar mısın|Bana ne fısıldarsın|Gözlerini kaçırır mısın|Seni ne heyecanlandırır|Kalbin nasıl atar|Mesafemiz ne kadar olsun|Hangi şarkı yakışır|Hamlen ne|Bakışım sana ne diyor|Aklın nerede|Beni nasıl şaşırtırsın|Bir iltifat seçer misin|Sıra kimde|Bir öpücük mü, bir soru mu
Sırlar|Şifremiz ne olsun|Beni neye inandırırsın|Kim önce çözülür|Hangi ayrıntı seni ele verir|Susmak mı anlatmak mı|İtirafına nasıl başlarsın|Benden ne gizleyemezsin|Hangi cevabımdan korkarsın|Gerçeği nasıl öğrenirsin|Neyi merak ettin|Aklına gelen ilk isim ne|Bana neyi itiraf edersin|Bir ipucu versen ne olur|En komik tahminin ne|Ne duyarsan şaşırırsın|Bunu nasıl saklarız|İlk hangi soruyu sorarsın
Özlem|Neye sarılırsın|Bana ne söylersin|Saat kaç olsun|Kavuşmaya ilk planın ne|Benden ne duymak istersin|İlk neremi öpersin|Aklındaki şarkı ne|En çok neyi özledin|Sesim mi kokum mu|Kim daha zor vedalaşır|Ne kadar sarılalım|Sonraki mesajın ne|Beni nerede hayal edersin|Bana ne getirirsin|Hangi anımız aklında|Hangi fotoğrafı açarsın|İçinde kalan söz ne
Hayal|Saat kaçta başlarız|İlk durağımız neresi|Biz hangi filmdeyiz|Kostümün ne|Hangi kuralı koyarsın|Tek dileğin ne|Kim maceraya atılır|Yanımızda ne olsun|Sana ne diyeyim|Hangi sır açığa çıkar|Neyi kutluyoruz|Ne sipariş edersin|Sabaha nerede uyanalım|Bizi kim oynasın|Ne dinliyoruz|Beni nasıl bulursun|Son söz kimin
Anılar|Hangi renkti|Kim ilk güldü|Hangi mevsimdi|Bir ses hatırlıyor musun|Neye şaşırmıştın|O gün sana ne kattı|Sence ben ne hissettim|Geri döner miydin|Bir kare seçsen hangisi|Bana ne demek istedin|Hangi söz kaldı|Sen ne giymiştin|Nerede olmayı dilerdin|Neyi yeniden yapalım|Neyi unutamamışsın|Ne hissettin|Şimdi ne eklerdin
Cesaret|İlk sözün ne|Bahsin ne|Bir kelime seçer misin|Kaybedene ne var|Bana ne emanet edersin|Ödülün ne olsun|İlk kuralın ne|Neye cesaret edersin|Beni nasıl kandırırsın|Bir dilek tutar mısın|Taklidimi yapar mısın|Bana bir bilmece sorar mısın|Neyi yasaklarsın|İlk kim pes eder|Zorluk kaç olsun|Bir sır söyler misin|Son hamlen ne
Uyum|Kim karar versin|İlk çözümün ne|Ben ne seçerdim|Ortak noktamız ne|Sen neye ihtiyaç duyarsın|En iyi jest ne|Nasıl anlaşırız|Küçük sürprizin ne|Bana ne sorarsın|Kim daha sabırlı|İlk önceliğin ne|Bir önerin var mı|Hangi huyumuz aynı|Ne paylaşalım|Sana nasıl yardım edeyim|Bize ne iyi gelir|Neye güleriz
Mahrem|Nerene dokunayım|Beni nasıl yönlendirirsin|Ritmi kim belirler|İlk isteğin ne|Neye ara verelim|Hangi söz başını döndürür|Neyi tekrar edelim|Işık nasıl olsun|Sana nasıl sarılayım|İlk öpücük nereye|Hangi arzunu söylersin|Benden ne bekliyorsun|Nasıl yakınlaşalım|Neyi uzatalım|Kulağıma ne söylersin|Ellerim nerede olsun|Gözler açık mı kapalı mı`)
const places =
  'Güneş doğmadan hemen önce|Bir yaz akşamı sahilde|Eski bir otelin lobisinde|Dönüş yolunda arabada|Son vapurun güvertesinde|İlk kar yağarken|Sabah kahvesinden önce|Bakü’de rüzgârlı bir gecede|Güzel bir haber aldıktan sonra|Aylar sonra ilk tatilimizde|Yıldönümümüzün son saatinde|Yağmurlu bir pazar günü|Dar bir sokakta yürürken|Yeni bir şehirde ilk gecemizde|Bir konser çıkışında|Gece yarısı mutfakta|Uzun bir ayrılıktan sonra|Bir akşamüstü balkonda|Mum ışığında bir yemekte|En sevdiğimiz şarkı çalarken'.split(
    '|',
  )
const aces = rows(`Nereye kaçalım|Çatı katı|Issız koy|Caz barı|Gece treni
Sahnenin müziği|Derin bas|Yavaş piyano|Eski bir tango|Sadece nefesler
Benden ilk ne istersin|Bir sır|Bir öpücük|Bir dans|Bir söz
Aramızdaki işaret|Göz kırpmak|İki kez dokunmak|Bir şarkı açmak|Tek kelime
Gecenin sürprizi|Gizli bir mektup|İki bilet|Evde sinema|Manzaralı oda
Hangi oyunu başlatırsın|Bakışma|Doğruluk|Rol değişimi|Sessiz sinema
İlk hamle|Elimi tut|Bir şey fısılda|Bana yaklaş|Beni güldür
Beni nasıl karşılarsın|Kocaman sarıl|Kapıda dans|Tatlı bir şaka|Uzun bir bakış
Sonraki plan|Sokakta kahve|Gece yüzmesi|Battaniye altında film|Yıldızları saymak
Bana bir hediye seç|Parfüm|Plak|Fotoğraf|El yazısı not
Nasıl bir mesaj atarsın|Seni özledim|Kapıya bak|Bir hayalim var|Gözlerini kapat
Hangi sırrı istersin|İlk izlenimim|Son rüyam|En büyük zaafım|Bir kıskançlığım
Bir rengi seç|Vişne|Gece mavisi|Şampanya|Kömür siyahı
Rollerimiz ne olsun|Eski dostlar|İki yabancı|Gizli ajanlar|Rakip dansçılar
Hangisi daha çekici|Gizem|Cesaret|Mizah|Şefkat
Bana bir görev ver|İltifat et|Şarkı söyle|Sürpriz hazırla|Bir sır ver
Sahne nasıl bitsin|Öpücükle|Kahkahayla|Bir davetle|Devamı yarın`)
const pulse =
  'Beni dansa kaldırman|İlk adımı bana bırakman|Adımı kulağıma fısıldaman|Habersiz bir aşk notu bulmak|Gecenin planını senin yapman|Bir dakika gözlerini benden ayırmaman|Bana ilk izlenimini itiraf etmen|Şarkımızı mırıldanman|Elimi kendine çekmen|Benim için yazdığın bir şeyi okuman|Baş başa yeni bir yere kaçmamız|Öpmeden önce gülümsemen|Bana bir sırrını açman|Belime sarılman|Geceyi sabaha kadar konuşarak geçirmemiz|En komik dansını bana göstermen|İlk buluşmayı yeniden oynamamız'.split(
    '|',
  )
// 20 and 17 are coprime. Adjacent cards vary both elements.
const combine = (a, b, make) =>
  Array.from({ length: a.length * b.length }, (_, i) =>
    make(a[i % a.length], b[i % b.length]),
  )
export const pools = {}
const aliases = { İlkler: 'Kıvılcım', Çekim: 'Flört', Sırlar: 'İtiraf' }
for (const [i, [name, ...events]] of scenes.entries()) {
  const cat = aliases[name] || name
  function build(list, original) {
    const deck = combine(events, list.slice(1), (a, b) => a + '. ' + b + '?')
    original.forEach((q, j) => deck.splice(j * 9, 0, q))
    return deck
  }
  pools['wheel/' + name] = build(prompts[i], wheelDeck[name])
  pools['cards/' + cat] = build(quick[i], library[cat])
}
pools.pulse = combine(places, pulse, (a, b) => ({
  question:
    a + '… ' + b.toLocaleLowerCase('tr') + ' seni ne kadar heyecanlandırır?',
}))
pools.aces = combine(places, aces, (a, [q, ...options]) => ({
  question: a + '… ' + q + (q.includes('seç') || q.includes('ver') ? '.' : '?'),
  options,
}))
export function rotation(storage, random = Math.random) {
  const memory = new Map()
  return (key) => {
    const deck = pools[key],
      id = 'dq.rotation.v1.' + key
    let cursor = memory.get(id)
    try {
      cursor = JSON.parse(storage?.getItem(id) || 'null') || cursor
    } catch {}
    if (
      !cursor ||
      !Number.isInteger(cursor.index) ||
      cursor.index >= deck.length
    ) {
      cursor = {
        index: 0,
        start: Math.floor(random() * deck.length),
        dir: random() < 0.5 ? 1 : -1,
      }
    }
    const q =
      deck[
        (cursor.start + deck.length + cursor.index++ * cursor.dir) % deck.length
      ]
    memory.set(id, cursor)
    try {
      storage?.setItem(id, JSON.stringify(cursor))
    } catch {}
    return q
  }
}
let local
try {
  local = globalThis.localStorage
} catch {}
export const draw = rotation(local)
