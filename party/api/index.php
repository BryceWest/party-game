<?php
// Christmas Party Game – the whole backend. One game, stored in one JSON file outside the web root.
declare(strict_types=1);

const GAME_VERSION = '1.3.0';
require __DIR__ . '/deal.php';

header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');

function out($data, int $code = 200): void {
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode($data, JSON_UNESCAPED_UNICODE);
    exit;
}
function fail(string $err, int $code = 400): void { out(['error' => $err], $code); }

function data_dir(): string {
    // public_html/party/api -> home folder; data lives in ~/party-data (never served)
    $d = getenv('PARTY_DATA') ?: dirname(__DIR__, 3) . '/party-data';
    if (!is_dir($d)) @mkdir($d, 0700, true);
    return $d;
}

function blank(): array {
    return [
        'v' => 1, 'pw' => '', 'tokens' => [], 'code' => new_code(),
        'title' => 'Christmas Party Game',
        'questions' => [], 'players' => [], 'answers' => new stdClass(),
        'phase' => 'answer', 'rounds' => [], 'round' => 0, 'votes' => new stdClass(), 'seq' => 0,
    ];
}

function new_code(): string {
    return (string)random_int(1000, 9999);
}

/** Run $fn with the game state under a file lock. If $write, save what $fn returns as state. */
function with_game(callable $fn, bool $write = false) {
    $path = data_dir() . '/game.json';
    $fh = fopen($path, 'c+');
    if (!$fh) fail('storage', 500);
    flock($fh, $write ? LOCK_EX : LOCK_SH);
    $raw = stream_get_contents($fh);
    $g = $raw ? json_decode($raw, true) : null;
    if (!is_array($g)) $g = json_decode(json_encode(blank()), true);
    foreach (['answers', 'votes'] as $k) if (!is_array($g[$k] ?? null)) $g[$k] = [];
    if (!preg_match('/^\d{4}$/', (string)($g['code'] ?? ''))) { $g['code'] = new_code(); $write = true; } // old letter codes -> 4 digits
    if (needs_deal($g)) {
        // saving needs the exclusive lock, so a read starts over as a write
        if (!$write) { flock($fh, LOCK_UN); fclose($fh); return with_game($fn, true); }
        $g['deal'] = deal($g);
    }
    $res = $fn($g);
    if ($write) {
        if (needs_deal($g)) $g['deal'] = deal($g); // the host just changed the players or questions
        $g['v'] = ($g['v'] ?? 0) + 1;
        $json = json_encode(prep_save($g), JSON_UNESCAPED_UNICODE | JSON_PRETTY_PRINT);
        ftruncate($fh, 0); rewind($fh); fwrite($fh, $json); fflush($fh);
    }
    flock($fh, LOCK_UN); fclose($fh);
    return $res;
}
function prep_save(array $g): array {
    foreach (['answers', 'votes'] as $k) if (!$g[$k]) $g[$k] = new stdClass();
    foreach ($g['answers'] as $pid => $a) if (is_array($a) && !$a) $g['answers'][$pid] = new stdClass();
    foreach ($g['votes'] as $q => $a) if (is_array($a) && !$a) $g['votes'][$q] = new stdClass();
    return $g;
}

function body(): array {
    $d = json_decode(file_get_contents('php://input') ?: '[]', true);
    return is_array($d) ? $d : [];
}
function clean(string $s, int $max): string {
    $s = trim(preg_replace('/[\x00-\x09\x0B-\x1F\x7F]/u', '', $s) ?? '');
    return mb_substr($s, 0, $max);
}
function next_id(array &$g, string $prefix): string { $g['seq'] = ($g['seq'] ?? 0) + 1; return $prefix . $g['seq']; }

// ---------- game logic ----------
function qtext(array $g, string $qid): string {
    foreach ($g['questions'] as $q) if ($q['id'] === $qid) return $q['text'];
    return '';
}
function pname(array $g, string $pid): string {
    foreach ($g['players'] as $p) if ($p['id'] === $pid) return $p['name'];
    return '(removed)';
}
function letter(int $i): string { return $i < 26 ? chr(65 + $i) : 'Z' . ($i - 25); }

/** Options of a round: [[letter, pid, text], ...] in the round's shuffled order. */
function options(array $g, array $round): array {
    $o = [];
    foreach ($round['order'] as $i => $pid) {
        $o[] = ['letter' => letter($i), 'pid' => $pid, 'text' => $g['answers'][$pid][$round['qid']] ?? ''];
    }
    return $o;
}

/** Votes per author and points: most votes 3, next distinct count 2, next 1. Ties share. 0 votes = 0. */
function round_result(array $g, array $round): array {
    $counts = [];
    foreach ($round['order'] as $pid) $counts[$pid] = 0;
    foreach (($g['votes'][$round['qid']] ?? []) as $voter => $author) if (isset($counts[$author])) $counts[$author]++;
    $distinct = array_values(array_unique(array_filter(array_values($counts))));
    rsort($distinct);
    $pts = [];
    foreach ($counts as $pid => $c) {
        $rank = array_search($c, $distinct, true);
        $pts[$pid] = ($c > 0 && $rank !== false && $rank < 3) ? 3 - $rank : 0;
    }
    return ['counts' => $counts, 'points' => $pts];
}

/** Rounds whose results have been shown. */
function done_rounds(array $g): int {
    $n = count($g['rounds']);
    if ($g['phase'] === 'final') return $n;
    if ($g['phase'] === 'reveal') return min($n, $g['round'] + 1);
    if ($g['phase'] === 'vote') return min($n, $g['round']);
    return 0;
}

function standings(array $g): array {
    $tot = [];
    foreach ($g['players'] as $p) $tot[$p['id']] = 0;
    for ($i = 0; $i < done_rounds($g); $i++) {
        foreach (round_result($g, $g['rounds'][$i])['points'] as $pid => $p) if (isset($tot[$pid])) $tot[$pid] += $p;
    }
    $rows = [];
    foreach ($tot as $pid => $p) $rows[] = ['id' => $pid, 'name' => pname($g, $pid), 'points' => $p];
    usort($rows, fn($a, $b) => $b['points'] <=> $a['points'] ?: strcasecmp($a['name'], $b['name']));
    // dense-ish place numbers for display (ties share a place)
    $place = 0; $last = null; $i = 0;
    foreach ($rows as &$r) { $i++; if ($r['points'] !== $last) { $place = $i; $last = $r['points']; } $r['place'] = $place; }
    return $rows;
}

function answered_count(array $g, string $pid): int {
    $n = 0;
    foreach (my_questions($g, $pid) as $q) if (has_answer($g, $pid, $q['id'])) $n++;
    return $n;
}

/** What the TV (and host) shows for the current round. $names: include authors (reveal only). */
function round_view(array $g, bool $names): ?array {
    if (!in_array($g['phase'], ['vote', 'reveal'], true) || !isset($g['rounds'][$g['round']])) return null;
    $r = $g['rounds'][$g['round']];
    $opts = options($g, $r);
    $res = $g['phase'] === 'reveal' ? round_result($g, $r) : null;
    $view = [];
    foreach ($opts as $o) {
        $row = ['letter' => $o['letter'], 'text' => $o['text']];
        if ($res && $names) { $row['name'] = pname($g, $o['pid']); $row['votes'] = $res['counts'][$o['pid']]; $row['points'] = $res['points'][$o['pid']]; }
        $view[] = $row;
    }
    $voters = count($g['votes'][$r['qid']] ?? []);
    return ['num' => $g['round'] + 1, 'total' => count($g['rounds']), 'question' => qtext($g, $r['qid']),
            'options' => $view, 'votes_in' => $voters, 'voters' => count($g['players']),
            'last' => $g['round'] >= count($g['rounds']) - 1];
}

function public_players(array $g): array {
    return array_map(fn($p) => ['id' => $p['id'], 'name' => $p['name'], 'answered' => answered_count($g, $p['id']), 'assigned' => count(my_questions($g, $p['id']))], $g['players']);
}

// ---------- host auth ----------
function host_ok(array $g): bool {
    $t = $_SERVER['HTTP_X_HOST'] ?? '';
    return $t !== '' && in_array(hash('sha256', $t), $g['tokens'] ?? [], true);
}
function new_token(array &$g): string {
    $t = bin2hex(random_bytes(24));
    $g['tokens'][] = hash('sha256', $t);
    $g['tokens'] = array_slice($g['tokens'], -30);
    return $t;
}

function host_view(array $g): array {
    $r = round_view($g, true);
    if ($r && $g['phase'] === 'vote') {
        // host may see who has voted (not what)
        $qid = $g['rounds'][$g['round']]['qid'];
        $r['voted'] = array_map(fn($pid) => pname($g, $pid), array_keys($g['votes'][$qid] ?? []));
    }
    return ['v' => $g['v'], 'version' => GAME_VERSION, 'code' => $g['code'], 'title' => $g['title'], 'phase' => $g['phase'],
            'questions' => $g['questions'], 'players' => public_players($g), 'round' => $r,
            'standings' => standings($g), 'rounds_total' => count($g['rounds']),
            'votable' => count(build_rounds($g)), 'max_per_question' => MAX_PER_QUESTION];
}

function tv_view(array $g): array {
    return ['v' => $g['v'], 'code' => $g['code'], 'title' => $g['title'], 'phase' => $g['phase'],
            'questions' => count($g['questions']), 'players' => public_players($g),
            'round' => round_view($g, true), 'standings' => standings($g)];
}

function build_rounds(array $g): array {
    $rounds = [];
    foreach ($g['questions'] as $q) {
        $order = [];
        foreach ($g['players'] as $p) if (is_assigned($g, $p['id'], $q['id']) && has_answer($g, $p['id'], $q['id'])) $order[] = $p['id'];
        if ($order) { shuffle($order); $rounds[] = ['qid' => $q['id'], 'order' => $order]; }
    }
    return $rounds;
}

// ---------- player ----------
function find_player(array $g, string $pid): ?array {
    foreach ($g['players'] as $p) if ($p['id'] === $pid) return $p;
    return null;
}
function check_code(array $g, $code): void {
    if (preg_replace('/\D/', '', (string)$code) !== $g['code']) fail('bad_code', 403);
}

function play_view(array $g, string $pid): array {
    $me = $pid !== '' ? find_player($g, $pid) : null;
    $v = ['v' => $g['v'], 'title' => $g['title'], 'phase' => $g['phase'],
          'players' => array_map(fn($p) => ['id' => $p['id'], 'name' => $p['name']], $g['players'])];
    if (!$me) return $v + ['me' => null];
    $v['me'] = $me;
    $v['questions'] = my_questions($g, $pid);
    $v['answers'] = (object)($g['answers'][$pid] ?? []);
    if (in_array($g['phase'], ['vote', 'reveal'], true) && isset($g['rounds'][$g['round']])) {
        $r = $g['rounds'][$g['round']];
        $mine = null;
        $opts = [];
        foreach (options($g, $r) as $o) {
            $opts[] = ['letter' => $o['letter']];
            if ($o['pid'] === $pid) $mine = $o['letter'];
        }
        $votedFor = $g['votes'][$r['qid']][$pid] ?? null;
        $myVote = null;
        foreach (options($g, $r) as $o) if ($o['pid'] === $votedFor) $myVote = $o['letter'];
        $v['round'] = ['num' => $g['round'] + 1, 'total' => count($g['rounds']), 'question' => qtext($g, $r['qid']),
                       'options' => $opts, 'my_vote' => $myVote, 'mine' => $mine, 'asked' => is_assigned($g, $pid, $r['qid'])];
        if ($g['phase'] === 'reveal') $v['round']['my_points'] = round_result($g, $r)['points'][$pid] ?? 0;
    }
    if (in_array($g['phase'], ['reveal', 'final', 'vote'], true)) {
        foreach (standings($g) as $s) if ($s['id'] === $pid) { $v['total'] = $s['points']; $v['place'] = $s['place']; }
    }
    return $v;
}

// ---------- router ----------
$a = $_GET['a'] ?? '';
$isPost = ($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST';
if ($isPost && ($_SERVER['HTTP_X_PARTY'] ?? '') !== '1') fail('bad_request');
$b = $isPost ? body() : [];

switch ($a) {
    // ----- players -----
    case 'join': // GET code -> names
        out(with_game(function ($g) {
            check_code($g, $_GET['code'] ?? '');
            return play_view($g, '');
        }));

    case 'play': // GET code, pid
        out(with_game(function ($g) {
            check_code($g, $_GET['code'] ?? '');
            return play_view($g, (string)($_GET['pid'] ?? ''));
        }));

    case 'answer': // POST code, pid, qid, text
        out(with_game(function (&$g) use ($b) {
            check_code($g, $b['code'] ?? '');
            $pid = (string)($b['pid'] ?? ''); $qid = (string)($b['qid'] ?? '');
            if (!find_player($g, $pid)) fail('no_player', 404);
            if ($g['phase'] !== 'answer') fail('locked', 409);
            if (qtext($g, $qid) === '') fail('no_question', 404);
            if (!is_assigned($g, $pid, $qid)) fail('not_yours', 409);
            $g['answers'][$pid] = $g['answers'][$pid] ?? [];
            $g['answers'][$pid][$qid] = clean((string)($b['text'] ?? ''), 300);
            return ['ok' => true];
        }, true));

    case 'vote': // POST code, pid, letter
        out(with_game(function (&$g) use ($b) {
            check_code($g, $b['code'] ?? '');
            $pid = (string)($b['pid'] ?? '');
            if (!find_player($g, $pid)) fail('no_player', 404);
            if ($g['phase'] !== 'vote' || !isset($g['rounds'][$g['round']])) fail('not_voting', 409);
            $r = $g['rounds'][$g['round']];
            foreach (options($g, $r) as $o) if ($o['letter'] === ($b['letter'] ?? '')) {
                $g['votes'][$r['qid']] = $g['votes'][$r['qid']] ?? [];
                $g['votes'][$r['qid']][$pid] = $o['pid'];
                return ['ok' => true];
            }
            fail('bad_letter');
        }, true));

    // ----- host -----
    case 'host_status': // GET -> does a password exist?
        out(with_game(fn($g) => ['has_password' => ($g['pw'] ?? '') !== '', 'signed_in' => host_ok($g)]));

    case 'host_setup': // POST password (only when none set yet)
        out(with_game(function (&$g) use ($b) {
            if (($g['pw'] ?? '') !== '') fail('already_setup', 409);
            $pw = (string)($b['password'] ?? '');
            if (mb_strlen($pw) < 4) fail('short_password');
            $g['pw'] = password_hash($pw, PASSWORD_DEFAULT);
            return ['token' => new_token($g)];
        }, true));

    case 'host_login':
        $pw = (string)($b['password'] ?? '');
        $ok = with_game(fn($g) => ($g['pw'] ?? '') !== '' && password_verify($pw, $g['pw']));
        if (!$ok) { sleep(1); fail('wrong_password', 403); }
        out(with_game(fn(&$g) => ['token' => new_token($g)], true));

    case 'tv':
        out(with_game(function ($g) { if (!host_ok($g)) fail('host_only', 401); return tv_view($g); }));

    case 'host':
        out(with_game(function ($g) { if (!host_ok($g)) fail('host_only', 401); return host_view($g); }));

    case 'host_do':
        out(with_game(function (&$g) use ($b) {
            if (!host_ok($g)) fail('host_only', 401);
            $do = (string)($b['do'] ?? '');
            switch ($do) {
                case 'questions': // replace the list, keeping ids
                    if ($g['phase'] !== 'answer') fail('game_running', 409);
                    $list = [];
                    foreach (($b['questions'] ?? []) as $q) {
                        $t = clean((string)($q['text'] ?? ''), 200);
                        if ($t === '') continue;
                        $id = (string)($q['id'] ?? '');
                        $list[] = ['id' => $id !== '' ? $id : next_id($g, 'q'), 'text' => $t];
                    }
                    $g['questions'] = $list;
                    break;
                case 'players':
                    if ($g['phase'] !== 'answer') fail('game_running', 409);
                    $list = []; $seen = [];
                    foreach (($b['players'] ?? []) as $p) {
                        $n = clean((string)($p['name'] ?? ''), 40);
                        if ($n === '' || isset($seen[mb_strtolower($n)])) continue;
                        $seen[mb_strtolower($n)] = 1;
                        $id = (string)($p['id'] ?? '');
                        $list[] = ['id' => $id !== '' ? $id : next_id($g, 'p'), 'name' => $n];
                    }
                    $g['players'] = $list;
                    break;
                case 'title':
                    $g['title'] = clean((string)($b['title'] ?? ''), 60) ?: 'Christmas Party Game';
                    break;
                case 'new_code':
                    $g['code'] = new_code();
                    break;
                case 'start_voting':
                    if ($g['phase'] !== 'answer') fail('wrong_phase', 409);
                    $g['rounds'] = build_rounds($g);
                    if (!$g['rounds']) fail('no_answers', 409);
                    $g['round'] = 0; $g['votes'] = []; $g['phase'] = 'vote';
                    break;
                case 'close_votes':
                    if ($g['phase'] !== 'vote') fail('wrong_phase', 409);
                    $g['phase'] = 'reveal';
                    break;
                case 'next':
                    if ($g['phase'] !== 'reveal') fail('wrong_phase', 409);
                    if ($g['round'] >= count($g['rounds']) - 1) { $g['phase'] = 'final'; }
                    else { $g['round']++; $g['phase'] = 'vote'; }
                    break;
                case 'reopen_votes': // oops – back to voting on this question
                    if ($g['phase'] !== 'reveal') fail('wrong_phase', 409);
                    $g['phase'] = 'vote';
                    break;
                case 'back_to_answering': // keeps answers, clears votes
                    $g['phase'] = 'answer'; $g['rounds'] = []; $g['round'] = 0; $g['votes'] = [];
                    break;
                case 'clear_answers':
                    $g['phase'] = 'answer'; $g['rounds'] = []; $g['round'] = 0; $g['votes'] = []; $g['answers'] = [];
                    unset($g['deal']); // a new game gets a new random split
                    break;
                case 'password':
                    $pw = (string)($b['password'] ?? '');
                    if (mb_strlen($pw) < 4) fail('short_password');
                    $g['pw'] = password_hash($pw, PASSWORD_DEFAULT);
                    $g['tokens'] = [hash('sha256', $_SERVER['HTTP_X_HOST'])];
                    break;
                default:
                    fail('unknown');
            }
            return ['ok' => true];
        }, true));

    case 'ping':
        out(['ok' => true, 'version' => GAME_VERSION]);

    default:
        fail('unknown_action', 404);
}
