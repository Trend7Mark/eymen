<?php
/**
 * ReHa Takip - sayfa kapısı.
 *
 * Uygulama sayfasını gönderir. Giriş yapılmamış cihazda uygulama sadece şifre ekranını gösterir;
 * veriler sunucuda (api/index.php) giriş yapılmadan hiçbir şekilde verilmez.
 * Arama motorları sayfayı listelemez (noindex).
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

$page = __DIR__ . '/index.html';
if (!is_file($page)) {
    show_not_found();
}

header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');
readfile($page);
