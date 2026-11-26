'use strict';

const portraitCodec = (() => {
  const palette = [
    ['Kömür', '#29252a'], ['Kiremit', '#aa3e31'], ['Mavi', '#335b98'],
    ['Yeşil', '#386b54'], ['Mor', '#76527d'], ['Hardal', '#ad7319']
  ];
  const weights = [2.8, 5.4, 9];
  const strokeLimit = 24;
  const pointLimit = 220;
  const rawPointLimit = 600;
  const payloadLimit = 4450;
  const encoder = new TextEncoder();
  const decoder = new TextDecoder('utf-8', { fatal: true });

  function safeName(value) {
    return typeof value === 'string'
      ? value.replace(/[\u0000-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').slice(0, 20).trim()
      : '';
  }

  function validStroke(stroke, limit = rawPointLimit) {
    return stroke && Number.isInteger(stroke.color) && stroke.color >= 0 && stroke.color < palette.length
      && Number.isInteger(stroke.weight) && stroke.weight >= 0 && stroke.weight < weights.length
      && Array.isArray(stroke.points) && stroke.points.length >= 2 && stroke.points.length <= limit * 2
      && stroke.points.length % 2 === 0
      && stroke.points.every(point => Number.isInteger(point) && point >= 0 && point <= 255);
  }

  function simplify(points, tolerance) {
    const end = points.length - 2;
    if (end < 4) return points.slice();
    const keep = new Uint8Array(points.length / 2);
    keep[0] = keep[end / 2] = 1;
    const stack = [[0, end]];
    while (stack.length) {
      const [first, last] = stack.pop();
      const originX = points[first];
      const originY = points[first + 1];
      const dx = points[last] - originX;
      const dy = points[last + 1] - originY;
      const segmentLength = dx * dx + dy * dy;
      let best = tolerance * tolerance;
      let split = -1;
      for (let index = first + 2; index < last; index += 2) {
        const x = points[index] - originX;
        const y = points[index + 1] - originY;
        const projection = segmentLength ? Math.max(0, Math.min(1, (x * dx + y * dy) / segmentLength)) : 0;
        const distance = (x - projection * dx) ** 2 + (y - projection * dy) ** 2;
        if (distance > best) {
          best = distance;
          split = index;
        }
      }
      if (split >= 0) {
        keep[split / 2] = 1;
        stack.push([first, split], [split, last]);
      }
    }
    return points.filter((_, index) => keep[index >> 1]);
  }

  function compact(strokes) {
    let tolerance = .55;
    let result;
    do {
      result = strokes.map(stroke => ({ ...stroke, points: simplify(stroke.points, tolerance) }));
      tolerance *= 1.5;
    } while (result.reduce((sum, stroke) => sum + stroke.points.length / 2, 0) > pointLimit);
    return result;
  }

  function requireValid(condition) {
    if (!condition) throw new Error('Geçersiz oyun bağlantısı');
  }

  function encode(game) {
    requireValid(Number.isInteger(game.total) && game.total >= 2 && game.total <= 6);
    requireValid(Array.isArray(game.turns) && game.turns.length <= game.total);
    const bytes = [1, game.total, game.turns.length];
    for (const turn of game.turns) {
      const name = encoder.encode(safeName(turn.name));
      requireValid(turn.strokes.length >= 1 && turn.strokes.length <= strokeLimit);
      const strokes = turn.strokes;
      requireValid(strokes.reduce((sum, stroke) => sum + stroke.points.length / 2, 0) <= pointLimit);
      bytes.push(name.length, ...name, strokes.length);
      for (const stroke of strokes) {
        requireValid(validStroke(stroke, pointLimit));
        bytes.push(stroke.color * weights.length + stroke.weight, stroke.points.length / 2, ...stroke.points);
      }
    }
    return btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function decode(payload) {
    requireValid(typeof payload === 'string' && payload.length <= payloadLimit && /^[A-Za-z0-9_-]+$/.test(payload));
    const binary = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = Uint8Array.from(binary, char => char.charCodeAt(0));
    let index = 0;

    function take(count) {
      requireValid(index + count <= bytes.length);
      const slice = bytes.subarray(index, index + count);
      index += count;
      return slice;
    }

    const [version, total, completed] = take(3);
    requireValid(version === 1 && total >= 2 && total <= 6 && completed <= total);
    const turns = [];
    for (let round = 0; round < completed; round++) {
      const [nameLength] = take(1);
      requireValid(nameLength <= 60);
      const name = safeName(decoder.decode(take(nameLength)));
      const [strokeCount] = take(1);
      requireValid(strokeCount >= 1 && strokeCount <= strokeLimit);
      let totalPoints = 0;
      const strokes = [];
      for (let stroke = 0; stroke < strokeCount; stroke++) {
        const [brush, pointCount] = take(2);
        totalPoints += pointCount;
        requireValid(brush < palette.length * weights.length && pointCount > 0 && totalPoints <= pointLimit);
        strokes.push({
          color: Math.floor(brush / weights.length),
          weight: brush % weights.length,
          points: Array.from(take(pointCount * 2))
        });
      }
      turns.push({ name, strokes });
    }
    requireValid(index === bytes.length);
    return { total, turns };
  }

  return { palette, weights, safeName, validStroke, simplify, compact, encode, decode, strokeLimit, pointLimit, rawPointLimit };
})();
