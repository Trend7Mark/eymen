<?php
// Bu dosyayı config.php adıyla kopyalayıp kendi bilgilerinizi yazın. config.php depoya EKLENMEZ.
// Şifre özeti üretmek için: php -r 'echo password_hash("SIFRENIZ", PASSWORD_DEFAULT), "\n";'
// Gizli giriş kodu üretmek için: php -r 'echo bin2hex(random_bytes(16)), "\n";'
const PARENT_USERNAME = 'kullanici-adi';          // küçük harfle
const PARENT_PASSWORD_HASH = '$2y$10$...';         // password_hash() çıktısı
const LOGIN_KEY = 'uzun-rastgele-kod';             // giriş bağlantısı: .../?giris=uzun-rastgele-kod
