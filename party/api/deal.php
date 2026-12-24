<?php
// Who answers which question. Every player gets the same number of questions, a question goes to at most
// MAX_PER_QUESTION players, and the groups are mixed so people meet different players each time.
// Stored as $g['deal'] = ['key' => ..., 'map' => [qid => [pid, ...]]]; only re-dealt when players or questions change.
declare(strict_types=1);

const MAX_PER_QUESTION = 9;

function has_answer(array $g, string $pid, string $qid): bool {
    return trim($g['answers'][$pid][$qid] ?? '') !== '';
}

function deal_key(array $g): string {
    $p = array_column($g['players'], 'id'); $q = array_column($g['questions'], 'id');
    sort($p); sort($q);
    return md5(MAX_PER_QUESTION . '|' . implode(',', $p) . '|' . implode(',', $q));
}
/** Only while answering: once voting starts the rounds are fixed. */
function needs_deal(array $g): bool {
    return $g['phase'] === 'answer' && ($g['deal']['key'] ?? '') !== deal_key($g);
}

function is_assigned(array $g, string $pid, string $qid): bool {
    return !isset($g['deal']) || in_array($pid, $g['deal']['map'][$qid] ?? [], true);
}
/** This player's questions, in the host's order. */
function my_questions(array $g, string $pid): array {
    return array_values(array_filter($g['questions'], fn($q) => is_assigned($g, $pid, $q['id'])));
}

/**
 * Deal the questions. Players who already answered something keep those questions where the limits allow,
 * and once anyone has answered, the other questions already on people's phones move as little as possible.
 */
function deal(array $g): array {
    $pids = array_column($g['players'], 'id'); $qids = array_column($g['questions'], 'id');
    $key = deal_key($g);
    $np = count($pids); $nq = count($qids);
    if (!$np || !$nq) return ['key' => $key, 'map' => []];

    // The same number for everyone. With too few questions to go around, some players get one and some get none.
    $slots = $nq * MAX_PER_QUESTION;
    $each = min($nq, intdiv($slots, $np));
    $target = array_fill_keys($pids, $each);
    if ($each === 0) { $lucky = $pids; shuffle($lucky); foreach (array_slice($lucky, 0, $slots) as $p) $target[$p] = 1; }

    $on = [];                               // $on[qid][pid] = true
    foreach ($qids as $q) $on[$q] = [];
    $mine = array_fill_keys($pids, 0);      // questions per player
    $fixed = [];                            // pairs that mixing must not touch
    $started = false;
    $old = $g['deal']['map'] ?? [];
    foreach ($qids as $q) foreach ($pids as $p) if (has_answer($g, $p, $q)) $started = true;
    foreach ($qids as $q) foreach ($pids as $p) {
        $kept = $started && in_array($p, $old[$q] ?? [], true);
        // answers a player wrote to a question they no longer hold stay stored, but don't take a place back
        $wrote = has_answer($g, $p, $q) && (!$old || $kept || !isset($old[$q]));
        if ($kept || $wrote) { $on[$q][$p] = true; $mine[$p]++; $fixed["$q $p"] = true; }
    }
    $add = function ($q, $p) use (&$on, &$mine) { $on[$q][$p] = true; $mine[$p]++; };
    $drop = function ($q, $p) use (&$on, &$mine) { unset($on[$q][$p]); $mine[$p]--; };

    // How much a player minds losing a question: 2 = answered it, 1 = probably has it open right now, 0 = hasn't seen it.
    $open = [];
    if ($started) foreach ($pids as $p) foreach ($qids as $q) if (isset($on[$q][$p]) && !has_answer($g, $p, $q)) { $open[$p] = $q; break; }
    $loss = fn($p, $q) => has_answer($g, $p, $q) ? 2 : (($open[$p] ?? '') === $q ? 1 : 0);

    // Over the limits: give up the least minded questions first, then those in the fullest groups.
    foreach ($pids as $p) while ($mine[$p] > $target[$p]) {
        $c = array_values(array_filter($qids, fn($q) => isset($on[$q][$p]))); shuffle($c);
        usort($c, fn($a, $b) => $loss($p, $a) <=> $loss($p, $b) ?: count($on[$b]) <=> count($on[$a]));
        $drop($c[0], $p);
    }
    foreach ($qids as $q) while (count($on[$q]) > MAX_PER_QUESTION) {
        $c = array_keys($on[$q]); shuffle($c);
        usort($c, fn($a, $b) => $loss($a, $q) <=> $loss($b, $q) ?: $mine[$b] <=> $mine[$a]);
        $drop($q, $c[0]);
    }

    // Fill everyone up, smallest groups first.
    $order = $pids; shuffle($order);
    foreach ($order as $p) while ($mine[$p] < $target[$p]) {
        $c = array_values(array_filter($qids, fn($q) => !isset($on[$q][$p]))); shuffle($c);
        usort($c, fn($a, $b) => count($on[$a]) <=> count($on[$b]));
        if (count($on[$c[0]]) >= MAX_PER_QUESTION) {
            // Every group with room already has this player: move someone else into that room and take their place.
            $room = array_values(array_filter($qids, fn($q) => count($on[$q]) < MAX_PER_QUESTION));
            $best = null;
            foreach ($room as $r) foreach ($c as $q) foreach (array_keys($on[$q]) as $o) {
                if (isset($on[$r][$o])) continue;
                $cost = $loss($o, $q);
                if (!$best || $cost < $best[0]) $best = [$cost, $q, $o, $r];
            }
            if (!$best) break;
            [, $q, $o, $r] = $best;
            $drop($q, $o); $add($r, $o); $add($q, $p);
        } else $add($c[0], $p);
    }

    // Even out the group sizes (they differ by one at most when nobody has answered yet).
    for ($n = 0; $n < $slots; $n++) {
        $s = $qids; shuffle($s);
        usort($s, fn($a, $b) => count($on[$a]) <=> count($on[$b]));
        $lo = $s[0]; $hi = $s[$nq - 1];
        if (count($on[$hi]) - count($on[$lo]) < 2) break;
        $c = array_values(array_filter(array_keys($on[$hi]), fn($p) => !isset($on[$lo][$p]) && $loss($p, $hi) === 0));
        if (!$c) break;
        $p = $c[random_int(0, count($c) - 1)];
        $drop($hi, $p); $add($lo, $p);
    }

    // Mix: swap two players between two questions whenever that makes the same people meet less often.
    $met = [];
    foreach ($pids as $a) foreach ($pids as $b) $met[$a][$b] = 0;
    foreach ($qids as $q) foreach ($on[$q] as $a => $_) foreach ($on[$q] as $b => $_) if ($a !== $b) $met[$a][$b]++;
    $free = [];
    foreach ($qids as $q) foreach ($on[$q] as $p => $_) if (!isset($fixed["$q $p"])) $free[] = [$q, $p];
    $nf = count($free);
    $tries = $nf > 1 && $np > MAX_PER_QUESTION ? min(12000, $nf * 40) : 0;
    $move = function ($p, $group, $skip, $d) use (&$met) {
        foreach ($group as $x => $_) if ($x !== $p && $x !== $skip) { $met[$p][$x] += $d; $met[$x][$p] += $d; }
    };
    for ($n = 0; $n < $tries; $n++) {
        $i = random_int(0, $nf - 1); $j = random_int(0, $nf - 1);
        [$q1, $p1] = $free[$i]; [$q2, $p2] = $free[$j];
        if ($q1 === $q2 || $p1 === $p2 || isset($on[$q1][$p2]) || isset($on[$q2][$p1])) continue;
        // change in the sum of met^2; the first quarter is accepted freely to start from a random deal
        $d = 0;
        foreach ($on[$q1] as $x => $_) if ($x !== $p1) $d += $met[$p2][$x] - $met[$p1][$x] + 1;
        foreach ($on[$q2] as $x => $_) if ($x !== $p2) $d += $met[$p1][$x] - $met[$p2][$x] + 1;
        if ($n > $tries / 4 && $d > 0) continue;
        $move($p1, $on[$q1], $p1, -1); $move($p2, $on[$q2], $p2, -1);
        unset($on[$q1][$p1], $on[$q2][$p2]);
        $move($p2, $on[$q1], $p2, 1); $move($p1, $on[$q2], $p1, 1);
        $on[$q1][$p2] = true; $on[$q2][$p1] = true;
        $free[$i] = [$q1, $p2]; $free[$j] = [$q2, $p1];
    }

    return ['key' => $key, 'map' => array_map(fn($s) => array_map('strval', array_keys($s)), $on)];
}
