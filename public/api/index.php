<?php
/**
 * ReHa Takip - sitedeki veritabanı (PHP 7.4+, MySQL gerekmez).
 *
 * Veriler mümkünse web klasörünün (public_html) DIŞINDAKİ "reha-data" klasöründe,
 * değilse bu klasördeki "data" klasöründe tutulur. Dosyalar ".php" uzantılı ve
 * "<?php exit; ?>" ile başladığı için tarayıcıdan açılsalar bile içerikleri görünmez.
 *
 * - Takvim (program ve günlük kayıtlar) herkese açık okunur, ödeme kayıtları sadece veliye.
 * - Tüm değişiklikler ebeveyn girişi gerektirir.
 * - İlk çalışmada seed.php içindeki başlangıç verisi (eski Firebase kayıtları) eklenir.
 */

declare(strict_types=1);

// Ebeveyn girişi bilgileri config.php dosyasından okunur (bu dosya depoya konmaz,
// sadece hostinge yüklenen pakette bulunur). Örnek: config.example.php
if (is_file(__DIR__ . '/config.php')) {
    require __DIR__ . '/config.php';
}
if (!defined('PARENT_USERNAME') || !defined('PARENT_PASSWORD_HASH')) {
    define('PARENT_USERNAME', '');
    define('PARENT_PASSWORD_HASH', '');
}

const DATA_PREFIX = "<?php exit; ?>\n";
const SESSION_DAYS = 180;
const MAX_FAILED_LOGINS = 8;
const LOCKOUT_MINUTES = 15;
const KEEP_DAILY_BACKUPS = 60;
const COLLECTIONS = ['config', 'overrides', 'monthlyPayments'];
const COOKIE_NAME = 'reha_oturum';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function respond(int $code, array $body): void
{
    http_response_code($code);
    echo json_encode($body, JSON_UNESCAPED_UNICODE);
    exit;
}

function fail(int $code, string $error, string $message): void
{
    respond($code, ['ok' => false, 'error' => $error, 'message' => $message]);
}

function pick_data_dir(): string
{
    $inside = __DIR__ . '/data';
    if (is_dir($inside)) {
        return $inside;
    }
    $docRoot = rtrim((string)($_SERVER['DOCUMENT_ROOT'] ?? ''), '/');
    if ($docRoot !== '' && is_dir($docRoot)) {
        $outside = dirname($docRoot) . '/reha-data';
        if (is_dir($outside) || (is_writable(dirname($docRoot)) && @mkdir($outside, 0750, true))) {
            return $outside;
        }
    }
    return $inside;
}

function ensure_data_dir(string $dir): void
{
    if (!is_dir($dir) && !@mkdir($dir, 0750, true)) {
        fail(500, 'storage', 'Veri klasörü oluşturulamadı. api klasörünün yazma izni olduğundan emin olun.');
    }
    if (!is_dir("$dir/backups")) {
        @mkdir("$dir/backups", 0750, true);
    }
    if (!file_exists("$dir/.htaccess")) {
        @file_put_contents("$dir/.htaccess", "Require all denied\nDeny from all\n");
    }
    if (!file_exists("$dir/index.html")) {
        @file_put_contents("$dir/index.html", '');
    }
}

function read_store(string $file, $default)
{
    if (!file_exists($file)) {
        return $default;
    }
    $raw = file_get_contents($file);
    if ($raw === false) {
        fail(500, 'storage', 'Veri dosyası okunamadı.');
    }
    if (strpos($raw, DATA_PREFIX) === 0) {
        $raw = substr($raw, strlen(DATA_PREFIX));
    }
    $data = json_decode($raw, true);
    return is_array($data) ? $data : $default;
}

function write_store(string $file, $data): void
{
    $json = json_encode($data, JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
    if ($json === false) {
        fail(400, 'invalid', 'Veri kaydedilemedi (geçersiz içerik).');
    }
    $tmp = $file . '.tmp';
    if (file_put_contents($tmp, DATA_PREFIX . $json, LOCK_EX) === false || !rename($tmp, $file)) {
        fail(500, 'storage', 'Veri dosyasına yazılamadı. Hosting disk alanını ve klasör izinlerini kontrol edin.');
    }
}

function with_lock(string $dir, callable $fn)
{
    $lock = fopen("$dir/.lock", 'c');
    if (!$lock || !flock($lock, LOCK_EX)) {
        fail(500, 'storage', 'Veri dosyası kilitlenemedi.');
    }
    try {
        return $fn();
    } finally {
        flock($lock, LOCK_UN);
        fclose($lock);
    }
}

function updated_at($value): string
{
    return is_array($value) && isset($value['updatedAt']) && is_string($value['updatedAt']) ? $value['updatedAt'] : '';
}

/** İki kayıttan daha yeni tarihli olanı seçer (eşitse mevcut kayıt kalır). */
function newer($existing, $incoming)
{
    if (!is_array($existing) || $existing === []) return $incoming;
    if (!is_array($incoming) || $incoming === []) return $existing;
    return strcmp(updated_at($incoming), updated_at($existing)) > 0 ? $incoming : $existing;
}

/**
 * Başlangıç verisini (seed.php) bir kez ekler. Sitede daha önce kayıt varsa silinmez;
 * aynı gün için iki kayıt varsa güncelleme tarihi daha yeni olan kalır.
 */
function apply_seed(string $dir): void
{
    $seedFile = __DIR__ . '/seed.php';
    if (!file_exists($seedFile)) return;
    $marker = "$dir/seed-" . md5_file($seedFile) . '.done';
    if (file_exists($marker)) return;

    $seed = read_store($seedFile, []);
    $dataFile = "$dir/data.php";
    $data = read_store($dataFile, []);
    if (file_exists($dataFile)) {
        daily_backup($dir, true);
    }
    $data['config'] = newer($data['config'] ?? [], $seed['config'] ?? []);
    foreach (['overrides', 'monthlyPayments'] as $col) {
        $data[$col] = (array)($data[$col] ?? []);
        foreach ((array)($seed[$col] ?? []) as $id => $value) {
            $data[$col][$id] = newer($data[$col][$id] ?? [], $value);
        }
    }
    write_store($dataFile, $data);
    @file_put_contents($marker, date('c'));
}

function daily_backup(string $dir, bool $force = false): void
{
    $src = "$dir/data.php";
    if (!file_exists($src)) return;
    $target = "$dir/backups/" . date('Y-m-d') . ($force ? '-' . date('His') : '') . '.php';
    if (!file_exists($target)) {
        @copy($src, $target);
        $all = glob("$dir/backups/*.php") ?: [];
        sort($all);
        foreach (array_slice($all, 0, max(0, count($all) - KEEP_DAILY_BACKUPS)) as $old) {
            @unlink($old);
        }
    }
}

function is_https(): bool
{
    return (!empty($_SERVER['HTTPS']) && $_SERVER['HTTPS'] !== 'off')
        || (($_SERVER['HTTP_X_FORWARDED_PROTO'] ?? '') === 'https')
        || (($_SERVER['SERVER_PORT'] ?? '') === '443');
}

function set_session_cookie(string $value, int $expires): void
{
    setcookie(COOKIE_NAME, $value, [
        'expires' => $expires,
        'path' => rtrim(str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/')), '/') . '/',
        'secure' => is_https(),
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
}

function client_ip(): string
{
    return $_SERVER['REMOTE_ADDR'] ?? 'unknown';
}

function current_session(string $dir): ?array
{
    $token = $_COOKIE[COOKIE_NAME] ?? '';
    if (!is_string($token) || strlen($token) < 32) return null;
    $sessions = read_store("$dir/sessions.php", []);
    $hash = hash('sha256', $token);
    $s = $sessions[$hash] ?? null;
    if (!$s || ($s['expires'] ?? 0) < time()) return null;
    return $s + ['hash' => $hash];
}

function create_session(string $dir): void
{
    $token = bin2hex(random_bytes(32));
    $expires = time() + SESSION_DAYS * 86400;
    $sessions = read_store("$dir/sessions.php", []);
    foreach ($sessions as $k => $s) {
        if (($s['expires'] ?? 0) < time()) unset($sessions[$k]);
    }
    $sessions[hash('sha256', $token)] = [
        'expires' => $expires,
        'created' => date('c'),
        'agent' => substr((string)($_SERVER['HTTP_USER_AGENT'] ?? ''), 0, 160),
    ];
    write_store("$dir/sessions.php", $sessions);
    set_session_cookie($token, $expires);
}

function check_lockout(string $dir): void
{
    $attempts = read_store("$dir/attempts.php", []);
    $a = $attempts[client_ip()] ?? null;
    if ($a && $a['count'] >= MAX_FAILED_LOGINS && $a['last'] > time() - LOCKOUT_MINUTES * 60) {
        fail(429, 'locked', 'Çok fazla hatalı deneme yapıldı. Lütfen ' . LOCKOUT_MINUTES . ' dakika sonra tekrar deneyiniz.');
    }
}

function record_attempt(string $dir, bool $success): void
{
    $attempts = read_store("$dir/attempts.php", []);
    $ip = client_ip();
    if ($success) {
        unset($attempts[$ip]);
    } else {
        $prev = $attempts[$ip] ?? ['count' => 0, 'last' => 0];
        if ($prev['last'] < time() - LOCKOUT_MINUTES * 60) $prev['count'] = 0;
        $attempts[$ip] = ['count' => $prev['count'] + 1, 'last' => time()];
    }
    write_store("$dir/attempts.php", $attempts);
}

function valid_id($id): bool
{
    return is_string($id) && preg_match('/^[A-Za-z0-9_\-]{1,64}$/', $id) === 1;
}

// ---------------------------------------------------------------------------

$action = $_GET['action'] ?? '';
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';

// Başka sitelerden gönderilen isteklere karşı: yazma işlemleri bu başlığı ister
if ($method !== 'GET' && ($_SERVER['HTTP_X_REHA_REQUEST'] ?? '') !== '1') {
    fail(403, 'forbidden', 'Geçersiz istek.');
}

$body = [];
if ($method === 'POST') {
    $raw = (string)file_get_contents('php://input');
    if (strlen($raw) > 10 * 1024 * 1024) fail(413, 'too_large', 'Gönderilen veri çok büyük.');
    $body = json_decode($raw, true);
    if (!is_array($body)) fail(400, 'invalid', 'Geçersiz istek içeriği.');
}

$DATA_DIR = pick_data_dir();
ensure_data_dir($DATA_DIR);

with_lock($DATA_DIR, function () use ($action, $method, $body, $DATA_DIR) {
    apply_seed($DATA_DIR);
    $dataFile = "$DATA_DIR/data.php";
    $loggedIn = current_session($DATA_DIR) !== null;

    switch ($action) {
        case 'login':
            if ($method !== 'POST') fail(405, 'method', 'POST gerekli.');
            check_lockout($DATA_DIR);
            $user = is_string($body['username'] ?? null) ? mb_strtolower(trim($body['username'])) : '';
            $pass = is_string($body['password'] ?? null) ? $body['password'] : '';
            if (PARENT_USERNAME === '' || PARENT_PASSWORD_HASH === '') {
                fail(500, 'not_configured', 'Ebeveyn girişi ayarlanmamış: api/config.php dosyası eksik.');
            }
            if (!hash_equals(PARENT_USERNAME, $user) || !password_verify($pass, PARENT_PASSWORD_HASH)) {
                record_attempt($DATA_DIR, false);
                usleep(600000);
                fail(401, 'wrong_password', 'Kullanıcı adı veya şifre hatalı. Lütfen bilgilerinizi kontrol ediniz.');
            }
            record_attempt($DATA_DIR, true);
            create_session($DATA_DIR);
            respond(200, ['ok' => true]);

        case 'logout':
            $s = current_session($DATA_DIR);
            if ($s) {
                $sessions = read_store("$DATA_DIR/sessions.php", []);
                unset($sessions[$s['hash']]);
                write_store("$DATA_DIR/sessions.php", $sessions);
            }
            set_session_cookie('', time() - 3600);
            respond(200, ['ok' => true]);

        case 'data':
            $data = read_store($dataFile, []);
            $out = [];
            foreach (COLLECTIONS as $col) {
                if ($col === 'monthlyPayments' && !$loggedIn) {
                    $out[$col] = new stdClass();
                    continue;
                }
                $out[$col] = empty($data[$col]) ? new stdClass() : $data[$col];
            }
            respond(200, ['ok' => true, 'authenticated' => $loggedIn, 'data' => $out]);
    }

    // Buradan sonrası (tüm değişiklikler) giriş gerektirir
    if (!$loggedIn) {
        fail(401, 'unauthenticated', 'Bu işlem için ebeveyn girişi gerekli.');
    }

    if ($action === 'save') {
        if ($method !== 'POST') fail(405, 'method', 'POST gerekli.');
        $col = $body['collection'] ?? '';
        $id = $body['id'] ?? '';
        $value = $body['value'] ?? null;
        if (!in_array($col, COLLECTIONS, true) || !valid_id($id) || !is_array($value)) {
            fail(400, 'invalid', 'Geçersiz kayıt.');
        }
        daily_backup($DATA_DIR);
        $data = read_store($dataFile, []);
        if ($col === 'config') {
            $data['config'] = $value;
        } else {
            $data[$col] = (array)($data[$col] ?? []);
            $data[$col][$id] = $value;
        }
        write_store($dataFile, $data);
        respond(200, ['ok' => true]);
    }

    fail(404, 'unknown_action', 'Bilinmeyen işlem.');
});
