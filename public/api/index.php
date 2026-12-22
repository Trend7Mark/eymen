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
            // Sadece şifre sorulur (kullanıcı adı yok)
            $pass = is_string($body['password'] ?? null) ? $body['password'] : '';
            if (PARENT_PASSWORD_HASH === '') {
                fail(500, 'not_configured', 'Giriş ayarlanmamış: api/config.php dosyası eksik.');
            }
            if (!password_verify($pass, PARENT_PASSWORD_HASH)) {
                record_attempt($DATA_DIR, false);
                usleep(600000);
                fail(401, 'wrong_password', 'Şifre hatalı. Lütfen tekrar deneyiniz.');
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
            clear_legacy_cookie();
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

    // Günlük otomatik yedekler (sadece okuma; giriş gerekir)
    if ($action === 'backups') {
        $list = [];
        foreach (glob("$DATA_DIR/backups/*.php") ?: [] as $f) {
            $list[] = ['name' => basename($f, '.php'), 'size' => filesize($f), 'modified' => date('c', (int)filemtime($f))];
        }
        usort($list, function ($x, $y) { return strcmp($x['name'], $y['name']); });
        respond(200, ['ok' => true, 'backups' => $list]);
    }
    if ($action === 'backup') {
        $name = (string)($_GET['name'] ?? '');
        if (!preg_match('/^\d{4}-\d{2}-\d{2}(-\d{6})?$/', $name) || !is_file("$DATA_DIR/backups/$name.php")) {
            fail(404, 'not_found', 'Yedek bulunamadı.');
        }
        respond(200, ['ok' => true, 'name' => $name, 'data' => read_store("$DATA_DIR/backups/$name.php", [])]);
    }

    // Yedekten geri alma: sadece seçilen kayıtlar yedekteki haline döner, diğerlerine dokunulmaz.
    // İşlemden önce o anki veri ayrıca yedeklenir; yani geri alma da geri alınabilir.
    if ($action === 'restore') {
        if ($method !== 'POST') fail(405, 'method', 'POST gerekli.');
        $name = is_string($body['name'] ?? null) ? $body['name'] : '';
        if (!preg_match('/^\d{4}-\d{2}-\d{2}(-\d{6})?$/', $name) || !is_file("$DATA_DIR/backups/$name.php")) {
            fail(404, 'not_found', 'Yedek bulunamadı.');
        }
        $items = $body['items'] ?? null;
        if (!is_array($items) || !$items || count($items) > 1000) fail(400, 'invalid', 'Geri alınacak kayıt seçilmedi.');
        $backup = read_store("$DATA_DIR/backups/$name.php", []);
        if (!$backup) fail(500, 'storage', 'Yedek dosyası okunamadı.');
        $data = read_store($dataFile, []);
        foreach ($items as $it) {
            $col = is_array($it) ? ($it['collection'] ?? '') : '';
            $id = is_array($it) ? ($it['id'] ?? '') : '';
            if (!in_array($col, COLLECTIONS, true) || !valid_id($id)) fail(400, 'invalid', 'Geçersiz kayıt.');
            if ($col === 'config') {
                if (empty($backup['config'])) fail(400, 'invalid', 'Bu yedekte program ayarları yok.');
                $data['config'] = $backup['config'];
                continue;
            }
            $data[$col] = (array)($data[$col] ?? []);
            if (isset($backup[$col][$id])) {
                $data[$col][$id] = $backup[$col][$id];
            } else {
                unset($data[$col][$id]);
            }
        }
        if (!daily_backup($DATA_DIR, true)) fail(500, 'storage', 'Şu anki veri yedeklenemediği için geri alma yapılmadı.');
        write_store($dataFile, $data);
        respond(200, ['ok' => true]);
    }

    // Birden çok kaydı tek istekte kaydeder (toplu yoklama)
    if ($action === 'save_many') {
        if ($method !== 'POST') fail(405, 'method', 'POST gerekli.');
        $items = $body['items'] ?? null;
        if (!is_array($items) || !$items || count($items) > 400) fail(400, 'invalid', 'Geçersiz kayıt.');
        $data = read_store($dataFile, []);
        foreach ($items as $it) {
            $col = is_array($it) ? ($it['collection'] ?? '') : '';
            $id = is_array($it) ? ($it['id'] ?? '') : '';
            $value = is_array($it) ? ($it['value'] ?? null) : null;
            if (!in_array($col, ['overrides', 'monthlyPayments'], true) || !valid_id($id) || !is_array($value)) {
                fail(400, 'invalid', 'Geçersiz kayıt.');
            }
            $data[$col] = (array)($data[$col] ?? []);
            $data[$col][$id] = $value;
        }
        daily_backup($DATA_DIR);
        write_store($dataFile, $data);
        respond(200, ['ok' => true]);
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
