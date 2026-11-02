# Azure'da yayına alma (öğrenci kredisiyle)

Bu dosya **[yayin-rehberi.md](yayin-rehberi.md)**'nin yerine geçmez, önüne eklenir: Azure'da sunucuyu
açana kadarki kısmı anlatır. Sunucu açıldıktan sonra o rehberin **1. adımından** devam edilir, çünkü
`deploy/docker-compose.yml` yığını Azure'da da aynen çalışır — Azure'a özgü bir kod değişikliği yoktur.

## Önce şunu okuyun: kredi canlı site için uygun değil

Öğrenci kredisi **tükenen bir bakiyedir ve süresi vardır**. Bakiye bitince ya da süre dolunca Azure
kaynakları durdurur: **site kapanır, üyeler giremez.** Ödeme alan, gerçek üyesi olan bir site için bu
kabul edilebilir bir temel değildir.

Önerilen kullanım:

- **Krediyle:** deneme/prova kurulumu. Yığını baştan sona bir kez kurun, `deploy/check.sh` ile
  doğrulayın, yedek-geri yükleme provası yapın, iyzico'yu sandbox'ta deneyin. Burada hata yapmak
  bedavadır.
- **Canlı için:** parası düzenli ödenen bir yer. Aynı `docker compose` yığını herhangi bir Ubuntu
  sunucuda çalışır, bu yüzden sağlayıcı değiştirmek kod değişikliği gerektirmez — `.env`, DNS ve
  yedekten geri yükleme yeter.

Krediyle canlıya çıkmakta ısrar ederseniz, **kredi bitmeden önce** nereye taşıyacağınıza karar verin ve
yedeğin geri yüklenebildiğini önceden kanıtlayın (`deploy/verify-backup.sh`).

## Bölge seçimi: önce avukata sorun

Üyelerin sağlık verisi (kilo, ölçüm, fotoğraf, antrenman geçmişi) KVKK'da **özel nitelikli kişisel
veridir** ve yurt dışına aktarımın ayrı koşulları vardır. Ana rehberin 0. adımı da bunu söylüyor.

Bu yazıldığı sırada **Azure'un Türkiye'de bir bölgesi görünmüyor**; en yakınları Kuzey/Batı Avrupa,
İtalya ve Polonya. Yani Azure'da yayına almak büyük olasılıkla **veriyi yurt dışında tutmak** demektir.
Hangi bölgenin ve hangi sağlayıcının size uygun olduğunu, aydınlatma ve rıza metinlerinizle birlikte
avukatınıza sorun. Bu dosya hukuki danışmanlık değildir. Bölgeyi sonradan değiştirmek sunucuyu yeniden
kurmak demektir, o yüzden kararı baştan verin.

## Neden sanal sunucu (VM), App Service değil

Yığın üç konteyner + Caddy'nin kendi aldığı HTTPS sertifikası + kalıcı Docker volume'ları
(veritabanı, fotoğraflar, sertifikalar) demek. Bu, **tek bir Linux VM**'e birebir oturur.

App Service ya da Container Apps'e geçmek sertifikayı, `/api` yönlendirmesini, dosya depolamayı ve
veritabanını ayrı ayrı Azure hizmetlerine taşımak, yani yığını yeniden kurmak olur. Krediyi bunun
üstünde yakmaya değmez. **Ubuntu 24.04 LTS VM açın.**

## 1. Krediyi etkinleştirin

GitHub Education'daki öğrenci paketinden Azure teklifini kullanın; Azure tarafında öğrenci doğrulaması
(okul e-postası ya da belge) ister. Tutarın, sürenin ve kart isteyip istemediğinin **güncel halini
Azure'un kendi sayfasından** teyit edin; üçüncü taraf blogların rakamları eskiyor. Kart bağlamadığınız
sürece bakiye bitince kendiliğinden ücret çıkmaz, kaynaklar durur.

## 2. Sunucuyu açın

Portaldan da yapılabilir; komutla yapacaksanız:

```bash
az login
az group create --name s2000-rg --location northeurope
```

```bash
az vm create \
  --resource-group s2000-rg \
  --name s2000-vm \
  --image Ubuntu2404 \
  --size Standard_B2s \
  --admin-username azureuser \
  --generate-ssh-keys \
  --public-ip-sku Standard \
  --public-ip-address-allocation static \
  --os-disk-size-gb 64
```

```bash
az vm open-port --resource-group s2000-rg --name s2000-vm --port 80 --priority 1001
az vm open-port --resource-group s2000-rg --name s2000-vm --port 443 --priority 1002
```

Seçimlerin gerekçesi:

| Seçim | Neden |
| --- | --- |
| `Standard_B2s` (2 vCPU / 4 GB) | Ana rehberin istediği boyut. Daha küçüğünde (B1ms, 2 GB) site **derlenirken** zorlanır |
| `--public-ip-address-allocation static` | IP değişirse DNS kaydınız boşa düşer ve HTTPS kırılır. Sabitleyin |
| `--os-disk-size-gb 64` | Varsayılan disk, veritabanı + fotoğraflar + Docker imajları için dar kalır |
| `--generate-ssh-keys` | Parolalı SSH yerine anahtar. Sunucu açıldığı dakikadan itibaren bot gelir |
| `northeurope` | **Örnektir.** Yukarıdaki KVKK bölümünü okumadan seçmeyin |

`Ubuntu2404` takma adı az CLI sürümüne göre değişebilir; tutmazsa
`az vm image list --offer ubuntu --all --output table` ile güncel adı bulun.

## 3. Azure'a özgü üç tuzak

1. **İki ayrı güvenlik duvarı var.** Azure'un NSG'si (yukarıdaki `az vm open-port`) **ve** sunucunun
   içindeki `ufw` (ana rehberin 1. adımı). 80/443 **ikisinde birden** açık olmalı; biri kapalıysa
   Caddy sertifika alamaz ve site açılmaz. Sertifika alınamıyorsa ilk bakılacak yer burasıdır.
2. **Otomatik kapanmayı açmayın.** Azure VM'lerinde dev/test için "auto-shutdown" vardır. Canlı sitede
   açıksa site her gece kapanır.
3. **CPU kredisi biter.** B serisi "burstable"dır: sürekli yük altında hız düşer. `--build` sırasında
   yavaşlık normaldir; sürekli yavaşlıyorsa boyutu yükseltin.

## 4. Bütçe alarmı kurun (bu adımı atlamayın)

Portal → **Cost Management + Billing → Budgets**. Bakiyenin %50 ve %80'inde e-posta alacak şekilde bir
bütçe tanımlayın. Kredinin bittiğini sitenin kapanmasından öğrenmeyin.

Kaba maliyet fikri (bölgeye göre değişir, **portaldaki hesaplayıcıdan teyit edin**): B2s Linux
on-demand aylık ~30 USD mertebesinde. 100 USD'lik bir bakiye bu boyutta **yaklaşık üç ay** demektir.
Disk, giden trafik ve sabit IP bunun üstüne biner.

## 5. Sonrası

Buradan itibaren **[yayin-rehberi.md](yayin-rehberi.md)** aynen geçerli:

```bash
ssh azureuser@SUNUCU_IP
```

sonra o rehberin 1. adımından (güncelleme, `ufw`, `unattended-upgrades`, Docker kurulumu), 2. adımına
(DNS A kaydı → sabit IP), 3. adımına (`git clone`) ve 4–5. adımlarına (`deploy/.env`, `up -d --build`)
devam edin. Yayına almadan önce 7. adımdaki denemeleri ve `deploy/check.sh pre` kontrolünü,
sonrasında `deploy/check.sh post` kontrolünü çalıştırın.

Yedekleme (8. adım) Azure'da **daha da önemlidir**: kredi bitip kaynaklar durduğunda elinizde kalan tek
şey yedektir. `deploy/backup.sh` çıktısını sunucunun dışına da kopyalayın.
