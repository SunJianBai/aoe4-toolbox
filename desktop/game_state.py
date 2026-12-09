"""Read public game log events; no game memory, injection or hidden state access."""
from __future__ import annotations

import hashlib
import re
import time
from pathlib import Path

STAMP = re.compile(r'\[(\d{2}):(\d{2}):(\d{2})\.(\d{3})\]')
HUMAN = re.compile(r'GAME -- Human Player:\s*(\d+)\s+(.+?)\s+(\d+)\s+(\d+)\s+(\S+)\s*$')
RANK = re.compile(r'Match Started - \[(\d+)\s+[^\]]+\],\s*slot\s*=\s*(\d+),\s*ranking\s*=\s*(\d+)')


def read_profile(game: Path):
    candidates = [game/'local.ini', *game.glob('*/local.ini'), *game.glob('Users/*/local.ini')]
    for ini in candidates:
        if ini.is_file():
            match = re.search(r'last_seen_level_profile_id\s*=\s*(\d+)', ini.read_text(encoding='utf-8', errors='replace'))
            if match:
                return int(match[1])
    return None


def parse_state(text: str, modified: float, game: Path, now: float | None = None):
    now_ms = int((now if now is not None else time.time())*1000)
    lines = text.splitlines()
    events = []
    day = 0
    previous = 0
    for index, line in enumerate(lines):
        m = STAMP.search(line)
        if not m:
            continue
        tick = ((int(m[1])*60+int(m[2]))*60+int(m[3]))*1000+int(m[4])
        if tick < previous-12*3600000:
            day += 86400000
        previous = tick
        events.append((index, tick+day, line))
    roster = dict(ok=True, inGame=False, phase='idle', players=[], selfProfileId=read_profile(game), logMtime=int(modified*1000))
    match = dict(found=False, startedAt=0, paused=False, elapsedMs=0)
    if not events:
        return match, roster, None
    origin = int(modified*1000)-events[-1][1]
    starts = [e for e in events if 'GAME -- Starting mission:' in e[2]]
    setups = [e for e in events if 'Countdown Complete' in e[2] or 'MatchSetup::StartMatch()' in e[2]]
    start = starts[-1] if starts else None
    # A new countdown after the previous mission is a new lobby/loading session.
    setup = setups[-1] if setups else None
    boundary = setup[0] if setup else 0
    if start and setup and setup[0] > start[0]:
        start = None
    endings = [e for e in events if 'PostGameResultsPage' in e[2] or 'Unloading step: [Player Setup]' in e[2]]
    ended = bool(endings and start and endings[-1][0] > start[0])
    ranks, players = {}, {}
    for index, _, line in events:
        if index < boundary:
            continue
        r = RANK.search(line)
        if r:
            ranks[int(r[1])] = (int(r[2]), int(r[3]))
        h = HUMAN.search(line)
        if h:
            slot, name, profile, team, civ = h.groups()
            players[int(slot)] = dict(profileId=int(profile), name=name, civ=civ, slot=int(slot), team=int(team), ranking=None)
    for p in players.values():
        p['ranking'] = ranks.get(p['profileId'], (None, None))[1]
    # Some log versions encode no distinct team for a two-player game.
    if len(players) == 2 and len({p['team'] for p in players.values()}) == 1:
        for p in players.values():
            p['team'] = p['slot']
    roster['players'] = sorted(players.values(), key=lambda p:p['slot'])
    session = game/'session_data.txt'
    if session.exists():
        module = re.search(r'^module\s*=\s*(.+)$', session.read_text(encoding='utf-8',errors='replace'), re.M)
        if module:
            map_name = re.search(r'\[([^\]]+)\]', module[1])
            roster['map'] = map_name[1].split('_')[0] if map_name else module[1].strip()
    ids = re.findall(r'session id\s+(\d+)', text[sum(len(line)+1 for line in lines[:boundary]):])
    if ids:
        roster['matchId'] = int(ids[-1])
    if start:
        stop = endings[-1][1] if ended else now_ms-origin
        paused, paused_tick, pause_total = False, start[1], 0
        for index, tick, line in events:
            if index < start[0] or tick > stop:
                continue
            pause = re.search(r'SimulationController::Pause (\d)', line)
            if pause:
                value = pause[1] == '1'
                if value and not paused:
                    paused_tick = tick
                elif paused and not value:
                    pause_total += max(0, tick-paused_tick)
                paused = value
        if paused:
            pause_total += max(0, stop-paused_tick)
        match = dict(found=not ended, startedAt=origin+start[1], paused=paused and not ended,
                     pausedAt=origin+paused_tick if paused else 0,
                     elapsedMs=max(0, int(stop-start[1]-pause_total)))
        roster.update(inGame=not ended, phase='idle' if ended else 'playing')
    elif players and (not endings or boundary > endings[-1][0]):
        roster.update(inGame=True, phase='queue')
    signature = hashlib.sha256((str(modified//86400)+start[2]).encode()).hexdigest() if start else None
    return match, roster, signature
