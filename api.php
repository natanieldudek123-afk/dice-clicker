<?php
// ============================================================
//  DICE ASCENDANT — api.php
//  MySQL backend: auth, save/load, leaderboard, nickname
// ============================================================
header('Content-Type: application/json; charset=utf-8');
header('Access-Control-Allow-Origin: *');
header('Access-Control-Allow-Methods: POST, GET, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, X-Token');

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') { http_response_code(200); exit; }

// ── DB CONFIG ────────────────────────────────────────────────
define('DB_HOST', $env['DB_HOST']);
define('DB_NAME', $env['DB_NAME']);
define('DB_USER', $env['DB_USER']);
define('DB_PASS', $env['DB_PASS']);

function getDB(): PDO {
    static $pdo = null;
    if ($pdo) return $pdo;
    try {
        $pdo = new PDO(
            'mysql:host=' . DB_HOST . ';dbname=' . DB_NAME . ';charset=utf8mb4',
            DB_USER, DB_PASS,
            [PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
             PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC]
        );
    } catch (PDOException $e) {
        fail('DB connection failed: ' . $e->getMessage(), 500);
    }
    return $pdo;
}

// ── HELPERS ──────────────────────────────────────────────────
function ok(array $data = []): void {
    echo json_encode(['ok' => true] + $data);
    exit;
}
function fail(string $msg, int $code = 400): void {
    http_response_code($code);
    echo json_encode(['ok' => false, 'error' => $msg]);
    exit;
}
function body(): array {
    $raw = file_get_contents('php://input');
    return json_decode($raw, true) ?? [];
}
function generateToken(): string {
    return bin2hex(random_bytes(32));
}

// ── ENSURE TABLES EXIST ──────────────────────────────────────
function ensureTables(): void {
    $db = getDB();
    $db->exec("
        CREATE TABLE IF NOT EXISTS players (
            id         INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
            username   VARCHAR(30) NOT NULL UNIQUE,
            password   VARCHAR(255) NOT NULL,
            nickname   VARCHAR(30) NOT NULL DEFAULT '',
            token      VARCHAR(64) DEFAULT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

        CREATE TABLE IF NOT EXISTS saves (
            player_id  INT UNSIGNED PRIMARY KEY,
            state_json LONGTEXT NOT NULL,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;

        CREATE TABLE IF NOT EXISTS leaderboard (
            player_id       INT UNSIGNED PRIMARY KEY,
            nickname        VARCHAR(30) NOT NULL DEFAULT '',
            alltime_coins   DOUBLE NOT NULL DEFAULT 0,
            current_coins   DOUBLE NOT NULL DEFAULT 0,
            updated_at      TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
            FOREIGN KEY (player_id) REFERENCES players(id) ON DELETE CASCADE
        ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;
    ");
}

// ── AUTH: get player from token header ───────────────────────
function authPlayer(): array {
    $token = $_SERVER['HTTP_X_TOKEN'] ?? '';
    if (!$token) fail('Not authenticated', 401);
    $db = getDB();
    $st = $db->prepare('SELECT id, username, nickname FROM players WHERE token = ? LIMIT 1');
    $st->execute([$token]);
    $row = $st->fetch();
    if (!$row) fail('Invalid or expired token', 401);
    return $row;
}

// ── ROUTE ────────────────────────────────────────────────────
ensureTables();
$action = $_GET['action'] ?? body()['action'] ?? '';

switch ($action) {

    // ── REGISTER ──────────────────────────────────────────────
    case 'register': {
        $b = body();
        $username = trim($b['username'] ?? '');
        $password = $b['password'] ?? '';
        $nickname = trim($b['nickname'] ?? $username);

        if (strlen($username) < 3 || strlen($username) > 30)
            fail('Username must be 3–30 characters');
        if (strlen($password) < 4)
            fail('Password must be at least 4 characters');
        if (!preg_match('/^[a-zA-Z0-9_]+$/', $username))
            fail('Username: only letters, numbers, underscores');
        $nickname = substr($nickname ?: $username, 0, 30);

        $db = getDB();
        // Check username taken
        $st = $db->prepare('SELECT id FROM players WHERE username = ?');
        $st->execute([$username]);
        if ($st->fetch()) fail('Username already taken');

        $hash  = password_hash($password, PASSWORD_BCRYPT);
        $token = generateToken();

        $db->prepare('INSERT INTO players (username, password, nickname, token) VALUES (?, ?, ?, ?)')
           ->execute([$username, $hash, $nickname, $token]);

        $pid = (int)$db->lastInsertId();
        // Create leaderboard row
        $db->prepare('INSERT INTO leaderboard (player_id, nickname) VALUES (?, ?)')
           ->execute([$pid, $nickname]);

        ok(['token' => $token, 'username' => $username, 'nickname' => $nickname]);
    }

    // ── LOGIN ─────────────────────────────────────────────────
    case 'login': {
        $b = body();
        $username = trim($b['username'] ?? '');
        $password = $b['password'] ?? '';

        $db = getDB();
        $st = $db->prepare('SELECT id, password, nickname FROM players WHERE username = ? LIMIT 1');
        $st->execute([$username]);
        $row = $st->fetch();
        if (!$row || !password_verify($password, $row['password']))
            fail('Invalid username or password', 401);

        $token = generateToken();
        $db->prepare('UPDATE players SET token = ? WHERE id = ?')
           ->execute([$token, $row['id']]);

        ok(['token' => $token, 'username' => $username, 'nickname' => $row['nickname']]);
    }

    // ── SET NICKNAME ──────────────────────────────────────────
    case 'set_nickname': {
        $player = authPlayer();
        $b = body();
        $nick = substr(trim($b['nickname'] ?? ''), 0, 30);
        if (strlen($nick) < 1) fail('Nickname cannot be empty');

        $db = getDB();
        // Update in both tables — this overwrites, no duplicate accumulation
        $db->prepare('UPDATE players SET nickname = ? WHERE id = ?')
           ->execute([$nick, $player['id']]);
        $db->prepare('UPDATE leaderboard SET nickname = ? WHERE player_id = ?')
           ->execute([$nick, $player['id']]);

        ok(['nickname' => $nick]);
    }

    // ── SAVE GAME ─────────────────────────────────────────────
    case 'save': {
        $player = authPlayer();
        $b = body();
        $state = $b['state'] ?? null;
        if (!$state || !is_array($state)) fail('Missing state');

        $json = json_encode($state);
        $db = getDB();

        // Upsert save
        $db->prepare('
            INSERT INTO saves (player_id, state_json)
            VALUES (?, ?)
            ON DUPLICATE KEY UPDATE state_json = VALUES(state_json)
        ')->execute([$player['id'], $json]);

        // Update leaderboard
        $alltime = $state['allTimeMaxCoins'] ?? 0;
        $current = $state['coins'] ?? 0;
        $nick    = $player['nickname'];
        $db->prepare('
            INSERT INTO leaderboard (player_id, nickname, alltime_coins, current_coins)
            VALUES (?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                nickname = VALUES(nickname),
                alltime_coins = VALUES(alltime_coins),
                current_coins = VALUES(current_coins)
        ')->execute([$player['id'], $nick, $alltime, $current]);

        ok();
    }

    // ── LOAD GAME ─────────────────────────────────────────────
    case 'load': {
        $player = authPlayer();
        $db = getDB();
        $st = $db->prepare('SELECT state_json FROM saves WHERE player_id = ?');
        $st->execute([$player['id']]);
        $row = $st->fetch();
        if (!$row) { ok(['state' => null]); }
        $state = json_decode($row['state_json'], true);
        ok(['state' => $state, 'nickname' => $player['nickname']]);
    }

    // ── LEADERBOARD ───────────────────────────────────────────
    case 'leaderboard': {
        $db = getDB();
        $tab = $_GET['tab'] ?? 'alltime';
        $col = $tab === 'current' ? 'current_coins' : 'alltime_coins';

        $st = $db->prepare("
            SELECT nickname, alltime_coins, current_coins, updated_at
            FROM leaderboard
            ORDER BY $col DESC
            LIMIT 50
        ");
        $st->execute();
        $rows = $st->fetchAll();
        ok(['rows' => $rows, 'tab' => $tab]);
    }

    default:
        fail('Unknown action');
}
