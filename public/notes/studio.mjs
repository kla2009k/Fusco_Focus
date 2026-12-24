export function smart(points, ruler, snap) {
  const [x, y] = points[0],
    end = points.at(-1),
    dx = end[0] - x,
    dy = end[1] - y,
    len = Math.hypot(dx, dy);
  if (ruler) {
    let t = Math.atan2(dy, dx),
      nearest = (Math.round((t * 12) / Math.PI) * Math.PI) / 12;
    if (snap || Math.abs(t - nearest) < 0.045) t = nearest;
    return [
      [x, y, 0.5],
      [x + len * Math.cos(t), y + len * Math.sin(t), 0.5],
    ];
  }
  let xs = points.map((p) => p[0]),
    ys = points.map((p) => p[1]),
    l = Math.min(...xs),
    u = Math.min(...ys),
    w = Math.max(...xs) - l,
    h = Math.max(...ys) - u;
  if (len > Math.max(w, h) * 0.34 || Math.min(w, h) < 6) {
    const off = Math.max(
      ...points.map(
        ([a, b]) => Math.abs((a - x) * dy - (b - y) * dx) / Math.max(1, len),
      ),
    );
    return off < len * 0.16 ? smart(points, true, false) : points;
  }
  const distance = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
  const corners = [
    [l, u],
    [l + w, u],
    [l + w, u + h],
    [l, u + h],
  ];
  if (
    corners.every((c) =>
      points.some((p) => distance(c, p) < Math.min(w, h) * 0.16),
    )
  )
    return [...corners, corners[0]].map(([a, b]) => [a, b, 0.5]);
  // Approximate a closed perimeter by successively inserting the most distant corner.
  let idx = [0, points.length - 1];
  while (idx.length < 7) {
    let best = 0,
      at;
    for (let i = 1; i < idx.length; i++) {
      let a = points[idx[i - 1]],
        b = points[idx[i]],
        vx = b[0] - a[0],
        vy = b[1] - a[1];
      for (let j = idx[i - 1] + 1; j < idx[i]; j++) {
        let p = points[j],
          t = Math.max(
            0,
            Math.min(
              1,
              ((p[0] - a[0]) * vx + (p[1] - a[1]) * vy) /
                (vx * vx + vy * vy || 1),
            ),
          );
        let d = distance(p, [a[0] + vx * t, a[1] + vy * t]);
        if (d > best) {
          best = d;
          at = j;
        }
      }
    }
    if (best < Math.min(w, h) * 0.09) break;
    idx.push(at);
    idx.sort((a, b) => a - b);
  }
  let vs = idx.slice(0, -1).map((i) => points[i]);
  if (vs.length === 4) {
    let [a, b, c] = [vs.at(-1), vs[0], vs[1]];
    if (
      Math.abs(distance(a, b) + distance(b, c) - distance(a, c)) <
      0.04 * Math.min(w, h)
    )
      vs.shift();
  }
  if (vs.length === 3 || vs.length === 4) return [...vs, vs[0]];
  if (Math.abs(w - h) < Math.max(w, h) * 0.12) w = h = (w + h) / 2;
  return Array.from({ length: 101 }, (_, i) => [
    l + (w * (1 + Math.cos((i * Math.PI) / 50))) / 2,
    u + (h * (1 + Math.sin((i * Math.PI) / 50))) / 2,
    0.5,
  ]);
}
export async function vectorExport(b, db, render, download) {
  const { PDFDocument, degrees } = PDFLib,
    out = await PDFDocument.create(),
    sources = new Map();
  for (const p of b.pages) {
    let c = document.createElement("canvas");
    let page;
    if (!p.pdf) {
      const k = 842 / Math.max(p.w, p.h),
        width = p.w * k,
        height = p.h * k;
      page = out.addPage([width, height]);
      await render({ ...p, objects: [] }, c);
      if (p.paper !== "blank")
        page.drawImage(await out.embedPng(c.toDataURL()), { width, height });
    } else {
      if (!sources.has(p.pdf))
        sources.set(
          p.pdf,
          await PDFDocument.load((await db.files.get(p.pdf)).data),
        );
      [page] = await out.copyPages(sources.get(p.pdf), [p.n - 1]);
      out.addPage(page);
    }
    if (!p.objects.length) continue;
    let { x, y, width: w, height: h } = page.getCropBox(),
      a = ((page.getRotation().angle % 360) + 360) % 360;
    const start = {
      0: [x, y],
      90: [x + w, y],
      180: [x + w, y + h],
      270: [x, y + h],
    }[a];
    const width = a % 180 ? h : w,
      height = a % 180 ? w : h;
    let raster = [];
    async function flush() {
      if (!raster.length) return;
      await render({ ...p, objects: raster }, c, true);
      page.drawImage(await out.embedPng(c.toDataURL()), {
        x: start[0],
        y: start[1],
        width,
        height,
        rotate: degrees(a),
      });
      raster = [];
    }
    for (let obj of p.objects) {
      if (!obj.pointsRaw || !obj.path || !/^#[0-9a-f]{6}$/i.test(obj.fill)) {
        raster.push(obj);
        continue;
      }
      await flush();
      const o = await fabric.Path.fromObject(obj),
        matrix = o.calcTransformMatrix();
      const pts = o.path
        .filter((v) => v[0] === "M" || v[0] === "L")
        .map(([, px, py]) => {
          const pt = new fabric.Point(
            px - o.pathOffset.x,
            py - o.pathOffset.y,
          ).transform(matrix);
          const u = (pt.x * width) / p.w,
            v = (pt.y * height) / p.h;
          const [X, Y] = {
            0: [u, h - v],
            90: [v, u],
            180: [w - u, v],
            270: [w - v, h - u],
          }[a];
          return (x + X).toFixed(3) + " " + (-(y + Y)).toFixed(3);
        });
      if (pts.length > 2)
        page.drawSvgPath("M" + pts.join("L") + "Z", {
          x: 0,
          y: 0,
          color: PDFLib.rgb(
            ...obj.fill
              .slice(1)
              .match(/../g)
              .map((v) => parseInt(v, 16) / 255),
          ),
          opacity: obj.opacity ?? 1,
          borderWidth: 0,
        });
    }
    await flush();
  }
  download(
    new Blob([await out.save()], { type: "application/pdf" }),
    b.name + ".pdf",
  );
}
// High-resolution viewport tiles. Keep the base canvas as a fallback while zooming.
export function tiled(host, view, current, docs) {
  const cache = new Map();
  let generation = 0,
    timer,
    running = false;
  function request() {
    generation++;
    clearTimeout(timer);
    timer = setTimeout(draw, 80);
  }
  async function draw() {
    if (running) return;
    const [p, z] = current(),
      token = generation;
    if (!p || !p.pdf || z * devicePixelRatio <= 1 || !docs.has(p.pdf)) {
      host.replaceChildren();
      return;
    }
    running = true;
    try {
      const pg = await docs.get(p.pdf).getPage(p.n),
        scale = Math.min(5, Math.ceil(z * devicePixelRatio * 2) / 2),
        size = 512;
      const vp = pg.getViewport({
        scale: (scale * p.w) / pg.getViewport({ scale: 1 }).width,
      });
      const r = host.getBoundingClientRect(),
        v = view.getBoundingClientRect(),
        k = scale / z;
      const fragment = document.createDocumentFragment();
      for (
        let j = Math.max(0, Math.floor(((v.top - r.top) * k) / size));
        j * size < Math.min(p.h * scale, (v.bottom - r.top) * k);
        j++
      ) {
        for (
          let i = Math.max(0, Math.floor(((v.left - r.left) * k) / size));
          i * size < Math.min(p.w * scale, (v.right - r.left) * k);
          i++
        ) {
          if (token !== generation) return;
          const key = [p.pdf, p.n, scale, i, j].join(":");
          let tile = cache.get(key);
          if (!tile) {
            tile = document.createElement("canvas");
            tile.width = tile.height = size;
            await pg.render({
              canvasContext: tile.getContext("2d"),
              viewport: vp,
              transform: [1, 0, 0, 1, -i * size, -j * size],
            }).promise;
          }
          cache.delete(key);
          cache.set(key, tile);
          if (cache.size > 36) cache.delete(cache.keys().next().value);
          Object.assign(tile.style, {
            position: "absolute",
            width: size / k + "px",
            height: size / k + "px",
            left: (i * size) / k + "px",
            top: (j * size) / k + "px",
          });
          fragment.append(tile);
        }
      }
      if (token === generation) host.replaceChildren(fragment);
    } finally {
      running = false;
      if (token !== generation) request();
    }
  }
  view.addEventListener("scroll", request);
  return () => {
    host.replaceChildren();
    request();
  };
}
