# Eymen Takip · iPhone

iOS 17 ve üzeri için SwiftUI ve WebKit kullanan istemci. Seans, telafi, yoklama ve ödeme düzenleme ekranları mevcut siteden yüklenir. Özet ekranı aynı oturum üzerinden kayıtlı aylık ödemeleri ve belge bitiş tarihlerini okur. İnternet bağlantısı gerekir.

## Kurulum

1. Xcode 16 veya daha yeni bir sürümle EymenTakip.xcodeproj dosyasını açın.
2. Simülatör için bir iPhone seçip Run komutunu çalıştırın. Fiziksel cihaz için Signing & Capabilities bölümünde kendi takımınızı ve benzersiz bir Bundle Identifier seçin.
3. İlk açılışta sitenin tam HTTPS klasör adresini girip doğrulayın. Adresi kaynak koduna, testlere veya GitHub'a yazmayın. Bu sürümde adresi sıfırlamak için uygulamayı cihazdan silip yeniden kurun.
4. Veli girişi yapın. Sol üstteki kilit düğmesi isteğe bağlı cihaz doğrulamasını açar. Bu özellik sunucudaki veli girişinden bağımsızdır.

## Kontrol

- Node.js 22 ile bu dizinde `node Tests.mjs` komutunu çalıştırın. Testler yapay veri kullanır ve canlı sunucuya bağlanmaz.
- macOS üzerinde imzasız simülatör derlemesi için `xcodebuild -project EymenTakip.xcodeproj -scheme EymenTakip -destination 'generic/platform=iOS Simulator' CODE_SIGNING_ALLOWED=NO build` komutunu kullanın.
- Cihazda giriş ve çıkışı, arka plandan kilitli dönüşü, PDF ve ICS paylaşımını, özet yenilemeyi ve bağlantı hatasını kontrol edin. Paylaşım sınırı dosya başına 16 MiB.
