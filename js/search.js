(function (global) {
  'use strict';

  const RUSL = (global.RUSL = global.RUSL || {});

  function normalize(str) {
    return String(str || '')
      .toLowerCase()
      .normalize('NFKC')
      .replace(/[#\-_/.,()'"’]+/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
  }

  function levenshtein(a, b) {
    if (a === b) return 0;
    if (!a.length) return b.length;
    if (!b.length) return a.length;
    const prev = new Array(b.length + 1);
    const curr = new Array(b.length + 1);
    for (let j = 0; j <= b.length; j++) prev[j] = j;
    for (let i = 1; i <= a.length; i++) {
      curr[0] = i;
      for (let j = 1; j <= b.length; j++) {
        const cost = a[i - 1] === b[j - 1] ? 0 : 1;
        curr[j] = Math.min(prev[j] + 1, curr[j - 1] + 1, prev[j - 1] + cost);
      }
      for (let j = 0; j <= b.length; j++) prev[j] = curr[j];
    }
    return prev[b.length];
  }

  function fuzzyWordScore(queryToken, candidateText) {
    if (!queryToken || !candidateText) return 0;
    if (candidateText === queryToken) return 100;
    if (candidateText.startsWith(queryToken)) return 88;
    if (candidateText.includes(queryToken)) return 74;

    const words = candidateText.split(' ');
    let best = 0;
    for (const w of words) {
      if (!w) continue;
      if (w === queryToken) return 96;
      if (w.startsWith(queryToken)) {
        best = Math.max(best, 84);
        continue;
      }
      if (queryToken.length >= 3 && w.length >= 3) {
        const dist = levenshtein(queryToken, w);
        const maxLen = Math.max(queryToken.length, w.length);
        const similarity = 1 - dist / maxLen;
        if (dist <= 2 && similarity >= 0.62) {
          best = Math.max(best, Math.round(similarity * 68));
        }
      }
    }
    return best;
  }

  function getSearchableFields(loc, categoryMap) {
    const cat = categoryMap ? categoryMap.get(loc.category) : null;
    const fields = [];
    const push = (label, val, weight) => {
      if (!val) return;
      const norm = normalize(val);
      if (norm) fields.push({ label, raw: String(val), norm, weight });
    };

    push('mapRef', loc.mapRef, 1.35);
    push('mapRef', String(Number(loc.mapRef)), 1.3);
    push('buildingNumber', loc.buildingNumber, 1.3);
    if (loc.name) {
      push('name', loc.name.en, 1.25);
      push('name', loc.name.si, 1.25);
      push('name', loc.name.ta, 1.25);
    }
    push('faculty', loc.faculty, 1.05);
    if (Array.isArray(loc.aliases)) {
      loc.aliases.forEach((a) => push('alias', a, 1.15));
    }
    if (cat && cat.name) {
      push('category', cat.name.en, 0.9);
      push('category', cat.name.si, 0.9);
      push('category', cat.name.ta, 0.9);
    }
    if (Array.isArray(loc.roomsInfo)) {
      loc.roomsInfo.forEach((r) => push('room', r, 0.95));
    }
    if (Array.isArray(loc.facilities)) {
      loc.facilities.forEach((f) => push('facility', f, 0.8));
    }
    if (loc.description) {
      push('description', loc.description.en, 0.55);
      push('description', loc.description.si, 0.55);
      push('description', loc.description.ta, 0.55);
    }
    return fields;
  }

  RUSL.search = {
    query(locations, categoryMap, options) {
      const opts = options || {};
      const rawQuery = String(opts.query || '').trim();
      const categoryFilter = opts.category || 'all';
      const favsOnly = Boolean(opts.favouritesOnly);
      const sortBy = opts.sortBy || 'relevance';
      const favSet = new Set(RUSL.storage ? RUSL.storage.getFavourites() : []);

      let pool = locations.filter((loc) => {
        if (categoryFilter !== 'all' && loc.category !== categoryFilter) return false;
        if (favsOnly && !favSet.has(loc.id)) return false;
        return true;
      });

      const normQuery = normalize(rawQuery);
      let scored;

      if (!normQuery) {
        scored = pool.map((loc) => ({ location: loc, score: 1, matchedField: null }));
      } else {
        const tokens = normQuery.split(' ').filter(Boolean);
        scored = [];
        for (const loc of pool) {
          const fields = getSearchableFields(loc, categoryMap);
          let totalScore = 0;
          let matchedTokens = 0;
          let bestField = null;
          let bestFieldScore = 0;

          // Whole-query bonus
          for (const f of fields) {
            const fullScore = fuzzyWordScore(normQuery, f.norm) * f.weight;
            if (fullScore > bestFieldScore) {
              bestFieldScore = fullScore;
              bestField = f;
            }
          }
          if (bestFieldScore >= 65) {
            totalScore += bestFieldScore * 1.4;
          }

          // Token-level scoring
          for (const tok of tokens) {
            let tokBest = 0;
            let tokField = null;
            for (const f of fields) {
              const s = fuzzyWordScore(tok, f.norm) * f.weight;
              if (s > tokBest) {
                tokBest = s;
                tokField = f;
              }
            }
            if (tokBest >= 42) {
              matchedTokens += 1;
              totalScore += tokBest;
              if (tokBest > bestFieldScore) {
                bestFieldScore = tokBest;
                bestField = tokField;
              }
            }
          }

          // Require all tokens to reasonably match for multi-word queries, or strong single match
          const pass =
            tokens.length === 1
              ? totalScore >= 42
              : matchedTokens >= Math.ceil(tokens.length * 0.75) && totalScore >= 70;

          if (pass) {
            scored.push({
              location: loc,
              score: totalScore,
              matchedField: bestField ? bestField.raw : null
            });
          }
        }
      }

      const lang = RUSL.i18n ? RUSL.i18n.getLang() : 'en';
      scored.sort((a, b) => {
        if (sortBy === 'mapRef') {
          return Number(a.location.mapRef) - Number(b.location.mapRef);
        }
        if (sortBy === 'name') {
          const na = (a.location.name && (a.location.name[lang] || a.location.name.en)) || '';
          const nb = (b.location.name && (b.location.name[lang] || b.location.name.en)) || '';
          return na.localeCompare(nb);
        }
        if (b.score !== a.score) return b.score - a.score;
        return Number(a.location.mapRef) - Number(b.location.mapRef);
      });

      return scored;
    },

    findNearby(targetLocation, allLocations, limit) {
      const maxItems = limit || 4;
      const distFn = RUSL.routing ? RUSL.routing.haversineMeters : null;
      return allLocations
        .filter((l) => l.id !== targetLocation.id)
        .map((l) => ({
          location: l,
          distance: distFn
            ? Math.round(distFn(targetLocation.lat, targetLocation.lng, l.lat, l.lng))
            : 0
        }))
        .sort((a, b) => a.distance - b.distance)
        .slice(0, maxItems);
    }
  };
})(window);
