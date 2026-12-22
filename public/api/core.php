<?php
/**
 * ReHa Takip - sunucu tarafı ortak parçalar (ayarlar, veri dosyaları, oturum).
 * api/index.php (veri) ve uygulama kökündeki index.php (sayfa kapısı) tarafından kullanılır.
 */

declare(strict_types=1);

// Bu dosya doğrudan açılamaz
if (realpath($_SERVER['SCRIPT_FILENAME'] ?? '') === __FILE__) {
    http_response_code(404);
    exit;
}

// Ebeveyn girişi bilgileri config.php dosyasından okunur (bu dosya depoya konmaz,
// sadece hostinge yüklenen pakette bulunur). Örnek: config.example.php
if (is_file(__DIR__ . '/config.php')) {
    require __DIR__ . '/config.php';
}
// Gizli giriş bağlantısındaki kod (index.php?giris=...). Boşsa giriş bağlantısı kapalıdır.
if (!defined('LOGIN_KEY')) {
    define('LOGIN_KEY', '');
}
if (!defined('PARENT_USERNAME')) {
    define('PARENT_USERNAME', '');
}
if (!defined('PARENT_PASSWORD_HASH')) {
    define('PARENT_PASSWORD_HASH', '');
}

const DATA_PREFIX = "<?php exit; ?>\n";
const SESSION_DAYS = 180;
const MAX_FAILED_LOGINS = 8;
const LOCKOUT_MINUTES = 15;
const KEEP_DAILY_BACKUPS = 60;
const COLLECTIONS = ['config', 'overrides', 'monthlyPayments', 'documents'];
const COOKIE_NAME = 'reha_oturum';

/** Uygulamanın web yolu (örn. "/eymen/"): oturum çerezi hem sayfaya hem api'ye gönderilsin. */
function app_base_path(): string
{
    $p = str_replace('\\', '/', dirname($_SERVER['SCRIPT_NAME'] ?? '/'));
    if (basename($p) === 'api') {
        $p = dirname($p);
    }
    return rtrim($p, '/') . '/';
}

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

function daily_backup(string $dir, bool $force = false): bool
{
    $src = "$dir/data.php";
    if (!file_exists($src)) return false;
    $target = "$dir/backups/" . date('Y-m-d') . ($force ? '-' . date('His') : '') . '.php';
    if (!file_exists($target)) {
        if (!@copy($src, $target)) return false;
        $all = glob("$dir/backups/*.php") ?: [];
        sort($all);
        foreach (array_slice($all, 0, max(0, count($all) - KEEP_DAILY_BACKUPS)) as $old) {
            @unlink($old);
        }
    }
    return true;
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
        'path' => app_base_path(),
        'secure' => is_https(),
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
}

function client_ip(): string
{
    return $_SERVER['REMOTE_ADDR'] ?? 'unknown';
}

/**
 * Tarayıcının gönderdiği tüm oturum çerezlerini döndürür. Eski sürümlerden kalan, farklı
 * yola (örn. /eymen/api/) kayıtlı aynı isimli çerezler de gelebilir; PHP $_COOKIE bunlardan
 * yalnızca birini gösterdiği için ham başlık okunur.
 */
function session_tokens(): array
{
    $tokens = [];
    foreach (explode(';', (string)($_SERVER['HTTP_COOKIE'] ?? '')) as $part) {
        $kv = explode('=', trim($part), 2);
        if (count($kv) === 2 && $kv[0] === COOKIE_NAME && strlen($kv[1]) >= 32) {
            $tokens[] = urldecode($kv[1]);
        }
    }
    if (isset($_COOKIE[COOKIE_NAME]) && is_string($_COOKIE[COOKIE_NAME])) {
        $tokens[] = $_COOKIE[COOKIE_NAME];
    }
    return array_values(array_unique($tokens));
}

function current_session(string $dir): ?array
{
    $tokens = session_tokens();
    if (!$tokens) return null;
    $sessions = read_store("$dir/sessions.php", []);
    foreach ($tokens as $token) {
        $hash = hash('sha256', $token);
        $s = $sessions[$hash] ?? null;
        if ($s && ($s['expires'] ?? 0) >= time()) {
            return $s + ['hash' => $hash];
        }
    }
    return null;
}

/** Eski sürümlerin api klasörüne kaydettiği oturum çerezini siler. */
function clear_legacy_cookie(): void
{
    setcookie(COOKIE_NAME, '', [
        'expires' => time() - 3600,
        'path' => app_base_path() . 'api/',
        'secure' => is_https(),
        'httponly' => true,
        'samesite' => 'Strict',
    ]);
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
    clear_legacy_cookie();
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
