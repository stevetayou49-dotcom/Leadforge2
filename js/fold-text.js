/* FoldText – Vanilla-Port der React-Bits-Komponente (benötigt gsap + ScrollTrigger).
   Nutzung: <h1 data-fold-text data-fold-style="paper" data-trigger="mount">Text</h1> */
(function () {
  gsap.registerPlugin(ScrollTrigger);

  var HINGES = {
    top: { origin: '50% 0%', axis: 'rotateX', sign: -1 },
    bottom: { origin: '50% 100%', axis: 'rotateX', sign: 1 },
    left: { origin: '0% 50%', axis: 'rotateY', sign: 1 },
    right: { origin: '100% 50%', axis: 'rotateY', sign: -1 }
  };
  var SLATS = {
    rotateX: { origins: ['50% 25%', '50% 75%'], clips: ['inset(-40% -20% 50% -20%)', 'inset(50% -20% -40% -20%)'] },
    rotateY: { origins: ['25% 50%', '75% 50%'], clips: ['inset(-40% 50% -40% -20%)', 'inset(-40% -20% -40% 50%)'] }
  };
  var FOLD_STYLES = ['paper', 'blinds', 'flip'];
  var SLAT_DELAY = 0.24;
  var clamp = function (v, a, b) { return Math.min(b, Math.max(a, v)); };
  var num = function (v, d) { var n = parseFloat(v); return isNaN(n) ? d : n; };

  function el(cls, attrs) {
    var e = document.createElement('span');
    if (cls) e.className = cls;
    if (attrs) for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }

  function FoldText(root, o) {
    o = Object.assign({
      text: root.textContent.trim(), splitBy: 'char', hinge: 'top', foldStyle: 'paper', duration: 0.65,
      stagger: 0.045, staggerFrom: 'start', foldAngle: 92, ease: 'power3.out', perspective: 700,
      creaseShading: 0.55, trigger: 'mount', loopDelay: 1.4, hoverRefold: false, refoldRadius: 140, refoldAngle: 45
    }, o);

    var safeHinge = HINGES[o.hinge] ? o.hinge : 'top';
    var hingeConfig = HINGES[safeHinge];
    var safeStyle = FOLD_STYLES.indexOf(o.foldStyle) > -1 ? o.foldStyle : 'paper';
    var crease0 = clamp(o.creaseShading, 0, 1);
    var safeAngle = clamp(o.foldAngle, 0, 180);
    var safeStagger = Math.max(0, o.stagger);
    var safeDelay = Math.max(0, o.loopDelay);
    var safeRadius = Math.max(1, o.refoldRadius);
    var safeRefold = clamp(o.refoldAngle, 0, 180);
    var startsFolded = o.trigger !== 'hover';
    var text = o.text;

    /* --- DOM aufbauen --- */
    root.textContent = '';
    root.classList.add('fold-text');
    root.style.setProperty('--fold-perspective', Math.max(120, o.perspective) + 'px');

    var sr = el('fold-text-sr-only'); sr.textContent = text;
    var visual = el('fold-text-visual', { 'aria-hidden': 'true' });
    root.appendChild(sr); root.appendChild(visual);

    function piece(content, isLine) {
      var seg = el('fold-text-segment', isLine ? { 'data-fold-split': 'line' } : null);
      var p;
      if (safeStyle === 'blinds') {
        p = el('fold-text-piece', { 'data-fold-hinge': safeHinge, 'data-fold-style': 'blinds' });
        var a = el('fold-text-slat', { 'data-fold-text': content }); a.textContent = content;
        var b = el('fold-text-slat', { 'data-fold-slat': 'b', 'data-fold-text': content }); b.textContent = content;
        p.appendChild(a); p.appendChild(b);
      } else {
        p = el('fold-text-piece', { 'data-fold-hinge': safeHinge, 'data-fold-style': safeStyle, 'data-fold-text': content });
        p.textContent = content;
      }
      if (startsFolded) p.style.opacity = '0';
      seg.appendChild(p);
      return seg;
    }

    if (o.splitBy === 'line') {
      text.split('\n').forEach(function (line) { visual.appendChild(piece(line || ' ', true)); });
    } else {
      text.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) {
          part.split('\n').forEach(function (spaces, i) {
            if (i > 0) visual.appendChild(document.createElement('br'));
            if (spaces) visual.appendChild(document.createTextNode(spaces));
          });
          return;
        }
        if (o.splitBy === 'word') { visual.appendChild(piece(part)); return; }
        var w = el('fold-text-word');
        Array.from(part).forEach(function (ch) { w.appendChild(piece(ch)); });
        visual.appendChild(w);
      });
    }

    /* --- Animation --- */
    var elements = Array.from(root.querySelectorAll('.fold-text-piece'));
    if (!elements.length) return;

    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var axis = hingeConfig.axis, sign = hingeConfig.sign, origin = hingeConfig.origin;
    var slats = SLATS[axis];
    var unfoldEase = gsap.parseEase(reduceMotion ? 'power1.out' : o.ease) || gsap.parseEase('power3.out');
    var foldEase = gsap.parseEase(reduceMotion ? 'power1.in' : 'power2.in');
    var angle = reduceMotion ? 0 : safeStyle === 'flip' ? 180 : safeAngle;
    var crease = reduceMotion ? 0 : crease0;
    var refold = o.hoverRefold && !reduceMotion ? safeRefold : 0;
    var lift = safeStyle === 'flip' && !reduceMotion ? 0.45 : 0;
    var unfoldDuration = reduceMotion ? Math.min(o.duration, 0.22) : o.duration;
    var staggerVars = { each: reduceMotion ? Math.min(safeStagger, 0.02) : safeStagger, from: o.staggerFrom };

    var pieces = elements.map(function (element) {
      var parts = safeStyle === 'blinds' ? Array.from(element.children) : [element];
      if (safeStyle === 'blinds') {
        element.style.opacity = '1';
        parts.forEach(function (part, i) {
          part.style.transformOrigin = slats.origins[i];
          if (i > 0) part.style.clipPath = slats.clips[i];
        });
      } else {
        element.style.transformOrigin = safeStyle === 'flip' ? '50% 50%' : origin;
        element.style.backfaceVisibility = safeStyle === 'flip' ? 'visible' : '';
      }
      return { element: element, parts: parts, t: startsFolded ? 0 : 1, f: 0, r: 0, aim: 0 };
    });

    var shade = function (progress, tilt) { return String(crease * clamp(1 - progress + tilt / 90, 0, 1)); };

    function render() {
      pieces.forEach(function (piece) {
        var tilt = piece.r * refold;
        if (safeStyle === 'blinds') {
          var resting = tilt < 0.05;
          piece.parts.forEach(function (part, index) {
            var offset = index * SLAT_DELAY;
            var open = unfoldEase(clamp((piece.t - offset) / (1 - SLAT_DELAY), 0, 1));
            var close = foldEase(clamp((piece.f - offset) / (1 - SLAT_DELAY), 0, 1));
            var progress = open * (1 - close);
            if (Math.abs(1 - progress) > 0.002) resting = false;
            part.style.transform = axis + '(' + sign * ((1 - progress) * angle + tilt) + 'deg)';
            part.style.opacity = String(clamp(progress, 0, 1));
            part.style.setProperty('--fold-crease', shade(progress, tilt));
          });
          piece.parts[0].style.clipPath = resting ? 'none' : slats.clips[0];
          piece.parts[1].style.visibility = resting ? 'hidden' : 'visible';
          return;
        }
        var prog = unfoldEase(piece.t) * (1 - foldEase(piece.f));
        var rise = lift * Math.sin(Math.PI * clamp(prog, 0, 1));
        var turn = axis + '(' + sign * ((1 - prog) * angle + tilt) + 'deg)';
        piece.element.style.transform = rise > 0.001 ? 'translateZ(' + rise + 'em) ' + turn : turn;
        piece.element.style.opacity = String(clamp(prog, 0, 1));
        piece.element.style.setProperty('--fold-crease', shade(prog, tilt));
      });
    }

    var timeline = null;
    function play(loop) {
      if (timeline) timeline.kill();
      timeline = gsap.timeline(Object.assign({ onUpdate: render }, loop ? { repeat: -1, repeatDelay: 0.35 } : {}));
      timeline.fromTo(pieces, { t: 0, f: 0 }, { t: 1, duration: unfoldDuration, ease: 'none', stagger: staggerVars });
      if (loop) timeline.to(pieces, { f: 1, duration: unfoldDuration * 0.75, ease: 'none', stagger: staggerVars }, '+=' + safeDelay);
      render();
    }

    if (o.trigger === 'hover') {
      render();
      root.addEventListener('mouseenter', function () { play(false); });
    } else if (o.trigger === 'scroll') {
      render();
      ScrollTrigger.create({ trigger: root, start: 'top 82%', once: true, onEnter: function () { play(false); } });
    } else {
      play(o.trigger === 'loop');
    }

    /* --- Hover-Refold --- */
    if (refold) {
      var pointer = null, centers = null, measured = null, relaxing = false;
      var measure = function (box) {
        centers = pieces.map(function (p) {
          var r = p.element.parentElement.getBoundingClientRect();
          return { x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2 };
        });
        measured = { width: box.width, height: box.height };
      };
      var relax = function (time, dt) {
        var step = Math.min(dt, 64) / 1000, moving = false;
        pieces.forEach(function (p) {
          var rate = p.aim > p.r ? 14 : 6;
          p.r += (p.aim - p.r) * (1 - Math.exp(-rate * step));
          if (Math.abs(p.aim - p.r) > 0.001) moving = true; else p.r = p.aim;
        });
        render();
        if (!moving) { gsap.ticker.remove(relax); relaxing = false; }
      };
      var aim = function () {
        var box = root.getBoundingClientRect();
        var near = pointer && pointer.x > box.left - safeRadius && pointer.x < box.right + safeRadius &&
          pointer.y > box.top - safeRadius && pointer.y < box.bottom + safeRadius;
        if (near && (!centers || Math.abs(box.width - measured.width) + Math.abs(box.height - measured.height) > 1)) measure(box);
        var changed = false;
        pieces.forEach(function (p, i) {
          var value = 0;
          if (near) {
            var c = centers[i];
            var d = Math.hypot(box.left + c.x - pointer.x, box.top + c.y - pointer.y) / safeRadius;
            if (d < 1) value = 1 - d * d * (3 - 2 * d);
          }
          if (value !== p.aim) changed = true;
          p.aim = value;
        });
        if (changed && !relaxing) { relaxing = true; gsap.ticker.add(relax); }
      };
      window.addEventListener('pointermove', function (e) { pointer = { x: e.clientX, y: e.clientY }; aim(); }, { passive: true });
      window.addEventListener('scroll', function () { if (pointer) aim(); }, { passive: true, capture: true });
      document.documentElement.addEventListener('pointerleave', function () { pointer = null; aim(); });
    }
  }

  function init() {
    document.querySelectorAll('[data-fold-text]').forEach(function (node) {
      var d = node.dataset;
      FoldText(node, {
        foldStyle: d.foldStyle, splitBy: d.splitBy, hinge: d.hinge, trigger: d.trigger,
        foldAngle: num(d.foldAngle, 92), duration: num(d.duration, 0.65), stagger: num(d.stagger, 0.045),
        staggerFrom: d.staggerFrom || 'start', ease: d.ease || 'power3.out', loopDelay: num(d.loopDelay, 1.4),
        hoverRefold: d.hoverRefold === 'true', refoldRadius: num(d.refoldRadius, 140), refoldAngle: num(d.refoldAngle, 45),
        perspective: num(d.perspective, 700), creaseShading: num(d.creaseShading, 0.55)
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();
