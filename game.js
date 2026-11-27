'use strict';

const get = id => document.getElementById(id);
const board = get('portrait');
const context = board.getContext('2d');
const codec = portraitCodec;
const wide = board.width;
const tall = board.height;
const phases = ['setup', 'drawing', 'handoff', 'complete', 'room-lobby', 'room-wait'];
const nameInput = get('player-name');
const canvasBackground = '#ffffff';

const roles = {
  shape: ['Yüzü çiz', 'Yüzün dış çizgisini, kulakları ve boynu ekle.'],
  eyes: ['Gözleri çiz', 'Gözleri ve kaşları ekle. İstersen bakışını da belirle.'],
  nose: ['Burnu çiz', 'Önceki çizgileri kullanarak burnu yerleştir.'],
  mouth: ['Ağzı çiz', 'Ağzı çiz ve portreye bir ifade ver.'],
  center: ['Burun ve ağzı çiz', 'Burnu ve ağzı ekleyerek yüzün ifadesini tamamla.'],
  features: ['Yüzün içini çiz', 'Gözleri, burnu ve ağzı ekle.'],
  hair: ['Saçı çiz', 'Saç, şapka veya aklına gelen başka bir şey ekle.'],
  finish: ['Son detayları ekle', 'Saç, aksesuar, kıyafet veya portreyi tamamlayacak bir ayrıntı çiz.'],
  details: ['Son detayları ekle', 'Bir aksesuar, kıyafet veya portreyi tamamlayacak küçük bir ayrıntı ekle.'],
  extra: ['Bir detay daha çiz', 'Saç, kıyafet, bir aksesuar veya aklına gelen başka bir şey ekle.'],
  base: ['Yüzü başlat', 'Yüzün ana hatlarını ve dilediğin birkaç yüz özelliğini çiz.'],
  ending: ['Portreyi tamamla', 'Eksik yüz özelliklerini çiz ve son detaylarını ekle.']
};
const turnPlans = {
  2: ['base', 'ending'],
  3: ['shape', 'features', 'finish'],
  4: ['shape', 'eyes', 'center', 'finish'],
  5: ['shape', 'eyes', 'center', 'hair', 'details'],
  6: ['shape', 'eyes', 'nose', 'mouth', 'hair', 'details']
};
const roleLabels = {
  base: 'Yüz', ending: 'Son detaylar', shape: 'Yüz çizgisi', eyes: 'Gözler',
  nose: 'Burun', mouth: 'Ağız', center: 'Burun ve ağız', features: 'Yüz özellikleri',
  hair: 'Saç', finish: 'Son detaylar', details: 'Son detaylar', extra: 'Ek detay'
};

const line = (color, weight, points) => ({ color, weight, points });
const sample = [
  { strokes: [
    line(0, 1, [72,87,70,112,72,139,82,166,99,187,120,197,140,197,163,185,180,164,189,137,191,110,189,81]),
    line(0, 1, [72,111,64,103,54,105,50,115,52,128,59,140,72,143]),
    line(0, 1, [191,109,201,103,210,107,212,119,207,132,200,139,191,142]),
    line(0, 1, [104,190,104,211,90,222,61,229,44,245]),
    line(0, 1, [155,192,156,212,171,223,201,231,218,245])
  ] },
  { strokes: [
    line(2, 1, [85,111,95,106,105,106,116,111]),
    line(2, 1, [143,107,155,102,166,103,177,108]),
    line(0, 1, [85,124,93,119,104,119,114,123,105,128,95,128,85,124]),
    line(0, 1, [144,122,153,117,164,117,174,121,165,127,154,127,144,122]),
    line(0, 2, [101,123]), line(0, 2, [159,121]),
    line(2, 0, [86,132,94,135,104,135,113,132]),
    line(2, 0, [146,130,155,133,165,132,173,128])
  ] },
  { strokes: [
    line(1, 1, [130,115,127,128,124,141,129,146,139,145]),
    line(1, 1, [109,161,120,159,130,162,138,159,150,159,141,168,129,172,119,169,109,161]),
    line(1, 0, [82,145,91,149,100,148]), line(1, 0, [159,146,170,146,178,142])
  ] },
  { strokes: [
    line(0, 1, [70,113,66,88,64,68,69,56,80,49,98,51,106,40,128,36,147,40,154,49,172,47,188,55,199,68,201,86,192,112]),
    line(0, 1, [66,93,81,91,94,86,105,74,113,62,127,76,144,83,167,81,190,74,200,79]),
    line(4, 1, [68,78,83,75,96,69,104,59]), line(4, 1, [120,54,133,64,148,69,164,68,179,62]),
    line(5, 1, [62,138,56,146,56,156,64,161,70,155,70,147,62,138]),
    line(5, 1, [199,138,193,146,193,155,199,160,206,155,206,146,199,138]),
    line(3, 2, [91,224,108,232,126,237,145,234,168,224]),
    line(3, 1, [105,239,120,244,136,245,151,243]),
    line(1, 0, [222,65,222,86]), line(1, 0, [213,76,231,76]),
    line(5, 0, [39,79,39,93]), line(5, 0, [32,86,46,86])
  ] }
];

let game = null;
let phase = 'setup';
let draft = [];
let activeStroke = null;
let pointerId = null;
let cursor = null;
let keyboardDrawing = false;
let brushColor = 0;
let guides = true;
let renderFrame = 0;
let replayTimer = 0;
let replayCount = null;
let roomCode = null;
let room = null;
let roomSession = null;
let roomTimer = 0;
let roomEpoch = 0;
let roomBusy = false;
let roomUnavailable = false;
let roomClockOffset = 0;
let clockTimer = 0;
let expiredTurn = null;
let draftTimer = 0;
let draftSequence = 0;

const roomTurn = () => room.turnIndex ?? room.turns.length;
const roomRound = () => room?.round ?? 0;
const secondsLeft = () => Math.max(0, Math.ceil((room.deadline - Date.now() - roomClockOffset) / 1000));
const turnExpired = () => Boolean(room?.deadline && secondsLeft() === 0);

function roleFor(index, total) {
  const role = turnPlans[total][index] ?? 'extra';
  return role === 'ending' && room?.timed ? 'features' : role;
}

function message(text) {
  const notice = get('notice');
  notice.textContent = text;
  notice.hidden = !text;
}

function draftKey() {
  const base = 'elden-ele-draft:' + location.hash;
  if (!room) return base;
  return base + (roomRound() ? ':' + roomRound() : '') + ':' + roomTurn();
}

function persistDraft() {
  try {
    sessionStorage.setItem(draftKey(), JSON.stringify({ name: codec.safeName(nameInput.value), strokes: draft }));
  } catch {}
}

function forgetDraft(key = draftKey()) {
  try {
    sessionStorage.removeItem(key);
  } catch {}
}

function recoverDraft() {
  draft = [];
  nameInput.value = '';
  try {
    const saved = JSON.parse(sessionStorage.getItem(draftKey()) || 'null');
    if (!saved || !Array.isArray(saved.strokes) || saved.strokes.length > codec.strokeLimit || !saved.strokes.every(stroke => codec.validStroke(stroke))) return;
    draft = saved.strokes;
    nameInput.value = codec.safeName(saved.name);
  } catch {}
}

function updateAddress() {
  const url = new URL(location.href);
  url.search = '';
  url.hash = game ? 'p=' + codec.encode(game) : '';
  history.replaceState(null, '', url);
  return url.href;
}

function participantName(index) {
  return game.turns[index]?.name || room?.players[index]?.name || (index + 1) + '. oyuncu';
}

function updateProgress() {
  const list = get('players');
  list.replaceChildren();
  if (!game) return;

  const timed = room?.timed && room.status === 'drawing';
  const current = timed ? roomTurn() : game.turns.length;
  const lapStart = timed ? current - current % game.total : 0;
  for (let slot = 0; slot < game.total; slot++) {
    const item = document.createElement('li');
    const index = lapStart + slot;
    const person = document.createElement('span');
    person.textContent = room?.timed ? room.players[slot]?.name || (slot + 1) + '. oyuncu' : participantName(slot);
    item.append(person, ' · ' + roleLabels[roleFor(index, game.total)]);
    if (timed && index < current) {
      item.append(game.turns.some(turn => turn.index === index) ? ' ✓' : ' · Geçildi');
    } else if (!room?.timed && index < game.turns.length) {
      item.append(game.turns[index].skipped ? ' · Geçildi' : ' ✓');
    } else if (index === current && (!room || room.status === 'drawing')) {
      item.setAttribute('aria-current', 'step');
    }
    list.append(item);
  }
}

function updateTools() {
  const disabled = roomBusy || !draft.length || Boolean(activeStroke) || turnExpired();
  get('undo').disabled = disabled;
  get('finish-turn').disabled = disabled;
  get('draw-limit').textContent = draft.length === codec.strokeLimit ? 'Bu tur için çizgi sınırına ulaştın.' : '';
}

function syncClock() {
  const clock = get('turn-clock');
  clock.hidden = !room?.deadline;
  if (clock.hidden) {
    clearInterval(clockTimer);
    clockTimer = 0;
    return;
  }
  const seconds = secondsLeft();
  const label = Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
  if (get('turn-time').textContent !== label) get('turn-time').textContent = label;
  clock.toggleAttribute('data-low', seconds <= 10);
  if (!clockTimer) clockTimer = setInterval(syncClock, 200);
  if (!seconds && expiredTurn !== roomTurn()) {
    expiredTurn = roomTurn();
    if (phase === 'drawing') {
      resetPointer();
      updateTools();
      board.removeAttribute('data-editing');
      requestPaint();
    }
    if (!roomBusy) refreshRoom();
  }
}

function queueRoomDraft() {
  if (!room?.deadline || phase !== 'drawing' || turnExpired() || draftTimer) return;
  const epoch = roomEpoch;
  const round = roomRound();
  const turn = roomTurn();
  draftTimer = setTimeout(async () => {
    draftTimer = 0;
    if (epoch !== roomEpoch || phase !== 'drawing' || roomRound() !== round || roomTurn() !== turn || turnExpired()) return;
    draftSequence = Math.max(draftSequence + 1, Date.now());
    const strokes = codec.compact(activeStroke ? [...draft, activeStroke] : draft);
    try {
      await portraitRooms.act('draft', { room: roomCode, round, turn, sequence: draftSequence, strokes }, roomSession.token);
    } catch (problem) {
      if (epoch === roomEpoch && room && roomRound() === round && roomTurn() === turn && !problem.status) queueRoomDraft();
    }
  }, 650);
}

function showPhase(next, moveFocus = false) {
  phase = next;
  const drawing = phase === 'drawing';
  document.title = drawing && room ? 'Sıra sende · Elden Ele Portre' : 'Elden Ele Portre';
  for (const id of phases) get(id).hidden = id !== phase;
  get('new-game').hidden = phase === 'setup';
  get('progress').hidden = !game;
  get('draw-name').hidden = !!room;
  get('room-actions').hidden = !room || phase === 'complete';
  if (room) updateRoomButtons();
  get('guide').hidden = !drawing;
  get('guide').setAttribute('aria-pressed', guides);
  get('drawing-tools').hidden = !drawing;
  get('finish-controls').hidden = !drawing;
  board.toggleAttribute('data-editing', drawing && !turnExpired());
  board.tabIndex = drawing ? 0 : -1;

  if (phase === 'setup') {
    get('art-caption').textContent = 'Örnek portre';
  } else if (drawing) {
    const index = room ? roomTurn() : game.turns.length;
    const [title, help] = roles[roleFor(index, game.total)];
    get('turn-index').textContent = room?.timed
      ? (Math.floor(index / game.total) + 1) + '. tur · Sıra ' + (index % game.total + 1) + ' / ' + game.total
      : (index + 1) + '. tur / ' + game.total;
    get('art-caption').textContent = 'Çizim alanı';
    get('role-title').textContent = title;
    get('role-help').textContent = help;
    updateTools();
    if (moveFocus) get('role-title').focus();
  } else if (phase === 'handoff') {
    get('art-caption').textContent = game.turns.length + ' tur tamamlandı';
    get('turn-link').value = location.href;
    if (moveFocus) get('handoff-title').focus();
  } else if (phase === 'complete') {
    get('art-caption').textContent = 'Ortak portre';
    get('final-link').value = room ? portraitRooms.address(room.code) : location.href;
    get('final-help').textContent = room
      ? 'Portre aynı oda bağlantısında herkese açık. Turları izle veya PNG olarak indir.'
      : 'Katkıları sırayla izle veya ortak portreyi herkese gönder.';
    if (moveFocus) get('final-title').focus();
  } else if (phase === 'room-lobby') {
    get('art-caption').textContent = 'Oda';
    if (moveFocus) get('lobby-title').focus();
  } else {
    get('art-caption').textContent = room ? 'Ortak çizim' : 'Oda';
    if (moveFocus) get('wait-title').focus();
  }
  syncClock();
  updateProgress();
  requestPaint();
}

function stopReplay() {
  clearTimeout(replayTimer);
  replayTimer = 0;
  replayCount = null;
  get('replay').textContent = 'Turları izle';
  if (phase === 'complete') get('art-caption').textContent = 'Ortak portre';
}

function resetPointer() {
  activeStroke = null;
  pointerId = null;
  cursor = null;
  keyboardDrawing = false;
}

function loadLocation() {
  stopReplay();
  leaveRoomBinding();
  resetPointer();
  game = null;
  draft = [];
  message('');
  const hash = location.hash;
  if (hash.startsWith('#r=') && portraitRooms.pattern.test(hash.slice(3))) {
    roomCode = hash.slice(3);
    roomSession = portraitRooms.session(roomCode);
    get('wait-title').textContent = 'Oda yükleniyor.';
    get('wait-status').textContent = '';
    showPhase('room-wait');
    refreshRoom();
    return;
  }
  if (hash && hash !== '#play') {
    try {
      if (!hash.startsWith('#p=')) throw new Error('Unknown fragment');
      game = codec.decode(hash.slice(3));
    } catch {
      message('Bu oyun bağlantısı eksik veya geçersiz.');
    }
  }
  if (!game) {
    showPhase('setup');
  } else if (game.turns.length === game.total) {
    showPhase('complete');
  } else {
    recoverDraft();
    showPhase('drawing');
  }
}

function setColor(index) {
  brushColor = index;
  [...get('palette').children].forEach((button, n) => button.setAttribute('aria-pressed', n === index));
}

codec.palette.forEach(([name, hex], index) => {
  const swatch = document.createElement('button');
  swatch.className = 'swatch';
  swatch.type = 'button';
  swatch.style.setProperty('--swatch', hex);
  swatch.setAttribute('aria-label', name);
  swatch.title = name;
  swatch.addEventListener('click', () => setColor(index));
  get('palette').append(swatch);
});
setColor(0);

function drawStroke(target, stroke) {
  const points = stroke.points;
  const color = codec.palette[stroke.color][1];
  const width = codec.weights[stroke.weight];
  const x = index => points[index] * wide / 255;
  const y = index => points[index + 1] * tall / 255;
  target.beginPath();
  if (points.length === 2) {
    target.fillStyle = color;
    target.arc(x(0), y(0), width / 2, 0, Math.PI * 2);
    target.fill();
    return;
  }

  target.strokeStyle = color;
  target.lineWidth = width;
  target.lineCap = 'round';
  target.lineJoin = 'round';
  target.moveTo(x(0), y(0));
  for (let index = 2; index < points.length - 2; index += 2) {
    target.quadraticCurveTo(x(index), y(index), (x(index) + x(index + 2)) / 2, (y(index) + y(index + 2)) / 2);
  }
  target.lineTo(x(points.length - 2), y(points.length - 2));
  target.stroke();
}

function paintTurns(target, turns) {
  target.fillStyle = canvasBackground;
  target.fillRect(0, 0, wide, tall);
  for (const turn of turns) for (const stroke of turn.strokes) drawStroke(target, stroke);
}

function paintGuides() {
  context.save();
  context.strokeStyle = '#54658f58';
  context.lineWidth = 1.3;
  context.setLineDash([6, 8]);
  context.beginPath();
  context.ellipse(wide / 2, tall * .44, wide * .245, tall * .30, 0, 0, Math.PI * 2);
  context.moveTo(wide / 2, tall * .12);
  context.lineTo(wide / 2, tall * .77);
  context.moveTo(wide * .20, tall * .44);
  context.lineTo(wide * .80, tall * .44);
  context.stroke();
  context.restore();
}

function paint() {
  renderFrame = 0;
  const turns = !game ? sample : game.turns.slice(0, replayCount ?? game.turns.length);
  paintTurns(context, turns);
  if (phase !== 'drawing') return;

  if (guides) paintGuides();
  for (const stroke of draft) drawStroke(context, stroke);
  if (activeStroke) drawStroke(context, activeStroke);
  if (cursor && document.activeElement === board) {
    const [x, y] = cursor;
    context.beginPath();
    context.strokeStyle = '#1f44bc';
    context.lineWidth = 1.2;
    context.arc(x * wide / 255, y * tall / 255, 7, 0, Math.PI * 2);
    context.stroke();
  }
}

function requestPaint() {
  if (!renderFrame) renderFrame = requestAnimationFrame(paint);
}

const clamp = value => Math.min(255, Math.max(0, Math.round(value)));

function pointerPoint(event) {
  const rect = board.getBoundingClientRect();
  return [
    clamp((event.clientX - rect.left) * 255 / rect.width),
    clamp((event.clientY - rect.top) * 255 / rect.height)
  ];
}

function startStroke(point) {
  if (roomBusy || turnExpired() || draft.length >= codec.strokeLimit) {
    updateTools();
    return false;
  }
  activeStroke = line(brushColor, Number(get('brush-size').value), point.slice());
  queueRoomDraft();
  updateTools();
  requestPaint();
  return true;
}

function continueStroke([x, y]) {
  if (turnExpired()) return;
  const points = activeStroke.points;
  if (points[points.length - 2] === x && points[points.length - 1] === y) return;
  if (points.length >= codec.rawPointLimit * 2) {
    const reduced = codec.simplify(points, 1.1);
    activeStroke.points = reduced.length < points.length
      ? reduced
      : points.filter((_, index) => (index >> 1) % 2 === 0 || index >= points.length - 2);
  }
  activeStroke.points.push(x, y);
  queueRoomDraft();
  requestPaint();
}

function endStroke() {
  if (activeStroke) {
    activeStroke.points = codec.simplify(activeStroke.points, .35);
    draft.push(activeStroke);
    persistDraft();
  }
  activeStroke = null;
  queueRoomDraft();
  keyboardDrawing = false;
  pointerId = null;
  updateTools();
  requestPaint();
}

board.addEventListener('pointerdown', event => {
  if (phase !== 'drawing' || pointerId !== null || event.button !== 0) return;
  if (keyboardDrawing) endStroke();
  cursor = null;
  if (!startStroke(pointerPoint(event))) return;
  pointerId = event.pointerId;
  board.setPointerCapture(pointerId);
});
board.addEventListener('pointermove', event => {
  if (event.pointerId !== pointerId || !activeStroke) return;
  const events = event.getCoalescedEvents?.() || [];
  for (const point of events.length ? events : [event]) continueStroke(pointerPoint(point));
});
board.addEventListener('pointerup', event => {
  if (event.pointerId !== pointerId) return;
  continueStroke(pointerPoint(event));
  endStroke();
});
for (const name of ['pointercancel', 'lostpointercapture']) {
  board.addEventListener(name, event => {
    if (event.pointerId === pointerId) endStroke();
  });
}

const moves = { ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowRight: [1, 0], ArrowDown: [0, 1] };
board.addEventListener('keydown', event => {
  if (phase !== 'drawing' || pointerId !== null || turnExpired()) return;
  const move = moves[event.key];
  if (move) {
    event.preventDefault();
    cursor ||= [128, 112];
    const step = event.shiftKey ? 8 : 3;
    cursor = [clamp(cursor[0] + move[0] * step), clamp(cursor[1] + move[1] * step)];
    if (keyboardDrawing) continueStroke(cursor);
    requestPaint();
  } else if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault();
    if (event.repeat) return;
    cursor ||= [128, 112];
    if (keyboardDrawing) endStroke();
    else if (startStroke(cursor)) {
      if (event.key === ' ') endStroke();
      else keyboardDrawing = true;
    }
  }
});
board.addEventListener('blur', () => {
  if (keyboardDrawing) endStroke();
  requestPaint();
});

get('guide').addEventListener('click', () => {
  guides = !guides;
  get('guide').setAttribute('aria-pressed', guides);
  requestPaint();
});
get('undo').addEventListener('click', () => {
  if (turnExpired()) return;
  draft.pop();
  persistDraft();
  queueRoomDraft();
  updateTools();
  requestPaint();
});
nameInput.addEventListener('input', persistDraft);

get('start').addEventListener('click', () => {
  if (roomBusy) return;
  game = { total: Number(get('party').value), turns: [] };
  resetPointer();
  updateAddress();
  forgetDraft();
  recoverDraft();
  message('');
  showPhase('drawing', true);
});

get('finish-turn').addEventListener('click', () => {
  if (phase !== 'drawing' || !draft.length || activeStroke || roomBusy || turnExpired()) return;
  if (room) {
    const key = draftKey();
    runRoomAction('turn', { turn: roomTurn(), strokes: codec.compact(draft) }, () => forgetDraft(key));
    return;
  }
  const name = codec.safeName(nameInput.value);
  const completed = { name, strokes: codec.compact(draft) };
  forgetDraft();
  game.turns.push(completed);
  draft = [];
  resetPointer();
  updateAddress();
  message('');
  showPhase(game.turns.length === game.total ? 'complete' : 'handoff', true);
});
get('same-device').addEventListener('click', () => {
  recoverDraft();
  resetPointer();
  message('');
  showPhase('drawing', true);
});

get('new-game').addEventListener('click', () => {
  if ((draft.length || activeStroke) && !confirm('Yeni oyun açarsan bu turdaki çizgilerin silinir. Devam edilsin mi?')) return;
  forgetDraft();
  stopReplay();
  leaveRoomBinding();
  resetPointer();
  draft = [];
  game = null;
  updateAddress();
  message('');
  showPhase('setup');
  get('party').focus();
});

async function copyLink(field) {
  try {
    await navigator.clipboard.writeText(field.value);
    message('Bağlantı kopyalandı.');
  } catch {
    field.focus();
    field.select();
    message('Bağlantı seçildi. Tarayıcının kopyalama komutunu kullan.');
  }
}
get('copy-turn').addEventListener('click', () => copyLink(get('turn-link')));
get('copy-final').addEventListener('click', () => copyLink(get('final-link')));
get('copy-room').addEventListener('click', () => copyLink(get('room-link')));

function leaveRoomBinding() {
  roomEpoch++;
  clearTimeout(roomTimer);
  clearTimeout(draftTimer);
  roomTimer = 0;
  draftTimer = 0;
  expiredTurn = null;
  roomCode = null;
  room = null;
  roomSession = null;
  roomBusy = false;
  roomUnavailable = false;
  updateRoomButtons();
}

function updateRoomButtons() {
  get('start').disabled = roomBusy;
  get('create-room').querySelector('button[type="submit"]').disabled = roomBusy;
  get('join-room').querySelector('button').disabled = roomBusy;
  if (!room) return;

  const member = room.players.some(player => player.id === roomSession?.id);
  const host = room.host === roomSession?.id;
  get('room-link').value = portraitRooms.address(room.code);
  get('join-room').hidden = member || room.players.length >= room.capacity;
  get('start-room').hidden = !host || room.status !== 'lobby';
  get('start-room').disabled = roomBusy || room.players.length < 2;
  get('skip-turn').hidden = !host || room.status !== 'drawing';
  get('skip-turn').disabled = roomBusy;
  get('finish-portrait').hidden = !host || !room.timed || room.status !== 'drawing';
  get('finish-portrait').disabled = roomBusy;
  get('restart-room').hidden = !host || room.status !== 'complete' || !Number.isInteger(room.round);
  get('restart-room').disabled = roomBusy;
  if (phase === 'drawing') updateTools();
}

function applyRoom(next, moveFocus = false) {
  if (next.code !== roomCode || (room && next.version < room.version)) return;
  const newRound = room && roomRound() !== (next.round ?? 0);
  const stillDrawing = !newRound && phase === 'drawing' && room?.current === next.current && roomTurn() === (next.turnIndex ?? next.turns.length);
  if (phase === 'drawing' && !stillDrawing) forgetDraft();
  if (newRound) {
    stopReplay();
    expiredTurn = null;
    message('');
  }
  if (Number.isFinite(next.serverNow)) roomClockOffset = next.serverNow - Date.now();
  room = next;
  game = { total: next.status === 'lobby' ? next.capacity : next.players.length, turns: next.turns };
  if (!stillDrawing) {
    clearTimeout(draftTimer);
    draftTimer = 0;
    draft = [];
    resetPointer();
  }

  if (next.status === 'lobby') {
    const member = next.players.some(player => player.id === roomSession?.id);
    const host = next.host === roomSession?.id;
    const open = next.players.length < next.capacity;
    get('lobby-title').textContent = member ? 'Oyuncular bekleniyor.' : open ? 'Arkadaşlarına katıl.' : 'Oda dolu.';
    get('lobby-rules').hidden = !next.timed;
    const joined = next.players.length + ' / ' + next.capacity + ' oyuncu. ';
    get('lobby-status').textContent = joined + (host
      ? next.players.length < 2 ? 'Linki gruba gönder. Başlamak için en az iki kişi gerekli.' : 'Herkes hazırsa oyunu başlat.'
      : member ? 'Oyunu oda sahibinin başlatması bekleniyor.' : open ? 'Takma adını yazıp sıraya gir.' : 'Oyun başlayınca bu bağlantıdan izleyebilirsin.');
    showPhase('room-lobby', moveFocus);
  } else if (next.status === 'complete') {
    showPhase('complete', moveFocus);
  } else if (next.current === roomSession?.id) {
    if (!stillDrawing) recoverDraft();
    showPhase('drawing', moveFocus);
    if (!stillDrawing && draft.length) queueRoomDraft();
  } else {
    const upcoming = next.players.find(player => player.id === next.current);
    get('wait-title').textContent = 'Sıra ' + upcoming.name + ' adlı oyuncuda.';
    get('wait-status').textContent = 'Tur bitince bu sayfa otomatik güncellenecek.';
    showPhase('room-wait', moveFocus);
  }
}

function scheduleRoomPoll() {
  clearTimeout(roomTimer);
  if (roomCode) {
    roomTimer = setTimeout(refreshRoom, document.hidden ? 8500 : 2200);
  }
}

async function refreshRoom() {
  if (!roomCode) return;
  const epoch = roomEpoch;
  try {
    const result = await portraitRooms.read(roomCode, room?.version);
    if (epoch !== roomEpoch) return;
    if (roomUnavailable) message('');
    roomUnavailable = false;
    if (result.room) applyRoom(result.room);
    else if (Number.isFinite(result.serverNow)) roomClockOffset = result.serverNow - Date.now();
  } catch (problem) {
    if (epoch !== roomEpoch) return;
    if (!roomUnavailable) message(problem.message);
    roomUnavailable = true;
    if (problem.status === 404) {
      room = null;
      roomCode = null;
      game = null;
      showPhase('setup');
      return;
    }
  }
  if (epoch === roomEpoch) scheduleRoomPoll();
}

async function runRoomAction(action, details, onSuccess = () => {}) {
  if (roomBusy) return;
  roomBusy = true;
  updateRoomButtons();
  const epoch = roomEpoch;
  try {
    const result = await portraitRooms.act(action, { room: roomCode, round: roomRound(), ...details }, roomSession?.token);
    if (epoch !== roomEpoch) return;
    if (result.session) {
      roomSession = result.session;
      portraitRooms.save(result.room.code, result.session);
    }
    if (action === 'create') {
      roomCode = result.room.code;
      history.replaceState(null, '', portraitRooms.address(roomCode));
    }
    roomUnavailable = false;
    onSuccess();
    message('');
    applyRoom(room && room.version > result.room.version ? room : result.room, true);
    scheduleRoomPoll();
  } catch (problem) {
    if (epoch !== roomEpoch) return;
    message(problem.message);
    if (problem.status === 409) scheduleRoomPoll();
  } finally {
    if (epoch === roomEpoch) {
      roomBusy = false;
      updateRoomButtons();
    }
  }
}

get('create-room').addEventListener('submit', event => {
  event.preventDefault();
  runRoomAction('create', { name: get('host-name').value, capacity: Number(get('party').value), timed: true });
});
get('join-room').addEventListener('submit', event => {
  event.preventDefault();
  runRoomAction('join', { name: get('join-name').value });
});
get('start-room').addEventListener('click', () => runRoomAction('start', {}));
get('restart-room').addEventListener('click', () => {
  if (room?.status === 'complete' && confirm('Herkes için yeni portre başlayacak. Önceki portreyi saklamak istiyorsan önce PNG indir. Devam edilsin mi?')) {
    runRoomAction('restart', {});
  }
});
get('skip-turn').addEventListener('click', () => {
  if (room?.status === 'drawing') {
    const turn = roomTurn();
    if (confirm('Bu tur atlanacak. Devam edilsin mi?')) runRoomAction('skip', { turn });
  }
});
get('finish-portrait').addEventListener('click', () => {
  if (room?.status !== 'drawing') return;
  const details = { turn: roomTurn() };
  if (phase === 'drawing' && !turnExpired()) details.strokes = codec.compact(activeStroke ? [...draft, activeStroke] : draft);
  if (confirm('Portre tamamlansın mı? Tamamladıktan sonra yeni çizgi eklenemez.')) runRoomAction('finish', details);
});

get('replay').addEventListener('click', () => {
  if (replayCount !== null) {
    stopReplay();
    requestPaint();
    return;
  }
  get('replay').textContent = 'Portreyi göster';
  replayCount = 0;
  const next = () => {
    if (phase !== 'complete') return;
    if (replayCount === game.turns.length) {
      stopReplay();
    } else {
      const index = replayCount++;
      get('art-caption').textContent = game.turns[index].name + ' · ' + roleLabels[roleFor(game.turns[index].index ?? index, game.total)];
      replayTimer = setTimeout(next, 850);
    }
    requestPaint();
  };
  next();
});

get('download').addEventListener('click', () => {
  const image = document.createElement('canvas');
  image.width = wide * 2;
  image.height = tall * 2;
  const output = image.getContext('2d');
  output.scale(2, 2);
  paintTurns(output, game.turns);
  image.toBlob(blob => {
    if (!blob) {
      message('PNG oluşturulamadı. Bir kez daha dene.');
      return;
    }
    const address = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = address;
    link.download = 'elden-ele-portre.png';
    link.click();
    setTimeout(() => URL.revokeObjectURL(address), 1500);
  }, 'image/png');
});

get('skip-to-game').addEventListener('click', event => {
  event.preventDefault();
  get('play').focus();
});
window.addEventListener('hashchange', loadLocation);
loadLocation();
