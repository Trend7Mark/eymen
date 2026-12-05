<?php
/**
 * ReHa Takip - sitedeki veritabanı (PHP 7.4+, MySQL gerekmez).
 *
 * Veriler mümkünse web klasörünün (public_html) DIŞINDAKİ "reha-data" klasöründe,
 * değilse bu klasördeki "data" klasöründe tutulur. Dosyalar ".php" uzantılı ve
 * "<?php exit; ?>" ile başladığı için tarayıcıdan açılsalar bile içerikleri görünmez.
 *
 * - Tüm veriler (okuma ve değişiklik) giriş gerektirir; giriş her cihazda 180 gün hatırlanır.
 * - İlk çalışmada seed.php içindeki başlangıç verisi (eski Firebase kayıtları) eklenir.
 */

declare(strict_types=1);

require __DIR__ . '/core.php';

header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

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

        case 'status':
            respond(200, ['ok' => true, 'authenticated' => $loggedIn]);

        case 'data':
            // Tüm veriler (takvim, notlar, ödemeler) sadece giriş yapmış veliye gönderilir
            if (!$loggedIn) {
                fail(401, 'unauthenticated', 'Bu uygulamayı görmek için giriş yapın.');
            }
            $data = read_store($dataFile, []);
            $out = [];
            foreach (COLLECTIONS as $col) {
                $out[$col] = empty($data[$col]) ? new stdClass() : $data[$col];
            }
            respond(200, ['ok' => true, 'authenticated' => true, 'data' => $out]);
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
