/* AI Regulation-Innovation Index: shared site code. Data comes from data/scores.json and data/evidence.json,
   which tools/export_data.py writes from the scoring workbook. No numbers are typed into the pages. */
(function () {
  const fmt = d3.format('.1f');
  const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
  const el = (tag, attrs = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) {
      if (k === 'class') n.className = v; else if (k === 'text') n.textContent = v; else n.setAttribute(k, v);
    }
    for (const c of kids) n.append(c);
    return n;
  };
  const countryLink = (d) => el('a', { href: `country.html?id=${encodeURIComponent(d.id)}`, text: d.entity });

  async function load(withEvidence) {
    const s = await fetch('data/scores.json').then((r) => { if (!r.ok) throw new Error('scores'); return r.json(); });
    const e = withEvidence ? await fetch('data/evidence.json').then((r) => r.json()) : null;
    return { meta: s.meta, rows: s.scores, evidence: e };
  }

  function tipFor(box) {
    const t = el('div', { class: 'tip' }); t.hidden = true; box.append(t);
    return {
      show(lines, ev) {
        t.replaceChildren(...lines.map((l, i) => (i === 0 ? el('b', { text: l }) : el('div', { text: l }))));
        t.hidden = false;
        const [x, y] = d3.pointer(ev, box);
        t.style.left = Math.max(0, Math.min(box.clientWidth - t.offsetWidth, x + 14)) + 'px';
        t.style.top = Math.max(0, y - 12) + 'px';
      },
      hide() { t.hidden = true; },
    };
  }

  function onResize(fn) { let w = 0; const ro = new ResizeObserver((es) => { const nw = Math.round(es[0].contentRect.width); if (nw !== w) { w = nw; fn(); } }); return ro; }

  /* ---------- charts ---------- */
  function scatter(box, rows, highlight) {
    box.replaceChildren();
    const W = box.clientWidth || 700, H = Math.max(330, Math.min(500, W * 0.62)), m = { t: 12, r: 18, b: 42, l: 46 };
    const x = d3.scaleLinear().domain([0, 50]).range([m.l, W - m.r]);
    const y = d3.scaleLinear().domain([0, 50]).range([H - m.b, m.t]);
    const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H)
      .attr('role', 'img').attr('aria-label', 'Scatter plot of each entity\'s regulation pillar score against its innovation pillar score');
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(W < 480 ? 5 : 10));
    svg.append('g').attr('transform', `translate(${m.l},0)`).call(d3.axisLeft(y).ticks(5));
    svg.append('text').attr('x', W - m.r).attr('y', H - 6).attr('text-anchor', 'end').text('Regulation pillar (0–50) →');
    svg.append('text').attr('x', m.l + 6).attr('y', m.t + 10).text('↑ Innovation pillar (0–50)');
    const mx = d3.median(rows, (d) => d.regulation), my = d3.median(rows, (d) => d.innovation);
    const ref = svg.append('g').attr('stroke', css('--muted-dot')).attr('stroke-dasharray', '4 4');
    ref.append('line').attr('x1', x(mx)).attr('x2', x(mx)).attr('y1', y(0)).attr('y2', y(50));
    ref.append('line').attr('x1', x(0)).attr('x2', x(50)).attr('y1', y(my)).attr('y2', y(my));
    const q = svg.append('g').attr('font-size', 11);
    if (W >= 480) {
      q.append('text').attr('x', W - m.r - 4).attr('y', m.t + 14).attr('text-anchor', 'end').text('Strong on both');
      q.append('text').attr('x', m.l + 6).attr('y', H - m.b - 8).text('Weak on both');
    }
    const tip = tipFor(box);
    const on = (d) => !highlight || d.region === highlight;
    svg.append('g').selectAll('circle').data(rows).join('circle')
      .attr('cx', (d) => x(d.regulation)).attr('cy', (d) => y(d.innovation)).attr('r', 6)
      .attr('fill', (d) => (on(d) ? css('--reg') : css('--muted-dot'))).attr('fill-opacity', (d) => (on(d) ? 0.85 : 0.6))
      .style('cursor', 'pointer')
      .on('pointerenter pointermove', (ev, d) => tip.show([d.entity, `Regulation ${fmt(d.regulation)} · Innovation ${fmt(d.innovation)}`, `Composite ${fmt(d.composite)} (rank ${d.rank})`], ev))
      .on('pointerleave', () => tip.hide())
      .on('click', (ev, d) => { location.href = `country.html?id=${encodeURIComponent(d.id)}`; });
    if (W >= 480) {
      const lab = highlight ? rows.filter(on) : rows.filter((d) => d.rank <= 5 || ['United States', 'China', 'United Kingdom', 'India'].includes(d.entity));
      const placed = [];
      const pos = lab.sort((a, b) => y(a.innovation) - y(b.innovation)).map((d) => {
        let ly = y(d.innovation) + 4; const lx = x(d.regulation) + 8;
        for (let k = 0; k < 6; k++) {
          const hit = placed.find((p) => Math.abs(p.y - ly) < 13 && Math.abs(p.x - lx) < 90);
          if (!hit) break; ly = hit.y + 13;
        }
        placed.push({ x: lx, y: ly }); return { d, lx, ly };
      });
      svg.append('g').selectAll('text').data(pos).join('text').attr('class', 'lbl')
        .attr('x', (p) => p.lx).attr('y', (p) => p.ly).text((p) => p.d.entity);
    }
  }

  function rankingBars(box, rows, limit) {
    box.replaceChildren();
    const all = [...rows].sort((a, b) => b.composite - a.composite);
    const data = limit ? all.slice(0, limit) : all;
    const W = box.clientWidth || 700, narrow = W < 560;
    const mid = narrow ? 120 : 176, comp = narrow ? 40 : 64, bh = 18, gap = 6, m = { t: 34, b: 24, l: narrow ? 14 : 34, r: comp + 8 };
    const half = (W - m.l - m.r - mid) / 2, cx = m.l + half + mid / 2;
    const H = m.t + m.b + data.length * (bh + gap);
    const xl = d3.scaleLinear().domain([0, 50]).range([cx - mid / 2, cx - mid / 2 - half]);
    const xr = d3.scaleLinear().domain([0, 50]).range([cx + mid / 2, cx + mid / 2 + half]);
    const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H).attr('class', 'butterfly')
      .attr('role', 'img').attr('aria-label', 'Composite ranking: regulation pillar to the left of each name and innovation pillar to the right');
    const ticks = [10, 20, 30, 40, 50];
    const grid = svg.append('g');
    for (const [x, anchor] of [[xl, 'middle'], [xr, 'middle']]) {
      grid.selectAll(null).data(ticks).join('line').attr('class', 'grid').attr('x1', x).attr('x2', x).attr('y1', m.t - 6).attr('y2', H - m.b + 2);
      grid.selectAll(null).data(narrow ? [25, 50] : ticks).join('text').attr('class', 'tick').attr('x', x).attr('y', H - m.b + 16).attr('text-anchor', anchor).text((d) => d);
    }
    svg.append('text').attr('class', 'side reg').attr('x', cx - mid / 2).attr('y', 14).attr('text-anchor', 'end').text(narrow ? '\u25C0 Regulation' : '\u25C0 Regulation (0\u201350)');
    svg.append('text').attr('class', 'side inn').attr('x', cx + mid / 2).attr('y', 14).text(narrow ? 'Innovation \u25B6' : 'Innovation (0\u201350) \u25B6');
    svg.append('text').attr('class', 'side').attr('x', W - 4).attr('y', 14).attr('text-anchor', 'end').text(narrow ? 'Total' : 'Composite');
    const tip = tipFor(box);
    const g = svg.append('g').selectAll('g').data(data).join('g').attr('class', 'row')
      .attr('transform', (d, i) => `translate(0,${m.t + i * (bh + gap)})`)
      .style('cursor', 'pointer').on('click', (ev, d) => { location.href = `country.html?id=${encodeURIComponent(d.id)}`; });
    g.append('rect').attr('class', 'hit').attr('x', 0).attr('y', -gap / 2).attr('width', W).attr('height', bh + gap).attr('rx', 4);
    g.append('rect').attr('x', (d) => xl(d.regulation)).attr('width', (d) => xl(0) - xl(d.regulation)).attr('height', bh).attr('rx', 3).attr('fill', css('--reg'));
    g.append('rect').attr('x', xr(0)).attr('width', (d) => xr(d.innovation) - xr(0)).attr('height', bh).attr('rx', 3).attr('fill', css('--inn'));
    if (!narrow) {
      g.append('text').attr('class', 'val').attr('x', (d) => xl(d.regulation) - 5).attr('y', bh / 2 + 4).attr('text-anchor', 'end').text((d) => fmt(d.regulation));
      g.append('text').attr('class', 'val').attr('x', (d) => xr(d.innovation) + 5).attr('y', bh / 2 + 4).text((d) => fmt(d.innovation));
    }
    g.append('text').attr('class', 'rk').attr('x', cx - mid / 2 + 8).attr('y', bh / 2 + 4).text((d) => d.rank);
    g.append('text').attr('class', 'lbl').attr('x', cx + 6).attr('y', bh / 2 + 4).attr('text-anchor', 'middle')
      .text((d) => (narrow && d.entity.length > 13 ? (d.short || d.entity.replace('European Union (bloc)', 'EU').replace('United Arab Emirates', 'UAE').replace('United Kingdom', 'UK').replace('United States', 'US')) : d.entity));
    g.append('text').attr('class', 'comp').attr('x', W - 4).attr('y', bh / 2 + 4).attr('text-anchor', 'end').text((d) => fmt(d.composite));
    g.on('pointerenter pointermove', (ev, d) => tip.show([`${d.rank}. ${d.entity}`, `Composite ${fmt(d.composite)} of 100`, `Regulation ${fmt(d.regulation)} · Innovation ${fmt(d.innovation)}`], ev))
      .on('pointerleave', () => tip.hide());
  }

  function profileBars(box, row, rows, meta) {
    box.replaceChildren();
    const W = box.clientWidth || 700, bh = 20, gap = 10, m = { t: 4, r: 40, b: 26, l: W < 480 ? 168 : 250 };
    const H = m.t + m.b + meta.indicators.length * (bh + gap);
    const x = d3.scaleLinear().domain([0, 10]).range([m.l, W - m.r]);
    const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('height', H)
      .attr('role', 'img').attr('aria-label', `Scores on the 12 sub-indicators for ${row.entity}, with the median of all entities`);
    svg.append('g').attr('transform', `translate(0,${H - m.b})`).call(d3.axisBottom(x).ticks(5));
    const tip = tipFor(box);
    const g = svg.append('g').selectAll('g').data(meta.indicators).join('g').attr('transform', (d, i) => `translate(0,${m.t + i * (bh + gap)})`);
    g.append('text').attr('class', 'lbl').attr('x', m.l - 8).attr('y', bh / 2 + 4).attr('text-anchor', 'end').text((d) => (W < 480 ? d.name.replace(/ &.*| infrastructure/, '').replace('Innovation-enabling regulation', 'Innovation-enabling reg.').replace('Risk-based classification', 'Risk classification') : d.name));
    g.append('rect').attr('x', x(0)).attr('height', bh).attr('width', (d) => x(row[d.key]) - x(0)).attr('fill', (d) => (d.pillar === 'Regulation' ? css('--reg') : css('--inn')));
    const med = Object.fromEntries(meta.indicators.map((d) => [d.key, d3.median(rows, (r) => r[d.key])]));
    g.append('line').attr('x1', (d) => x(med[d.key])).attr('x2', (d) => x(med[d.key])).attr('y1', -3).attr('y2', bh + 3).attr('stroke', css('--ink')).attr('stroke-width', 2);
    g.append('text').attr('x', (d) => x(row[d.key]) + 5).attr('y', bh / 2 + 4).text((d) => fmt(row[d.key]));
    g.append('rect').attr('width', W).attr('height', bh + gap).attr('y', -gap / 2).attr('fill', 'transparent')
      .on('pointerenter pointermove', (ev, d) => tip.show([d.name, `${row.entity}: ${fmt(row[d.key])}`, `Median of all entities: ${fmt(med[d.key])}`], ev))
      .on('pointerleave', () => tip.hide());
  }


  /* ---------- radar hero map ---------- */
  const CAPITALS = {
    'Canada': [-75.70, 45.42], 'United States': [-77.04, 38.90], 'Mexico': [-99.13, 19.43], 'Austria': [16.37, 48.21],
    'Belgium': [4.35, 50.85], 'Czechia': [14.44, 50.08], 'Denmark': [12.57, 55.68], 'Finland': [24.94, 60.17],
    'France': [2.35, 48.86], 'Germany': [13.40, 52.52], 'Greece': [23.73, 37.98], 'Ireland': [-6.26, 53.35],
    'Italy': [12.50, 41.90], 'Luxembourg': [6.13, 49.61], 'Netherlands': [4.90, 52.37], 'Norway': [10.75, 59.91],
    'Poland': [21.01, 52.23], 'Portugal': [-9.14, 38.72], 'Spain': [-3.70, 40.42], 'Sweden': [18.07, 59.33],
    'Switzerland': [7.45, 46.95], 'Turkey': [32.86, 39.93], 'Ukraine': [30.52, 50.45], 'United Kingdom': [-0.13, 51.51],
    'European Union (bloc)': [7.75, 48.58], 'Australia': [149.13, -35.28], 'China': [116.41, 39.90], 'India': [77.21, 28.61],
    'Indonesia': [106.85, -6.21], 'Japan': [139.69, 35.68], 'Malaysia': [101.69, 3.14], 'New Zealand': [174.78, -41.29],
    'Singapore': [103.82, 1.35], 'South Korea': [126.98, 37.57], 'Taiwan': [121.57, 25.03], 'Thailand': [100.50, 13.76],
    'Vietnam': [105.85, 21.03], 'Russia': [37.62, 55.76], 'Israel': [35.21, 31.77], 'Pakistan': [73.05, 33.68],
    'Qatar': [51.53, 25.29], 'Saudi Arabia': [46.68, 24.71], 'United Arab Emirates': [54.38, 24.45], 'Egypt': [31.24, 30.04],
    'Ghana': [-0.19, 5.60], 'Kenya': [36.82, -1.29], 'Nigeria': [7.40, 9.08], 'South Africa': [28.19, -25.75],
    'Argentina': [-58.38, -34.60], 'Brazil': [-47.88, -15.79], 'Colombia': [-74.07, 4.71],
  };
  const ATLAS_NAME = { 'United States': 'United States of America' };

  function radarMap(box, world, rows) {
    box.replaceChildren();
    const W = box.clientWidth || 1200, H = box.clientHeight || 700;
    const land = topojson.feature(world, world.objects.countries);
    land.features = land.features.filter((f) => f.properties.name !== 'Antarctica');
    const narrow = W < 720;
    const proj = d3.geoNaturalEarth1().fitExtent(narrow ? [[6, H * 0.03], [W - 6, H * 0.40]] : [[W * 0.02, H * 0.06], [W * 0.98, H * 0.86]], land);
    { const z = narrow ? 1.1 : 1.18, s = proj.scale(), t = proj.translate(), cx = W / 2; proj.scale(s * z).translate([cx + (t[0] - cx) * z, t[1] * z]); }
    const path = d3.geoPath(proj);
    { const top = path.bounds(land)[0][1], t = proj.translate(); proj.translate([t[0], t[1] - top + Math.max(16, Math.min(28, H * 0.035))]); }
    const byAtlas = new Map(rows.map((d) => [ATLAS_NAME[d.entity] || d.entity, d]));
    const col = d3.scaleSequential(d3.interpolateRgb('#0c2a52', '#38bdf8')).domain(d3.extent(rows, (d) => d.composite));
    const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`).attr('preserveAspectRatio', 'xMidYMid slice');
    const defs = svg.append('defs');
    const glow = defs.append('filter').attr('id', 'glow').attr('x', '-50%').attr('y', '-50%').attr('width', '200%').attr('height', '200%');
    glow.append('feGaussianBlur').attr('stdDeviation', 2.5).attr('result', 'b');
    const fm = glow.append('feMerge'); fm.append('feMergeNode').attr('in', 'b'); fm.append('feMergeNode').attr('in', 'SourceGraphic');

    const layer = svg.append('g');
    layer.append('path').datum(d3.geoGraticule10()).attr('d', path).attr('fill', 'none').attr('stroke', 'rgba(56,189,248,0.10)')
      .attr('stroke-width', 0.6).attr('vector-effect', 'non-scaling-stroke');
    layer.append('g').selectAll('path').data(land.features).join('path').attr('d', path)
      .attr('fill', (f) => { const d = byAtlas.get(f.properties.name); return d ? col(d.composite) : '#0a1a33'; })
      .attr('fill-opacity', (f) => (byAtlas.get(f.properties.name) ? 0.55 : 0.9))
      .attr('stroke', 'rgba(96,165,250,0.35)').attr('stroke-width', 0.5).attr('vector-effect', 'non-scaling-stroke');

    // signals: drawn inside the zoom layer, but counter-scaled so they keep their size
    const rad = d3.scaleSqrt().domain(d3.extent(rows, (d) => d.composite)).range([2.2, 6.5]);
    box.parentElement.querySelectorAll(':scope > .tip').forEach((t) => t.remove());
    const tip = tipFor(box.parentElement);
    const pts = rows.filter((d) => CAPITALS[d.entity]).map((d) => ({ d, p: proj(CAPITALS[d.entity]) }));
    const g = layer.append('g').selectAll('g').data(pts).join('g').attr('class', 'blip')
      .on('pointerenter pointermove', (ev, o) => tip.show([o.d.entity, `Composite ${fmt(o.d.composite)} · rank ${o.d.rank} of ${rows.length}`, `Regulation ${fmt(o.d.regulation)} · Innovation ${fmt(o.d.innovation)}`], ev))
      .on('pointerleave', () => tip.hide())
      .on('click', (ev, o) => { if (!ev.defaultPrevented) location.href = `country.html?id=${encodeURIComponent(o.d.id)}`; });
    g.append('circle').attr('class', 'blip-core').attr('r', (o) => rad(o.d.composite)).attr('fill', (o) => col(o.d.composite))
      .attr('stroke', '#e0f2fe').attr('stroke-width', 0.6).attr('filter', 'url(#glow)');
    g.append('circle').attr('r', 12).attr('fill', 'transparent');
    const featured = (o) => o.d.rank <= 3 || ['United States', 'China'].includes(o.d.entity);
    const labels = layer.append('g').attr('pointer-events', 'none').selectAll('text').data(pts).join('text')
      .attr('fill', '#bae6fd').attr('font-family', 'ui-monospace, Menlo, monospace')
      .text((o) => `${o.d.entity.replace(' (bloc)', '')} ${fmt(o.d.composite)}`);

    const place = (k) => {
      g.attr('transform', (o) => `translate(${o.p[0]},${o.p[1]}) scale(${1 / k})`);
      labels.attr('x', (o) => o.p[0] + 9 / k).attr('y', (o) => o.p[1] - 7 / k).attr('font-size', 11 / k)
        .attr('display', (o) => ((featured(o) && W >= 700) || k >= 2.5 ? null : 'none'));
    };
    place(1);

    // zoom and pan: drag to pan, pinch or Ctrl/⌘ + scroll to zoom (plain scrolling still scrolls the page)
    const zoom = d3.zoom().scaleExtent([1, 12]).translateExtent([[0, 0], [W, H]])
      .filter((ev) => (ev.type === 'wheel' ? ev.ctrlKey || ev.metaKey : !ev.button))
      .on('zoom', (ev) => { layer.attr('transform', ev.transform); place(ev.transform.k); tip.hide(); });
    svg.call(zoom).on('dblclick.zoom', null);
    svg.style('cursor', 'grab').on('pointerdown.cursor', () => svg.style('cursor', 'grabbing')).on('pointerup.cursor', () => svg.style('cursor', 'grab'));
    const view = narrow ? [[8, H * 0.03], [W - 8, H * 0.42]] : [[W * 0.06, H * 0.05], [W * 0.94, H * 0.6]];
    const goTo = (lonlat) => {
      if (!lonlat) { svg.transition().duration(750).call(zoom.transform, d3.zoomIdentity); return; }
      const grid = [];
      for (let i = 0; i <= 8; i++) for (let j = 0; j <= 8; j++) {
        grid.push(proj([lonlat[0][0] + (i / 8) * (lonlat[1][0] - lonlat[0][0]), lonlat[0][1] + (j / 8) * (lonlat[1][1] - lonlat[0][1])]));
      }
      const [x0, x1] = d3.extent(grid, (q) => q[0]), [y0, y1] = d3.extent(grid, (q) => q[1]);
      const k = Math.min(12, (view[1][0] - view[0][0]) / (x1 - x0), (view[1][1] - view[0][1]) / (y1 - y0));
      const tx = (view[0][0] + view[1][0]) / 2 - k * (x0 + x1) / 2, ty = (view[0][1] + view[1][1]) / 2 - k * (y0 + y1) / 2;
      svg.transition().duration(750).call(zoom.transform, d3.zoomIdentity.translate(tx, ty).scale(k));
    };
    const REGIONS = {
      world: null, europe: [[-11, 35], [33, 63]], 'north-america': [[-128, 14], [-62, 56]], 'latin-america': [[-92, -42], [-32, 22]],
      'asia-pacific': [[66, -46], [178, 46]], 'middle-east-africa': [[-18, -35], [62, 38]],
    };
    document.querySelectorAll('[data-zoom-region]').forEach((btn) => {
      btn.onclick = () => {
        document.querySelectorAll('[data-zoom-region]').forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
        goTo(REGIONS[btn.dataset.zoomRegion]);
      };
    });
    document.querySelectorAll('[data-zoom-step]').forEach((btn) => {
      btn.onclick = () => svg.transition().duration(300).call(zoom.scaleBy, btn.dataset.zoomStep === 'in' ? 1.6 : 1 / 1.6);
    });
  }

  /* ---------- pages ---------- */
  const pages = {
    async home() {
      const { rows } = await load(false);
      const rbox = document.getElementById('radar');
      if (rbox && window.topojson) {
        fetch('data/world-110m.json').then((r) => r.json()).then((world) => {
          onResize(() => radarMap(rbox, world, rows)).observe(rbox);
        }).catch((e) => console.error(e));
      }
      const top = (k) => rows.reduce((a, b) => (b[k] > a[k] ? b : a));
      const c = top('composite'), r = top('regulation'), i = top('innovation');
      const tiles = [
        ['Highest composite', fmt(c.composite), c], ['Strongest regulation pillar', `${fmt(r.regulation)}`, r],
        ['Strongest innovation pillar', `${fmt(i.innovation)}`, i],
      ];
      document.getElementById('tiles').replaceChildren(
        ...tiles.map(([lab, big, d]) => el('div', { class: 'tile' }, el('div', { class: 'lab', text: lab }), el('div', { class: 'big', text: big }), el('div', { class: 'sub' }, countryLink(d)))));
      const sel = document.getElementById('region');
      [...new Set(rows.map((d) => d.region))].sort().forEach((g) => sel.append(new Option(g)));
      const sc = document.getElementById('scatter'), rk = document.getElementById('ranking');
      let showAll = false;
      const more = document.getElementById('ranking-more');
      const draw = () => { scatter(sc, rows, sel.value); rankingBars(rk, rows, showAll ? 0 : 15); };
      if (more) more.addEventListener('click', () => { showAll = !showAll; more.textContent = showAll ? 'Show top 15' : `Show all ${rows.length}`; more.setAttribute('aria-expanded', String(showAll)); draw(); });
      sel.addEventListener('change', () => scatter(sc, rows, sel.value));
      onResize(draw).observe(sc);
    },

    async country() {
      const { rows, meta, evidence } = await load(true);
      const id = new URLSearchParams(location.search).get('id') || (rows.find((d) => d.entity === 'United States') || rows[0]).id;
      const row = rows.find((d) => d.id === id);
      const pick = document.getElementById('pick');
      [...rows].sort((a, b) => a.entity.localeCompare(b.entity)).forEach((d) => pick.append(new Option(d.entity, d.id)));
      pick.value = row ? row.id : '';
      pick.addEventListener('change', () => { location.search = `?id=${encodeURIComponent(pick.value)}`; });
      if (!row) { document.getElementById('name').textContent = 'Entity not found'; return; }
      document.title = `${row.entity} · AI Regulation-Innovation Index`;
      document.getElementById('name').textContent = row.entity;
      const n = rows.length;
      document.getElementById('summary').textContent =
        `${row.region}. Ranked ${row.rank} of ${n} with a composite of ${fmt(row.composite)} out of 100: ${fmt(row.regulation)} of 50 on regulation and ${fmt(row.innovation)} of 50 on innovation.`;
      const rankOf = (k) => 1 + rows.filter((d) => d[k] > row[k]).length;
      document.getElementById('tiles').replaceChildren(
        ...[['Composite', fmt(row.composite), `Rank ${row.rank} of ${n}`], ['Regulation pillar', fmt(row.regulation), `Rank ${rankOf('regulation')} of ${n} · out of 50`], ['Innovation pillar', fmt(row.innovation), `Rank ${rankOf('innovation')} of ${n} · out of 50`]]
          .map(([a, b, c]) => el('div', { class: 'tile' }, el('div', { class: 'lab', text: a }), el('div', { class: 'big', text: b }), el('div', { class: 'sub', text: c }))));
      const box = document.getElementById('profile');
      onResize(() => profileBars(box, row, rows, meta)).observe(box);
      const ev = evidence.filter((x) => x.id === row.id);
      const order = Object.fromEntries(meta.indicators.map((d, i) => [d.key, i]));
      ev.sort((a, b) => order[a.key] - order[b.key]);
      document.getElementById('evidence').replaceChildren(...ev.map((x) => {
        const ind = meta.indicators[order[x.key]];
        return el('tr', {},
          el('td', {}, el('div', { text: ind ? ind.name : x.indicator }), el('span', { class: 'pill', text: x.pillar })),
          el('td', { class: 'n', text: x.score == null ? '—' : fmt(+x.score) }),
          el('td', {}, el('div', { text: x.justification }), x.low_confidence ? el('div', { class: 'flag', text: '⚑ Low confidence' }) : ''),
          el('td', { class: 'src' }, el('div', { text: x.source || '' }), x.accessed ? el('div', { text: `Accessed ${x.accessed}` }) : ''));
      }));
    },

    async data() {
      const { rows, meta } = await load(false);
      const keys = meta.indicators;
      const head = document.getElementById('head'), body = document.getElementById('body');
      const cols = [['rank', '#'], ['entity', 'Entity'], ['region', 'Region'], ...keys.map((k) => [k.key, k.name.split('. ')[0]]), ['regulation', 'Reg.'], ['innovation', 'Inn.'], ['composite', 'Composite']];
      let sk = 'rank', sd = 1;
      head.replaceChildren(...cols.map(([k, lab]) => {
        const th = el('th', { class: 'sortable' + (k === 'entity' || k === 'region' ? ' l' : ''), text: lab, scope: 'col' });
        const ind = keys.find((x) => x.key === k); if (ind) th.title = ind.name;
        th.addEventListener('click', () => { if (sk === k) sd = -sd; else { sk = k; sd = k === 'entity' || k === 'region' || k === 'rank' ? 1 : -1; } draw(); });
        return th;
      }));
      const q = document.getElementById('q');
      const draw = () => {
        const f = q.value.trim().toLowerCase();
        const data = rows.filter((d) => !f || d.entity.toLowerCase().includes(f) || d.region.toLowerCase().includes(f))
          .sort((a, b) => (typeof a[sk] === 'string' ? a[sk].localeCompare(b[sk]) : a[sk] - b[sk]) * sd);
        body.replaceChildren(...data.map((d) => el('tr', {}, ...cols.map(([k]) => {
          if (k === 'entity') return el('td', { class: 'l' }, countryLink(d));
          if (k === 'region') return el('td', { class: 'l', text: d.region });
          return el('td', { text: k === 'rank' ? String(d.rank) : fmt(d[k]) });
        }))));
      };
      q.addEventListener('input', draw); draw();
    },
  };

  const page = document.body.dataset.page;
  if (pages[page]) pages[page]().catch((e) => {
    const m = document.querySelector('main .wrap');
    m.prepend(el('p', { class: 'err', text: 'The index data could not be loaded. If you opened this file directly from your computer, run a local server instead (see README).' }));
    console.error(e);
  });
})();
