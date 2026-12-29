(function (global) {
  'use strict';

  const RUSL = (global.RUSL = global.RUSL || {});

  const EARTH_RADIUS_M = 6371000;

  function toRad(deg) {
    return (deg * Math.PI) / 180;
  }

  function haversineMeters(lat1, lng1, lat2, lng2) {
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * EARTH_RADIUS_M * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  }

  function bearingDegrees(lat1, lng1, lat2, lng2) {
    const phi1 = toRad(lat1);
    const phi2 = toRad(lat2);
    const dLambda = toRad(lng2 - lng1);
    const y = Math.sin(dLambda) * Math.cos(phi2);
    const x =
      Math.cos(phi1) * Math.sin(phi2) -
      Math.sin(phi1) * Math.cos(phi2) * Math.cos(dLambda);
    return ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
  }

  function classifyTurn(prevBearing, nextBearing) {
    if (prevBearing === null || prevBearing === undefined) return 'straight';
    let diff = ((nextBearing - prevBearing + 540) % 360) - 180;
    if (Math.abs(diff) < 22) return 'straight';
    if (diff >= 22 && diff < 60) return 'slightRight';
    if (diff >= 60) return 'right';
    if (diff <= -22 && diff > -60) return 'slightLeft';
    return 'left';
  }

  function buildAdjacency(segments) {
    const adj = new Map();
    const add = (from, to, seg) => {
      if (!adj.has(from)) adj.set(from, []);
      adj.get(from).push({ to, seg });
    };
    for (const seg of segments) {
      add(seg.from, seg.to, seg);
      add(seg.to, seg.from, seg);
    }
    return adj;
  }

  function dijkstra(adj, startNodeId, endNodeId, options) {
    const opts = options || {};
    const avoidStairs = Boolean(opts.avoidStairs);
    const preferVerifiedRamps = Boolean(opts.preferVerifiedRamps);
    const penalizedSegIds = opts.penalizedSegIds || new Set();

    const dist = new Map();
    const prev = new Map();
    const visited = new Set();
    dist.set(startNodeId, 0);

    while (true) {
      let curr = null;
      let best = Infinity;
      for (const [nodeId, d] of dist.entries()) {
        if (!visited.has(nodeId) && d < best) {
          best = d;
          curr = nodeId;
        }
      }
      if (curr === null || curr === endNodeId) break;
      visited.add(curr);

      const neighbors = adj.get(curr) || [];
      for (const edge of neighbors) {
        if (visited.has(edge.to)) continue;
        const seg = edge.seg;
        if (avoidStairs && seg.hasStairs) continue;

        let weight = seg.distance;
        if (preferVerifiedRamps) {
          if (seg.hasStairs) weight *= 4.5;
          else if (!seg.accessibilityVerified) weight *= 1.55;
          else if (!seg.hasRamp) weight *= 1.25;
        }
        if (penalizedSegIds.has(seg.id)) {
          weight *= 2.4;
        }

        const alt = best + weight;
        if (alt < (dist.get(edge.to) ?? Infinity)) {
          dist.set(edge.to, alt);
          prev.set(edge.to, { from: curr, seg });
        }
      }
    }

    if (!prev.has(endNodeId) && startNodeId !== endNodeId) {
      return null;
    }

    const nodeIds = [];
    const segments = [];
    let cursor = endNodeId;
    while (cursor !== startNodeId) {
      nodeIds.unshift(cursor);
      const step = prev.get(cursor);
      if (!step) return null;
      segments.unshift(step.seg);
      cursor = step.from;
    }
    nodeIds.unshift(startNodeId);
    return { nodeIds, segments };
  }

  function summarizeRoute(pathObj, nodeMap, tag, speedMps, originLabel, destLabel) {
    const distanceMeters = pathObj.segments.reduce((sum, s) => sum + s.distance, 0);
    const estSeconds = distanceMeters / (speedMps || 1.3);
    const estMinutes = Math.max(1, Math.ceil(estSeconds / 60));

    const hasStairs = pathObj.segments.some((s) => s.hasStairs);
    const allAccessibilityVerified =
      pathObj.segments.length > 0 && pathObj.segments.every((s) => s.accessibilityVerified);
    const allStepFreeVerified =
      allAccessibilityVerified && !hasStairs && pathObj.segments.every((s) => s.hasRamp || s.surface === 'paved');

    let accessibilitySummary = 'unknown';
    if (hasStairs) {
      accessibilitySummary = 'hasStairs';
    } else if (allStepFreeVerified) {
      accessibilitySummary = 'verifiedAccessible';
    }

    const coords = pathObj.nodeIds
      .map((id) => nodeMap.get(id))
      .filter(Boolean)
      .map((n) => [n.lat, n.lng]);

    const steps = buildSteps(pathObj, nodeMap, originLabel, destLabel);

    return {
      id: `${tag}-${pathObj.segments.map((s) => s.id).join('_')}`,
      tag,
      nodeIds: pathObj.nodeIds,
      segments: pathObj.segments,
      coords,
      distanceMeters: Math.round(distanceMeters),
      estMinutes,
      hasStairs,
      allAccessibilityVerified,
      accessibilitySummary,
      steps
    };
  }

  function buildSteps(pathObj, nodeMap, originLabel, destLabel) {
    const i18n = RUSL.i18n;
    const t = (k, p) => (i18n ? i18n.t(k, p) : k);
    const pick = (o, fb) => (i18n ? i18n.pick(o, fb) : (o && o.en) || fb || '');

    const steps = [];
    const { nodeIds, segments } = pathObj;
    if (segments.length === 0) {
      steps.push({
        type: 'arrive',
        icon: '★',
        distance: 0,
        text: t('navPage.step.arrive', { destination: destLabel }),
        nodeId: nodeIds[0],
        hasStairs: false,
        accessibilityVerified: true
      });
      return steps;
    }

    const firstNode = nodeMap.get(nodeIds[0]);
    const secondNode = nodeMap.get(nodeIds[1]);
    steps.push({
      type: 'start',
      icon: '●',
      distance: 0,
      text: t('navPage.step.start', {
        name: originLabel || (firstNode ? firstNode.label : ''),
        next: pick(segments[0].pathName, secondNode ? secondNode.label : '')
      }),
      nodeId: nodeIds[0],
      hasStairs: false,
      accessibilityVerified: true
    });

    let prevBearing = null;
    for (let i = 0; i < segments.length; i++) {
      const fromNode = nodeMap.get(nodeIds[i]);
      const toNode = nodeMap.get(nodeIds[i + 1]);
      const seg = segments[i];
      const curBearing =
        fromNode && toNode ? bearingDegrees(fromNode.lat, fromNode.lng, toNode.lat, toNode.lng) : null;
      const turn = i === 0 ? 'straight' : classifyTurn(prevBearing, curBearing);
      prevBearing = curBearing;

      const iconMap = {
        straight: '↑',
        left: '↰',
        right: '↱',
        slightLeft: '↖',
        slightRight: '↗'
      };
      const pathTitle = pick(seg.pathName, toNode ? toNode.label : 'Campus Path');
      const key = `navPage.step.${turn}`;
      steps.push({
        type: turn,
        icon: iconMap[turn] || '↑',
        distance: Math.round(seg.distance),
        text: t(key, { path: pathTitle, distance: Math.round(seg.distance) }),
        nodeId: nodeIds[i + 1],
        segment: seg,
        hasStairs: seg.hasStairs,
        hasRamp: seg.hasRamp,
        surface: seg.surface,
        accessibilityVerified: seg.accessibilityVerified
      });
    }

    steps.push({
      type: 'arrive',
      icon: '★',
      distance: 0,
      text: t('navPage.step.arrive', { destination: destLabel }),
      nodeId: nodeIds[nodeIds.length - 1],
      hasStairs: false,
      accessibilityVerified: true
    });

    return steps;
  }

  function distancePointToSegmentMeters(lat, lng, aLat, aLng, bLat, bLng) {
    // Local equirectangular projection for campus-scale accuracy
    const cosLat = Math.cos(toRad((aLat + bLat) / 2));
    const px = (lng - aLng) * cosLat;
    const py = lat - aLat;
    const bx = (bLng - aLng) * cosLat;
    const by = bLat - aLat;
    const lenSq = bx * bx + by * by;
    let t = 0;
    if (lenSq > 0) {
      t = Math.max(0, Math.min(1, (px * bx + py * by) / lenSq));
    }
    const projLat = aLat + t * (bLat - aLat);
    const projLng = aLng + t * (bLng - aLng);
    return haversineMeters(lat, lng, projLat, projLng);
  }

  RUSL.routing = {
    haversineMeters,

    findNearestNode(lat, lng, routeNodes) {
      let bestNode = null;
      let bestDist = Infinity;
      for (const n of routeNodes) {
        const d = haversineMeters(lat, lng, n.lat, n.lng);
        if (d < bestDist) {
          bestDist = d;
          bestNode = n;
        }
      }
      return { node: bestNode, distanceMeters: Math.round(bestDist) };
    },

    distanceToRouteMeters(lat, lng, coords) {
      if (!coords || coords.length === 0) return Infinity;
      if (coords.length === 1) {
        return haversineMeters(lat, lng, coords[0][0], coords[0][1]);
      }
      let minDist = Infinity;
      for (let i = 0; i < coords.length - 1; i++) {
        const d = distancePointToSegmentMeters(
          lat,
          lng,
          coords[i][0],
          coords[i][1],
          coords[i + 1][0],
          coords[i + 1][1]
        );
        if (d < minDist) minDist = d;
      }
      return minDist;
    },

    findRoutes(store, startNodeId, endNodeId, options) {
      const opts = options || {};
      const speedKey = opts.speed || (RUSL.storage ? RUSL.storage.getWalkingSpeed() : 'normal');
      const speeds = (store.config && store.config.navigation && store.config.navigation.walkingSpeedsMps) || {
        slow: 0.9,
        normal: 1.3,
        fast: 1.65
      };
      const speedMps = speeds[speedKey] || 1.3;
      const originLabel = opts.originLabel || '';
      const destLabel = opts.destLabel || '';
      const preferAccessible = Boolean(opts.preferAccessible);

      if (startNodeId === endNodeId) {
        return { samePoint: true, routes: [] };
      }

      const adj = buildAdjacency(store.routeSegments);
      const candidates = [];
      const seenKeys = new Set();

      const addCandidate = (pathObj, tag) => {
        if (!pathObj) return;
        const key = pathObj.nodeIds.join('>');
        if (seenKeys.has(key)) return;
        seenKeys.add(key);
        candidates.push(
          summarizeRoute(pathObj, store.nodeMap, tag, speedMps, originLabel, destLabel)
        );
      };

      // 1. Shortest verified walking path
      const shortest = dijkstra(adj, startNodeId, endNodeId, {});
      addCandidate(shortest, 'shortest');

      // 2. Accessibility-preferred path (avoids stairs & prefers verified ramps, FR-032 & FR-042)
      const accessibleStrict = dijkstra(adj, startNodeId, endNodeId, {
        avoidStairs: true,
        preferVerifiedRamps: true
      });
      if (accessibleStrict) {
        const key = accessibleStrict.nodeIds.join('>');
        if (seenKeys.has(key)) {
          // Shortest path is already step-free/accessible; mark if verified
          if (candidates[0] && candidates[0].accessibilitySummary === 'verifiedAccessible') {
            candidates[0].alsoAccessible = true;
          }
        } else {
          addCandidate(accessibleStrict, 'accessible');
        }
      }

      // 3. Alternative distinct path by penalizing middle segments of shortest path
      if (shortest && shortest.segments.length > 0) {
        const midIds = new Set(shortest.segments.map((s) => s.id));
        const altPath = dijkstra(adj, startNodeId, endNodeId, { penalizedSegIds: midIds });
        addCandidate(altPath, 'alternative');
      }

      // If user toggled "Prefer verified ramps & avoid stairs", float accessible route first
      if (preferAccessible) {
        candidates.sort((a, b) => {
          const rank = (r) =>
            r.accessibilitySummary === 'verifiedAccessible' ? 0 : r.hasStairs ? 2 : 1;
          const diff = rank(a) - rank(b);
          return diff !== 0 ? diff : a.distanceMeters - b.distanceMeters;
        });
      }

      return {
        samePoint: false,
        routes: candidates.slice(0, (store.config.navigation && store.config.navigation.maxRouteAlternatives) || 3)
      };
    }
  };
})(window);
