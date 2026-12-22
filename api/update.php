<?php
/**
 * ReHa Takip - kendi kendini güncelleme.
 *
 * GitHub'daki Trend7Mark/eymen deposunun "site-build" dalında, GitHub Actions'ın her
 * güncellemede derlediği hazır site paketi durur. Bu dosya o paketi indirip uygulama
 * klasörüne kurar.
 *
 * Güvenlik:
 *  - Paket SADECE yukarıdaki sabit GitHub adresinden indirilir; dışarıdan adres verilemez.
 *  - Şu dosyalara asla dokunulmaz: api/config.php (giriş bilgileri), api/seed.php,
 *    api/data/ ve reha-data/ (veriler).
 *  - Dakikada en fazla bir kez çalışır. Kurulmadan önce paketin içeriği kontrol edilir.
 *
 * Kullanım: POST api/update.php  (başlık: X-Reha-Request: 1)
 */

declare(strict_types=1);

require __DIR__ . '/core.php';

const UPDATE_SOURCE = 'https://codeload.github.com/Trend7Mark/eymen/zip/refs/heads/site-build';
const UPDATE_MIN_INTERVAL = 60; // saniye

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');

function out(int $code, array $body): void
{
    http_response_code($code);
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    exit;
}

if (($_SERVER['REQUEST_METHOD'] ?? '') !== 'POST' || ($_SERVER['HTTP_X_REHA_REQUEST'] ?? '') !== '1') {
    out(404, ['ok' => false]);
}

$appDir = dirname(__DIR__);
$dataDir = pick_data_dir();
ensure_data_dir($dataDir);

// Bu dosyalara/klasörlere dokunulmaz (uygulama klasörüne göre yollar)
$protected = ['api/config.php', 'api/seed.php', 'api/data'];

function is_protected(string $rel, array $protected): bool
{
    foreach ($protected as $p) {
        if ($rel === $p || strpos($rel, $p . '/') === 0) {
            return true;
        }
    }
    return false;
}

function read_build_info(string $dir): array
{
    $f = $dir . '/build-info.json';
    $j = is_file($f) ? json_decode((string)file_get_contents($f), true) : null;
    return is_array($j) ? $j : [];
}

function download(string $url, string $to): void
{
    if (function_exists('curl_init')) {
        $fh = fopen($to, 'wb');
        $ch = curl_init($url);
        curl_setopt_array($ch, [
            CURLOPT_FILE => $fh,
            CURLOPT_FOLLOWLOCATION => true,
            CURLOPT_MAXREDIRS => 5,
            CURLOPT_TIMEOUT => 120,
            CURLOPT_CONNECTTIMEOUT => 20,
            CURLOPT_USERAGENT => 'reha-takip-updater',
            CURLOPT_FAILONERROR => true,
        ]);
        $ok = curl_exec($ch);
        $err = curl_error($ch);
        curl_close($ch);
        fclose($fh);
        if (!$ok) {
            out(502, ['ok' => false, 'message' => "Paket indirilemedi: $err"]);
        }
        return;
    }
    $ctx = stream_context_create(['http' => ['timeout' => 120, 'header' => "User-Agent: reha-takip-updater\r\n"]]);
    $data = @file_get_contents($url, false, $ctx);
    if ($data === false || file_put_contents($to, $data) === false) {
        out(502, ['ok' => false, 'message' => 'Paket indirilemedi (curl yok ve allow_url_fopen kapalı olabilir).']);
    }
}

function rrmdir(string $dir): void
{
    if (!is_dir($dir)) {
        return;
    }
    foreach (new RecursiveIteratorIterator(new RecursiveDirectoryIterator($dir, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::CHILD_FIRST) as $f) {
        $f->isDir() ? @rmdir($f->getPathname()) : @unlink($f->getPathname());
    }
    @rmdir($dir);
}

with_lock($dataDir, function () use ($appDir, $dataDir, $protected) {
    $stamp = "$dataDir/last-update.txt";
    if (is_file($stamp) && time() - (int)file_get_contents($stamp) < UPDATE_MIN_INTERVAL) {
        out(429, ['ok' => false, 'message' => 'Az önce güncellendi, bir dakika sonra tekrar deneyin.']);
    }
    @file_put_contents($stamp, (string)time());

    if (!class_exists('ZipArchive')) {
        out(500, ['ok' => false, 'message' => 'Sunucuda PHP zip eklentisi yok.']);
    }

    $before = read_build_info($appDir);
    $tmp = "$dataDir/update-tmp";
    rrmdir($tmp);
    @mkdir($tmp, 0750, true);
    $zipFile = "$tmp/site.zip";
    download(UPDATE_SOURCE, $zipFile);

    $zip = new ZipArchive();
    if ($zip->open($zipFile) !== true) {
        rrmdir($tmp);
        out(502, ['ok' => false, 'message' => 'İndirilen paket açılamadı.']);
    }
    // Zip içindeki her yol kontrol edilir (../ ile klasör dışına çıkamasın)
    for ($i = 0; $i < $zip->numFiles; $i++) {
        $name = (string)$zip->getNameIndex($i);
        if (strpos($name, '..') !== false || strpos($name, '\\') !== false || $name[0] === '/') {
            $zip->close();
            rrmdir($tmp);
            out(502, ['ok' => false, 'message' => 'Paket içinde geçersiz dosya yolu var.']);
        }
    }
    $zip->extractTo("$tmp/x");
    $zip->close();

    // GitHub zip'i tek bir üst klasör içinde gelir (eymen-site-build/)
    $dirs = glob("$tmp/x/*", GLOB_ONLYDIR) ?: [];
    $src = count($dirs) === 1 ? $dirs[0] : "$tmp/x";
    if (!is_file("$src/index.html") || !is_file("$src/index.php") || !is_file("$src/api/index.php") || !is_file("$src/api/core.php")) {
        rrmdir($tmp);
        out(502, ['ok' => false, 'message' => 'Paket eksik görünüyor; kurulum yapılmadı.']);
    }

    // Kopyala
    $copied = 0;
    $newAssets = [];
    $it = new RecursiveIteratorIterator(new RecursiveDirectoryIterator($src, FilesystemIterator::SKIP_DOTS), RecursiveIteratorIterator::SELF_FIRST);
    foreach ($it as $f) {
        $rel = ltrim(str_replace('\\', '/', substr($f->getPathname(), strlen($src))), '/');
        if ($rel === '' || is_protected($rel, $protected)) {
            continue;
        }
        $dest = "$appDir/$rel";
        if ($f->isDir()) {
            if (!is_dir($dest)) {
                @mkdir($dest, 0755, true);
            }
            continue;
        }
        if (strpos($rel, 'assets/') === 0) {
            $newAssets[$rel] = true;
        }
        $tmpDest = "$dest.new";
        if (!@copy($f->getPathname(), $tmpDest) || !@rename($tmpDest, $dest)) {
            rrmdir($tmp);
            out(500, ['ok' => false, 'message' => "Dosya yazılamadı: $rel (klasör izinlerini kontrol edin)", 'copied' => $copied]);
        }
        $copied++;
    }

    // Eski sürümden kalan derleme dosyalarını temizle
    $removed = 0;
    foreach (glob("$appDir/assets/*") ?: [] as $old) {
        $rel = 'assets/' . basename($old);
        if (is_file($old) && !isset($newAssets[$rel])) {
            @unlink($old) && $removed++;
        }
    }

    rrmdir($tmp);
    out(200, [
        'ok' => true,
        'message' => 'Güncelleme kuruldu.',
        'before' => $before,
        'after' => read_build_info($appDir),
        'copied' => $copied,
        'removedOldAssets' => $removed,
    ]);
});
