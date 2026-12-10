.pragma library

// Crimson Eye - lightweight ASCII eye renderer.
// Pure JavaScript, no images, no shaders, no WebEngine. The whole frame is
// computed from the same math as the Python generator and painted as grouped
// text runs on a QML Canvas.
//
// The hot loop is written for old CPUs: per-column trig is tabulated once per
// frame, the background avoids exp()/sqrt() entirely, and gaussian glows use a
// quartic bump with the same visual weight.

var RAMP = " .:-=+*#%@";
var EYE_W = 0.95;
var LID_UP = 0.50;
var LID_LO = 0.38;
var IRIS_R = 0.42;
var PUPIL_R = 0.22;
var BLINK_DUR = 0.34;
var LOOP = 12.0;

var PALETTE = [
    [0.00, [0, 0, 0]],
    [0.09, [16, 1, 3]],
    [0.22, [58, 2, 8]],
    [0.38, [122, 5, 14]],
    [0.52, [185, 12, 24]],
    [0.64, [235, 30, 32]],
    [0.76, [255, 78, 48]],
    [0.87, [255, 148, 105]],
    [0.95, [255, 205, 175]],
    [1.00, [255, 246, 235]]
];

function mulberry32(a) {
    return function () {
        a |= 0;
        a = a + 0x6D2B79F5 | 0;
        var t = Math.imul(a ^ a >>> 15, 1 | a);
        t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
        return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
}

function hash01(a, b) {
    var n = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) | 0;
    n = Math.imul(n ^ n >>> 13, 1274126177) | 0;
    return ((n ^ n >>> 16) >>> 0 & 0xFFFF) / 65535.0;
}

// --------------------------------------------------------------------------
// State: geometry + precomputed column tables + blink/gaze schedule
// --------------------------------------------------------------------------

function createState(cols, rows, cellAspect) {
    var st = {
        cols: cols, rows: rows, cellAspect: cellAspect,
        xs: [], ys: [], hashes: [],
        q: [], q55: [], q90: [], ex: [],
        blinks: [], saccades: []
    };
    var c, r;
    for (c = 0; c < cols; c++) {
        var x = (c + 0.5) / cols * 2 - 1;
        st.xs.push(x);
        var e = x / EYE_W;
        st.ex.push(e);
        var q = (e > -1 && e < 1) ? 1 - e * e : 0;
        st.q.push(q);
        st.q55.push(Math.pow(q, 0.55));
        st.q90.push(Math.pow(q, 0.90));
    }
    var yoff = (LID_LO - LID_UP) / 2;
    for (r = 0; r < rows; r++) {
        st.ys.push(((r + 0.5) / rows * 2 - 1) * (rows / cols) * cellAspect + yoff);
        var hrow = [];
        for (c = 0; c < cols; c++) hrow.push(hash01(c, r));
        st.hashes.push(hrow);
    }

    var rng = mulberry32(7);
    var t = 0.8 + rng() * 1.4;
    while (t < LOOP - 0.8) {
        st.blinks.push(t);
        t += 2.8 + rng() * 3.2;
    }

    var rng2 = mulberry32(11);
    var pos = [0, 0], tt = 0;
    for (;;) {
        var t0 = tt + 0.7 + rng2() * 1.1;
        if (t0 + 0.09 > LOOP - 0.6) break;
        var q2 = [(rng2() * 2 - 1) * 0.055, (rng2() * 2 - 1) * 0.028];
        st.saccades.push([t0, t0 + 0.09, pos, q2]);
        pos = q2;
        tt = t0 + 0.09;
    }
    st.saccades.push([LOOP - 0.45, LOOP, pos, [0, 0]]);
    return st;
}

function openAt(st, t) {
    t = t % LOOP;
    for (var i = 0; i < st.blinks.length; i++) {
        var u = (t - st.blinks[i]) / BLINK_DUR;
        if (u >= 0 && u <= 1) {
            var amt = u < 0.35 ? Math.pow(u / 0.35, 0.7)
                              : Math.pow((1 - u) / 0.65, 1.6);
            return 1 - 0.97 * amt;
        }
    }
    return 1;
}

function gaze(st, t) {
    t = t % LOOP;
    var gx = 0, gy = 0;
    for (var i = 0; i < st.saccades.length; i++) {
        var s = st.saccades[i];
        if (t < s[0]) {
            gx = s[2][0]; gy = s[2][1];
            break;
        }
        if (t <= s[1]) {
            var u = (t - s[0]) / (s[1] - s[0]);
            var e = u * u * (3 - 2 * u);
            gx = s[2][0] + (s[3][0] - s[2][0]) * e;
            gy = s[2][1] + (s[3][1] - s[2][1]) * e;
            break;
        }
        gx = s[3][0]; gy = s[3][1];
    }
    return [gx, gy];
}

// --------------------------------------------------------------------------
// Palette
// --------------------------------------------------------------------------

function paletteAt(v) {
    if (v <= 0) return PALETTE[0][1];
    if (v >= 1) return PALETTE[PALETTE.length - 1][1];
    for (var k = 1; k < PALETTE.length; k++) {
        var p1 = PALETTE[k][0];
        if (v <= p1) {
            var p0 = PALETTE[k - 1][0];
            var c0 = PALETTE[k - 1][1];
            var c1 = PALETTE[k][1];
            var u = (v - p0) / (p1 - p0);
            return [Math.round(c0[0] + (c1[0] - c0[0]) * u),
                    Math.round(c0[1] + (c1[1] - c0[1]) * u),
                    Math.round(c0[2] + (c1[2] - c0[2]) * u)];
        }
    }
    return PALETTE[PALETTE.length - 1][1];
}

// --------------------------------------------------------------------------
// Frame
// --------------------------------------------------------------------------

function render(ctx, st, t, opts) {
    var W = opts.width;
    var H = opts.height;
    var cw = opts.cellW;
    var ch = opts.cellH;
    var mono = !!opts.mono;
    var storm = opts.storm || 0;
    var shakeX = opts.shakeX || 0;
    var shakeY = opts.shakeY || 0;
    var blinkAt = opts.blinkAt || -100;

    // 24 color buckets, precomputed once per frame
    var buckets = [];
    for (var b = 0; b < 24; b++) {
        var bv = (b + 0.5) / 24;
        if (mono) {
            var g = Math.round(bv * 255);
            buckets.push("rgb(" + g + "," + g + "," + g + ")");
        } else {
            var pc = paletteAt(bv);
            buckets.push("rgb(" + pc[0] + "," + pc[1] + "," + pc[2] + ")");
        }
    }

    var sin = Math.sin;
    var w = 2 * Math.PI * (t % LOOP) / LOOP;
    var open = openAt(st, t);
    var bu = (t - blinkAt) / BLINK_DUR;
    if (bu >= 0 && bu <= 1) {
        open = Math.min(open, 1 - 0.97 * Math.pow(sin(Math.PI * bu), 2));
    }
    var gz = gaze(st, t);
    var px = gz[0] + 0.008 * sin(w * 3 + 0.7);
    var py = gz[1] + 0.004 * sin(w * 5 + 1.9);
    if (opts.pointer) {
        px = opts.pointer[0];
        py = opts.pointer[1];
    }
    var rIris = IRIS_R * (1 + 0.015 * sin(w * 4));
    var rPupil = PUPIL_R * (1 + 0.10 * sin(w * 5 + 0.7));
    var ringR = rPupil * 0.62;
    var ringTh = 0.014 + 0.002 * sin(w * 6);
    var hlX = px - rPupil * 0.45 + shakeX;
    var hlY = py - rPupil * 0.5 + shakeY;
    var hlR = rIris * 0.06;
    var breathe = 1 + 0.015 * sin(w * 3 + 0.5);
    var ix = px + shakeX;
    var iy = py + shakeY;
    var invIris = 1 / rIris;
    var invPupil = 1 / rPupil;

    // ---- per-frame tables ------------------------------------------------
    var cols = st.cols;
    var rows = st.rows;
    var xs = st.xs, exs = st.ex, qs = st.q, q55 = st.q55, q90 = st.q90;
    var cW1 = [], cW2 = [], cLash = [], cBg = [];
    for (var c2 = 0; c2 < cols; c2++) {
        var xv = xs[c2];
        cW1.push(sin(xv * 9 + w * 2));
        cW2.push(sin(xv * 23 - w * 3));
        cLash.push(sin(xv * 30 + w * 2));
        cBg.push(Math.exp(-xv * xv * 0.6084 * 2.6));
    }

    ctx.fillStyle = "#050505";
    ctx.fillRect(0, 0, W, H);
    ctx.font = Math.round(ch * 0.82) + "px monospace";
    ctx.textBaseline = "top";

    for (var r = 0; r < rows; r++) {
        var y = st.ys[r];
        var hrow = st.hashes[r];
        var sy = sin(y * 13 - w);
        var rowBg = Math.exp(-y * y * 1.3225 * 2.6);

        // glitch storm: whole rows tear sideways / invert for a moment
        var glitchShift = 0;
        var invert = false;
        if (storm > 0) {
            var gh = hash01(r * 131 + Math.floor(t * 14), 7);
            if (gh > 0.70) glitchShift = Math.round((gh - 0.70) * 18) - 2;
            invert = gh > 0.94;
        }

        var run = "";
        var runBucket = -1;
        var runX = 0;

        for (var c = 0; c < cols; c++) {
            var x = xs[c];
            var ex = exs[c];
            var q = qs[c];
            var up = -1;
            var lo = -1;
            var inside = false;
            if (ex > -1 && ex < 1) {
                var wob = 0.012 * cW1[c] + 0.006 * cW2[c];
                up = open * (LID_UP + wob) * breathe * q55[c];
                lo = open * (LID_LO - wob * 0.6) * breathe * q90[c];
                inside = y >= -up && y <= lo;
            }

            var v;
            if (inside) {
                // ---- inside the eye --------------------------------------
                v = 0.05 + 0.05 * q + 0.03 * cW1[c] * sy;

                var dx = x - ix;
                var dy = y - iy;
                var d2 = dx * dx + dy * dy;
                if (d2 < rIris * rIris) {
                    var d = Math.sqrt(d2);
                    var ang = Math.atan2(dy, dx);
                    var tr = d * invIris;
                    var fib = 0.5 + 0.5 * sin(ang * 26 + 2 * sin(ang * 6 + tr * 7 - w) + tr * 10 + w);
                    var fib2 = 0.5 + 0.5 * sin(ang * 13 - tr * 16 - w * 2);
                    var iv = 0.28 + 0.30 * tr;
                    iv += 0.26 * fib * (0.4 + 0.6 * tr);
                    iv += 0.10 * fib2;
                    var d1 = (tr - 0.44) * 12.5;
                    iv += 0.22 * Math.exp(-d1 * d1);
                    var d2b = (tr - 0.65) * 8.333;
                    iv -= 0.12 * Math.exp(-d2b * d2b) * (0.5 + 0.5 * sin(ang * 17 + w * 2));
                    var d3 = (tr - 0.90) * 16.667;
                    iv -= 0.35 * Math.exp(-d3 * d3);
                    if (tr > 0.95) iv = 0.85 + 0.10 * sin(ang * 40 + w * 3);
                    if (d < rPupil) {
                        var tp = d * invPupil;
                        iv = 0.02 + 0.08 * tp * tp;
                        var rx = dx - 0.004;
                        var ry = dy * 1.10;
                        var rd = Math.abs(Math.sqrt(rx * rx + ry * ry) - ringR);
                        var rq = rd / ringTh;
                        var ring = Math.exp(-rq * rq);
                        if (ring > 0.02) {
                            var ca = Math.atan2(ry, rx);
                            var rv = ring * (0.88 + 0.12 * sin(ca + 2.3));
                            if (rv > iv) iv = rv;
                        }
                    }
                    var hdx = x - hlX;
                    var hdy = y - hlY;
                    var hd2 = hdx * hdx + hdy * hdy;
                    if (hd2 < hlR * hlR) iv = 1;
                    else if (hd2 < hlR * 1.9 * hlR * 1.9) iv = Math.max(iv, 0.7);
                    if (iv > v) v = iv;
                }

                // shadow cast by the upper lid
                var sh = (y + up) * 5.556;
                sh = sh < 0 ? 0 : sh > 1 ? 1 : sh;
                v *= 0.5 + 0.5 * sh;
            } else {
                // ---- background ------------------------------------------
                v = 0.008 + 0.022 * cBg[c] * rowBg;
                var h = hrow[c];
                if (h > 0.993) v += 0.04 + 0.04 * (0.5 + 0.5 * sin(w * 2 + h * 50));
                if (ex > -1.2 && ex < 1.2 && up >= 0) {
                    var gap = y < -up ? -up - y : (y > lo ? y - lo : 0);
                    if (gap > 0 && gap < 0.11) {
                        var hf = 1 - gap / 0.11;
                        var halo = 0.07 * hf * hf;
                        if (halo > v) v = halo;
                    }
                }
            }

            // eyeliner along both lids (quartic bump instead of gaussian)
            if (ex > -1 && ex < 1) {
                var lash = 0.85 + 0.15 * cLash[c];
                var gu = (y + up) / 0.055;
                gu = gu < 0 ? -gu : gu;
                var glow = gu >= 1 ? 0 : 0.95 * (1 - gu * gu) * (1 - gu * gu) * lash;
                var gv = (lo - y) / 0.05;
                gv = gv < 0 ? -gv : gv;
                var lowGlow = gv >= 1 ? 0 : 0.55 * (1 - gv * gv) * (1 - gv * gv) * lash;
                if (lowGlow > glow) glow = lowGlow;
                if (glow > v) v = glow;
            }

            if (invert) v = 1 - v;
            if (v > 1) v = 1;

            var idx = v < 0.16 ? 0 : (v * (RAMP.length - 1) + 0.5) | 0; // skip near-invisible glyphs
            var chr = RAMP[idx < 0 ? 0 : idx > RAMP.length - 1 ? RAMP.length - 1 : idx];

            if (chr === " ") {
                if (run !== "") {
                    ctx.fillStyle = buckets[runBucket];
                    ctx.fillText(run, (runX + glitchShift) * cw, r * ch);
                    run = "";
                    runBucket = -1;
                }
                continue;
            }
            var bucket = (v * 24) | 0;
            if (bucket > 23) bucket = 23;
            if (run !== "" && bucket - runBucket <= 2 && runBucket - bucket <= 2) {
                run += chr;  // close enough to the run's color: keep it going
            } else {
                if (run !== "") {
                    ctx.fillStyle = buckets[runBucket];
                    ctx.fillText(run, (runX + glitchShift) * cw, r * ch);
                }
                runBucket = bucket;
                runX = c;
                run = chr;
            }
        }
        if (run !== "") {
            ctx.fillStyle = buckets[runBucket];
            ctx.fillText(run, (runX + glitchShift) * cw, r * ch);
        }
    }
}
