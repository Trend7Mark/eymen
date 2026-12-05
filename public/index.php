<?php
/**
 * ReHa Takip - sayfa kapısı.
 *
 * Uygulama sayfası (index.html) sadece şu durumlarda gönderilir:
 *  - Bu cihazda geçerli bir oturum varsa (giriş 180 gün hatırlanır), ya da
 *  - Adres gizli giriş kodunu içeriyorsa: index.php?giris=GIZLI_KOD (ilk giriş için).
 * Diğer herkes "404 Sayfa bulunamadı" görür; uygulamanın varlığı bile belli olmaz.
 */

declare(strict_types=1);

require __DIR__ . '/api/core.php';

header('X-Content-Type-Options: nosniff');
header('Referrer-Policy: no-referrer');
header('X-Robots-Tag: noindex, nofollow');

function show_not_found(): void
{
    http_response_code(404);
    header('Content-Type: text/html; charset=utf-8');
    header('Cache-Control: no-store');
    echo "<!DOCTYPE html>\n<html><head><title>404 Not Found</title></head><body>\n<h1>Not Found</h1>\n<p>The requested URL was not found on this server.</p>\n</body></html>\n";
    exit;
}

$dataDir = pick_data_dir();
$hasSession = is_dir($dataDir) && current_session($dataDir) !== null;

$key = $_GET['giris'] ?? '';
$hasKey = is_string($key) && LOGIN_KEY !== '' && hash_equals(LOGIN_KEY, $key);

if (!$hasSession && !$hasKey) {
    usleep(200000);
    show_not_found();
}

$page = __DIR__ . '/index.html';
if (!is_file($page)) {
    show_not_found();
}

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');
readfile($page);
