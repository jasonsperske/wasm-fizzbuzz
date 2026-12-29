// The bedroom: its measurements, textures and triangles. No WebGL here.
//
// Metres, y up. You sit at the origin facing -z, towards the desk. The door is
// behind you, in the +z wall, and the Backrooms are behind the door.

export const SEAT = { x: 0, y: 1.18, z: 0 };                     // your eyes, when seated
export const SCREEN = { x: 0, y: 0.965, z: -0.612, w: 0.268, h: 0.201 }; // a 14" tube shows about 13.2"
export const DOOR = { left: -0.4, right: 0.4, height: 2.0, z: 2.1 };
const ROOM = { left: -1.9, right: 1.9, front: -1.3, back: DOOR.z, height: 2.4 };
const DESK = 0.74;

// ── Textures ──────────────────────────────────────────────────────────────
// One 4x4 atlas, painted at startup.

const CELL = 512, GRID = 4;
const CELLS = ['white', 'wood', 'carpet', 'wallpaper', 'space', 'dudes', 'keyboard', 'tower',
    'bedding', 'books', 'digits', 'night', 'door', 'yellow', 'damp', 'boombox'];

export function paintAtlas() {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = CELL * GRID;
    const c = canvas.getContext('2d');

    // Repeatable, so the room looks the same every night
    let seed = 1996;
    const rnd = (n = 1) => (seed = (seed * 16807) % 2147483647) / 2147483647 * n;
    const rect = (color, x, y, w, h) => { c.fillStyle = color; c.fillRect(x, y, w, h); };
    const disc = (color, x, y, r) => { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    const text = (str, x, y, font, color, align = 'center') => {
        c.font = font; c.fillStyle = color; c.textAlign = align; c.fillText(str, x, y);
    };
    const speckle = (colors, n, size) => {
        for (let i = 0; i < n; i++) rect(colors[i % colors.length], rnd(CELL), rnd(CELL), size, size);
    };
    // Painters work in their own w x h units, stretched over the cell
    const paint = (name, w, h, draw) => {
        const i = CELLS.indexOf(name);
        c.save();
        c.beginPath();
        c.rect((i % GRID) * CELL, Math.floor(i / GRID) * CELL, CELL, CELL);
        c.clip();
        c.translate((i % GRID) * CELL, Math.floor(i / GRID) * CELL);
        c.scale(CELL / w, CELL / h);
        draw(w, h);
        c.restore();
    };

    paint('white', 1, 1, () => rect('#fff', 0, 0, 1, 1));

    paint('wood', 512, 512, () => {
        rect('#9a6a3c', 0, 0, 512, 512);
        for (let y = 0; y < 512; y += 3) rect(`rgba(60,30,10,${rnd(0.28)})`, 0, y, 512, 1 + rnd(3));
    });

    paint('carpet', 512, 512, () => {
        rect('#4d5a78', 0, 0, 512, 512);
        speckle(['#5d6c8e', '#3e4963', '#54627f'], 14000, 3);
    });

    paint('wallpaper', 512, 512, () => {
        rect('#8d9bb8', 0, 0, 512, 512);
        for (let x = 0; x < 512; x += 64) rect('#8291b0', x, 0, 32, 512);
    });

    paint('space', 400, 560, (w, h) => {
        rect('#0b0a24', 0, 0, w, h);
        for (let i = 0; i < 160; i++) disc('#dfe6ff', rnd(w), rnd(h), rnd(1.8));
        const g = c.createRadialGradient(150, 210, 10, 200, 260, 150);
        g.addColorStop(0, '#ffc978'); g.addColorStop(1, '#8c3410');
        c.fillStyle = g; c.beginPath(); c.arc(200, 260, 105, 0, 7); c.fill();
        c.strokeStyle = '#e9d6a8'; c.lineWidth = 11;
        c.beginPath(); c.ellipse(200, 260, 185, 38, -0.3, -0.25, 3.4); c.stroke();
        text('THE SOLAR SYSTEM', 200, 480, 'bold 34px sans-serif', '#fff');
        text('COLLECT ALL NINE PLANETS', 200, 515, '18px sans-serif', '#a9b4e8');
    });

    paint('dudes', 400, 560, (w, h) => {
        rect('#12b5a6', 0, 0, w, h);
        for (let i = 0; i < 26; i++) {
            c.save();
            c.translate(rnd(w), rnd(h)); c.rotate(rnd(6));
            c.strokeStyle = c.fillStyle = ['#ff3f8e', '#ffe14a', '#6a35c9'][i % 3];
            c.lineWidth = 9;
            if (i % 2) { c.beginPath(); c.moveTo(0, 40); c.lineTo(24, 0); c.lineTo(48, 40); c.closePath(); c.fill(); }
            else { c.beginPath(); c.moveTo(0, 0); [20, 40, 60, 80].forEach((x, n) => c.lineTo(x, n % 2 ? 0 : 20)); c.stroke(); }
            c.restore();
        }
        c.save();
        c.translate(200, 290); c.rotate(-0.13);
        rect('#1a1038', -185, -70, 370, 130);
        text('RADICAL', 0, 25, 'italic 900 78px sans-serif', '#ffe14a');
        c.restore();
    });

    paint('keyboard', 440, 150, (w, h) => {
        rect('#cfc8b2', 0, 0, w, h);
        const key = (x, y, kw, kh = 17) => { rect('#8f8872', x, y, kw, kh); rect('#ece6d2', x + 1, y + 1, kw - 3, kh - 4); };
        for (let i = 0; i < 12; i++) key(40 + i * 21 + Math.floor(i / 4) * 8, 12, 19);
        for (let r = 0; r < 4; r++) for (let i = 0; i < 14; i++) key(10 + i * 21, 42 + r * 20, 19);
        [[10, 28], [42, 28], [74, 150], [228, 28], [260, 44]].forEach(([x, kw]) => key(x, 122, kw));
        for (let r = 0; r < 5; r++) for (let i = 0; i < 4; i++) key(348 + i * 21, 42 + r * 20, 19);
        rect('#4cff6a', 360, 18, 8, 4);
    });

    paint('tower', 180, 400, (w, h) => {
        rect('#d8d1bb', 0, 0, w, h);
        const bay = (y, bh) => { rect('#b1a990', 12, y, 156, bh); rect('#e0dac6', 14, y + 2, 152, bh - 4); };
        bay(16, 44); rect('#2a2822', 24, 36, 132, 6); rect('#8f8872', 82, 28, 18, 20);    // 5.25"
        bay(66, 44);                                                                     // blank
        bay(116, 34); rect('#2a2822', 44, 128, 92, 5); rect('#8f8872', 120, 137, 14, 6); // 3.5"
        rect('#16140f', 22, 176, 54, 34);                                                // MHz display
        rect('#a89f86', 96, 180, 28, 16); text('TURBO', 110, 206, 'bold 8px sans-serif', '#555');
        rect('#a89f86', 134, 180, 22, 16); text('RESET', 145, 206, 'bold 8px sans-serif', '#555');
        rect('#c2392f', 112, 228, 40, 30); text('POWER', 132, 270, 'bold 8px sans-serif', '#555');
        rect('#2c4f9e', 22, 228, 46, 46); text('486', 45, 249, 'bold 19px sans-serif', '#fff');
        text('DX2 INSIDE', 45, 265, 'bold 7px sans-serif', '#fff');
        for (let y = 300; y < 385; y += 9) rect('#968e77', 24, y, 132, 4);
    });

    paint('bedding', 512, 512, () => {
        rect('#27336f', 0, 0, 512, 512);
        for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) {
            const px = x * 128 + 64, py = y * 128 + 64;
            if ((x + y) % 2) disc('#e8486a', px, py, 30);
            else { c.strokeStyle = '#f5c83c'; c.lineWidth = 9; c.strokeRect(px - 25, py - 25, 50, 50); }
            rect('#39c6b4', x * 128, y * 128, 128, 6);
        }
    });

    paint('books', 512, 512, () => {
        rect('#24170d', 0, 0, 512, 512);
        for (let x = 6; x < 490;) {
            const bw = 20 + rnd(26), bh = 340 + rnd(150);
            rect(`hsl(${rnd(360)} 45% ${25 + rnd(30)}%)`, x, 512 - bh, bw - 2, bh);
            rect('rgba(255,240,200,.6)', x + 3, 512 - bh + 40, bw - 8, 9);
            x += bw;
        }
    });

    // Top half: the alarm clock. Bottom half: the PC's MHz display.
    paint('digits', 200, 200, () => {
        rect('#0a0302', 0, 0, 200, 200);
        text('2:17', 100, 72, 'bold 72px monospace', '#ff3a24');
        text('66', 100, 180, 'bold 92px monospace', '#ff5a24');
    });

    paint('night', 512, 512, () => {
        const g = c.createLinearGradient(0, 0, 0, 512);
        g.addColorStop(0, '#0a1230'); g.addColorStop(1, '#2b3c6d');
        c.fillStyle = g; c.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 90; i++) disc('#cdd8ff', rnd(512), rnd(380), rnd(1.7));
        disc('#eef2ff', 350, 130, 44); disc('#d3daf0', 338, 120, 9); disc('#d3daf0', 364, 144, 12);
        c.fillStyle = '#070a16';
        for (let x = -20; x < 512; x += 130) {
            c.beginPath(); c.moveTo(x, 512); c.lineTo(x, 430); c.lineTo(x + 60, 385); c.lineTo(x + 120, 430); c.lineTo(x + 120, 512); c.fill();
        }
        rect('#ffcf6b', 88, 446, 14, 18);
    });

    paint('door', 800, 2000, (w, h) => {
        rect('#d9d2c4', 0, 0, w, h);
        [[90, 130, 270, 700], [440, 130, 270, 700], [90, 960, 270, 880], [440, 960, 270, 880]].forEach(([x, y, pw, ph]) => {
            rect('#b3ab9b', x, y, pw, ph); rect('#e3dccf', x + 14, y + 14, pw - 22, ph - 22);
        });
        rect('#ffe14a', 210, 330, 380, 250);
        text('KEEP', 400, 445, '900 110px sans-serif', '#c2182b');
        text('OUT', 400, 550, '900 110px sans-serif', '#c2182b');
    });

    paint('yellow', 512, 512, () => {
        rect('#c9b45a', 0, 0, 512, 512);
        for (let x = 0; x < 512; x += 32) {
            rect('#bfa94e', x, 0, 12, 512);
            for (let y = 8; y < 512; y += 48) rect('#d6c36c', x + 18, y + (x % 64 ? 24 : 0), 6, 14);
        }
        for (let i = 0; i < 12; i++) disc('rgba(110,85,20,.07)', rnd(512), rnd(512), 30 + rnd(70));
    });

    paint('damp', 512, 512, () => {
        rect('#a08a48', 0, 0, 512, 512);
        speckle(['#8d7a3e', '#ab9550', '#96823f'], 12000, 4);
    });

    paint('boombox', 440, 220, (w, h) => {
        rect('#26262b', 0, 0, w, h);
        [90, 350].forEach(x => { disc('#4a4a52', x, 130, 72); disc('#101014', x, 130, 60); disc('#3a3a42', x, 130, 20); });
        rect('#50505a', 175, 80, 90, 60); rect('#c8d4d0', 185, 90, 70, 36);
        rect('#8a98a8', 30, 20, 380, 22); rect('#e0403a', 260, 18, 5, 26);
        for (let i = 0; i < 6; i++) rect('#9a9aa4', 168 + i * 18, 160, 15, 22);
    });

    return canvas;
}

// ── Triangles ─────────────────────────────────────────────────────────────

const FLOATS = 12; // position 3, normal 3, colour 3, glow 1, uv 2
export const STRIDE = FLOATS * 4;

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (v) => { const l = Math.hypot(...v) || 1; return v.map(x => x / l); };
const rgb = (hex) => [1, 3, 5].map(i => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2);

class Mesh {
    constructor() { this.data = []; }

    // Corners anticlockwise from the bottom left, as seen from the front.
    // uv is the part of the cell to show: [left, top, right, bottom].
    quad(corners, { color = '#ffffff', cell = 'white', glow = 0, uv = [0, 0, 1, 1], normals } = {}) {
        const i = CELLS.indexOf(cell);
        const at = (u, v) => {
            // Stay 8 pixels inside the cell: one, in the smallest mipmap (see Renderer)
            const inset = (t) => 8 / CELL + t * (1 - 16 / CELL);
            return [(i % GRID + inset(u)) / GRID, (Math.floor(i / GRID) + inset(v)) / GRID];
        };
        const uvs = [at(uv[0], uv[3]), at(uv[2], uv[3]), at(uv[2], uv[1]), at(uv[0], uv[1])];
        const flat = unit(cross(sub(corners[1], corners[0]), sub(corners[3], corners[0])));
        const tint = rgb(color);
        for (const n of [0, 1, 2, 0, 2, 3]) {
            this.data.push(...corners[n], ...(normals ? normals[n] : flat), ...tint, glow, ...uvs[n]);
        }
    }

    // A flat area covered with repeats of a cell. right and up are its edges.
    tiled(origin, right, up, across, along, look) {
        const at = (s, t) => origin.map((o, k) => o + right[k] * s / across + up[k] * t / along);
        for (let t = 0; t < along; t++) for (let s = 0; s < across; s++) {
            this.quad([at(s, t), at(s + 1, t), at(s + 1, t + 1), at(s, t + 1)], look);
        }
    }

    // Standing on y, centred on x and z. front/top/... override the look of one face.
    box(x, y, z, w, h, d, { turn = 0, front, back, left, right, top, bottom, ...look } = {}) {
        const c = Math.cos(turn), s = Math.sin(turn);
        const p = (i, j, k) => {
            const px = i * w / 2, pz = k * d / 2;
            return [x + px * c + pz * s, y + j * h, z - px * s + pz * c];
        };
        const face = (corners, own) => this.quad(corners, { ...look, ...own });
        face([p(-1, 0, 1), p(1, 0, 1), p(1, 1, 1), p(-1, 1, 1)], front);
        face([p(1, 0, -1), p(-1, 0, -1), p(-1, 1, -1), p(1, 1, -1)], back);
        face([p(1, 0, 1), p(1, 0, -1), p(1, 1, -1), p(1, 1, 1)], right);
        face([p(-1, 0, -1), p(-1, 0, 1), p(-1, 1, 1), p(-1, 1, -1)], left);
        face([p(-1, 1, 1), p(1, 1, 1), p(1, 1, -1), p(-1, 1, -1)], top);
        face([p(-1, 0, -1), p(1, 0, -1), p(1, 0, 1), p(-1, 0, 1)], bottom);
    }

    // Spun around a vertical axis: profile is [radius, height] from the bottom up.
    lathe(x, y, z, profile, look, sides = 20) {
        const ring = ([r, h], a) => [x + Math.cos(a) * r, y + h, z - Math.sin(a) * r];
        for (let j = 0; j + 1 < profile.length; j++) {
            const [lo, hi] = [profile[j], profile[j + 1]];
            const slope = unit([hi[1] - lo[1], lo[0] - hi[0], 0]);
            for (let i = 0; i < sides; i++) {
                const a = i / sides * 2 * Math.PI, b = (i + 1) / sides * 2 * Math.PI;
                const na = [Math.cos(a) * slope[0], slope[1], -Math.sin(a) * slope[0]];
                const nb = [Math.cos(b) * slope[0], slope[1], -Math.sin(b) * slope[0]];
                this.quad([ring(lo, a), ring(lo, b), ring(hi, b), ring(hi, a)], { ...look, normals: [na, nb, nb, na] });
            }
        }
    }
}

function addShell(m) {
    const { left, right, front, back, height } = ROOM;
    const w = right - left, d = back - front;
    const wall = { cell: 'wallpaper' };
    m.tiled([left, 0, back], [w, 0, 0], [0, 0, -d], 3, 3, { cell: 'carpet' });
    m.tiled([left, height, front], [w, 0, 0], [0, 0, d], 1, 1, { color: '#b9bcc6' });
    m.tiled([left, 0, front], [w, 0, 0], [0, height, 0], 4, 2, wall);
    m.tiled([left, 0, back], [0, 0, -d], [0, height, 0], 4, 2, wall);
    m.tiled([right, 0, front], [0, 0, d], [0, height, 0], 4, 2, wall);
    // The wall behind you, around the doorway
    m.tiled([right, 0, back], [DOOR.right - right, 0, 0], [0, height, 0], 2, 2, wall);
    m.tiled([DOOR.left, 0, back], [left - DOOR.left, 0, 0], [0, height, 0], 2, 2, wall);
    m.quad([[DOOR.right, DOOR.height, back], [DOOR.left, DOOR.height, back], [DOOR.left, height, back], [DOOR.right, height, back]], wall);

    const trim = { color: '#e6e1d6' };
    m.box(DOOR.left - 0.04, 0, back - 0.01, 0.08, DOOR.height + 0.08, 0.03, trim);
    m.box(DOOR.right + 0.04, 0, back - 0.01, 0.08, DOOR.height + 0.08, 0.03, trim);
    m.box(0, DOOR.height, back - 0.01, 0.8, 0.08, 0.03, trim);
    m.box(0, 0, front + 0.01, w, 0.09, 0.02, trim);
    m.box(left + 0.01, 0, (front + back) / 2, 0.02, 0.09, d, trim);
    m.box(right - 0.01, 0, (front + back) / 2, 0.02, 0.09, d, trim);

    // Window
    const x = right - 0.015, z0 = -0.65, z1 = 0.35, y0 = 0.95, y1 = 1.95;
    m.quad([[x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0]], { cell: 'night', glow: 0.9 });
    for (const z of [z0, (z0 + z1) / 2, z1]) m.box(x - 0.01, y0 - 0.03, z, 0.04, 1.06, 0.04, trim);
    for (const y of [y0 - 0.03, 1.43, y1 - 0.01]) m.box(x - 0.01, y, -0.15, 0.04, 0.04, 1.04, trim);
    m.box(x - 0.05, y0 - 0.05, -0.15, 0.13, 0.025, 1.14, trim);
    for (const z of [z0 - 0.13, z1 + 0.13]) m.box(x - 0.04, 0.75, z, 0.05, 1.35, 0.24, { color: '#7a3550' });

    // Glow-in-the-dark stars
    let n = 7;
    const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 46; i++) {
        const cx = left + 0.2 + rnd() * (w - 0.4), cz = front + 0.2 + rnd() * (d - 0.4), r = 0.016 + rnd() * 0.02, a = rnd() * 6;
        for (let k = 0; k < 2; k++) {
            const p = (q, s) => [cx + Math.cos(a + q + k * 1.571) * r * s, height - 0.004, cz + Math.sin(a + q + k * 1.571) * r * s];
            m.quad([p(0, 1), p(1.571, 0.3), p(3.142, 1), p(4.712, 0.3)], { color: '#b8ff9a', glow: 0.55 });
        }
    }
}

function addDesk(m) {
    const wood = { cell: 'wood' };
    m.box(0, DESK - 0.03, -0.825, 1.7, 0.03, 0.89, wood);
    for (const x of [-0.83, 0.83]) m.box(x, 0, -0.84, 0.03, DESK - 0.03, 0.8, wood);
    m.box(0, 0.35, -1.25, 1.64, 0.36, 0.02, wood);

    // Monitor: a frame around the glass, a case that tapers behind it, and a foot
    const beige = { color: '#d3ccb6' };
    const { x, y, w, h } = SCREEN;
    const W = 0.35, bottom = y - h / 2 - 0.065, top = y + h / 2 + 0.035, fz = -0.622, fd = 0.044;
    const side = (W - w) / 2;
    m.box(x - w / 2 - side / 2, bottom, fz, side, top - bottom, fd, beige);
    m.box(x + w / 2 + side / 2, bottom, fz, side, top - bottom, fd, beige);
    m.box(x, bottom, fz, w, 0.065, fd, beige);
    m.box(x, y + h / 2, fz, w, 0.035, fd, beige);
    m.box(x, bottom + 0.01, -0.70, W - 0.02, top - bottom - 0.02, 0.114, { ...beige, front: { color: '#050505' } });
    const F = [[-0.16, bottom + 0.015], [0.16, bottom + 0.015], [0.16, top - 0.015], [-0.16, top - 0.015]];
    const front = F.map(([px, py]) => [px, py, -0.757]);
    const back = F.map(([px, py]) => [px * 0.6, y + (py - y) * 0.6, -0.95]);
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; m.quad([front[j], front[i], back[i], back[j]], beige); }
    m.quad([back[1], back[0], back[3], back[2]], beige);
    m.lathe(0, DESK, -0.73, [[0.12, 0], [0.12, 0.015], [0.05, 0.02], [0.05, bottom - DESK + 0.01]], beige);
    m.box(0.13, bottom + 0.022, fz + fd / 2, 0.012, 0.006, 0.004, { color: '#4cff6a', glow: 2 });
    for (let i = 0; i < 4; i++) m.box(-0.12 + i * 0.028, bottom + 0.018, fz + fd / 2, 0.016, 0.014, 0.008, { color: '#a49c85' });

    // The 486
    const tx = 0.44, tz = -0.95, face = -0.74;
    m.box(tx, DESK, tz, 0.18, 0.4, 0.42, { ...beige, front: { color: '#ffffff', cell: 'tower' } });
    const led = (px, py, lw, lh, look) => { // in the tower texture's units, from its top left
        const l = tx - 0.09 + px / 1000, t = DESK + 0.4 - py / 1000, z = face + 0.001;
        m.quad([[l, t - lh / 1000, z], [l + lw / 1000, t - lh / 1000, z], [l + lw / 1000, t, z], [l, t, z]], look);
    };
    led(24, 178, 50, 30, { cell: 'digits', uv: [0, 0.5, 1, 1], glow: 1.6 });
    led(86, 184, 5, 5, { color: '#ffd23c', glow: 2 });
    led(100, 234, 6, 6, { color: '#4cff6a', glow: 2 });
    led(100, 246, 6, 6, { color: '#ff5030', glow: 1.4 });

    // Keyboard, mouse, speakers
    m.box(-0.03, DESK, -0.475, 0.44, 0.022, 0.15, { ...beige, top: { color: '#ffffff', cell: 'keyboard' } });
    m.box(0.36, DESK, -0.49, 0.22, 0.004, 0.19, { color: '#6a35c9' });
    m.box(0.35, DESK + 0.004, -0.48, 0.058, 0.028, 0.095, { ...beige, turn: 0.2 });
    m.box(0.337, DESK + 0.032, -0.505, 0.024, 0.002, 0.035, { color: '#b9b19a', turn: 0.2 });
    for (const sx of [-0.26, 0.27]) {
        m.box(sx, DESK, -0.72, 0.085, 0.17, 0.09, beige);
        m.box(sx, DESK + 0.03, -0.673, 0.065, 0.12, 0.004, { color: '#57523f' });
    }

    // Floppies, a drink and homework
    ['#22252d', '#2c4f9e', '#22252d', '#a8323a', '#22252d'].forEach((color, i) => {
        m.box(-0.47 + i * 0.004, DESK + i * 0.0036, -0.56, 0.09, 0.0033, 0.094, { color, turn: i * 0.35 });
    });
    m.box(-0.468, DESK + 0.018, -0.545, 0.06, 0.0006, 0.035, { color: '#f4f1e6', turn: 1.4 });
    m.lathe(-0.62, DESK, -0.7, [[0.026, 0], [0.033, 0.006], [0.033, 0.112], [0.027, 0.12], [0, 0.12]], { color: '#c2182b' });
    m.box(-0.62, DESK, -0.98, 0.21, 0.03, 0.28, { color: '#39836f', turn: 0.15 });
    m.box(-0.61, DESK + 0.03, -0.97, 0.2, 0.024, 0.27, { color: '#c98a2b', turn: -0.1 });

    const poster = (cell, px, py, pw, ph) => m.quad(
        [[px, py, ROOM.front + 0.004], [px + pw, py, ROOM.front + 0.004], [px + pw, py + ph, ROOM.front + 0.004], [px, py + ph, ROOM.front + 0.004]], { cell });
    poster('space', -1.05, 1.25, 0.62, 0.87);
    poster('dudes', 0.75, 1.2, 0.62, 0.87);
}

function addFurniture(m) {
    const wood = { cell: 'wood' };

    // Bed, along the left wall
    m.box(-1.42, 0.12, 1.08, 0.94, 0.18, 1.98, wood);
    m.box(-1.42, 0.3, 1.08, 0.9, 0.17, 1.94, { color: '#dcdce4' });
    m.box(-1.415, 0.34, 0.86, 0.96, 0.17, 1.5, { cell: 'bedding' });
    m.box(-1.42, 0.47, 1.83, 0.6, 0.1, 0.34, { color: '#e9ebf4', turn: 0.08 });
    m.box(-1.42, 0, 2.07, 0.98, 0.95, 0.04, wood);
    m.quad([[-1.895, 1.2, 1.35], [-1.895, 1.2, 0.73], [-1.895, 2.07, 0.73], [-1.895, 2.07, 1.35]], { cell: 'dudes' });

    // Nightstand with a lava lamp and an alarm clock
    m.box(-1.64, 0, -0.18, 0.42, 0.52, 0.4, wood);
    m.box(-1.42, 0.3, -0.18, 0.012, 0.15, 0.34, { color: '#b98a58' });
    m.lathe(LAVA.x, 0.52, LAVA.z, [[0.055, 0], [0.032, 0.075], [0.045, 0.1]], { color: '#b9b9c2' });
    m.lathe(LAVA.x, 0.62, LAVA.z, [[0.045, 0], [0.052, 0.05], [0.028, 0.2]], { color: '#ff4a1c', glow: 1.3 });
    m.lathe(LAVA.x, 0.82, LAVA.z, [[0.03, 0], [0.018, 0.05], [0, 0.05]], { color: '#b9b9c2' });
    m.box(-1.55, 0.52, -0.08, 0.17, 0.075, 0.09, { color: '#1d1a18', turn: 1.1, front: { color: '#ffffff', cell: 'digits', uv: [0, 0, 1, 0.5], glow: 1.4 } });

    // Bookshelf, along the right wall, with a boombox on top
    const sx = 1.74, sz = 1.35;
    m.box(1.885, 0, sz, 0.02, 1.25, 0.9, wood);
    for (const z of [0.9, 1.8]) m.box(sx, 0, z, 0.3, 1.25, 0.025, wood);
    for (const y of [0.04, 0.44, 0.84, 1.23]) m.box(sx, y, sz, 0.3, 0.025, 0.9, wood);
    [0.065, 0.465, 0.865].forEach((y, i) => {
        m.box(1.77, y, sz, 0.2, 0.31, 0.86, { color: '#2a1c10', left: { color: '#ffffff', cell: 'books', uv: i % 2 ? [1, 0, 0, 1] : [0, 0, 1, 1] } });
    });
    m.box(1.74, 1.255, 1.3, 0.16, 0.22, 0.44, { color: '#26262b', left: { color: '#ffffff', cell: 'boombox' } });

    m.lathe(1.2, 0, 0.95, [[0.3, 0], [0.42, 0.1], [0.4, 0.24], [0.27, 0.4], [0.1, 0.48], [0, 0.49]], { color: '#c2182b' }, 28);
    m.box(-0.2, 0, 0.95, 1.1, 0.008, 0.75, { color: '#39836f' });
}

// Level 0, or enough of it to see from the doorway
function addBackrooms(m) {
    const z0 = DOOR.z + 0.1, z1 = 9, x0 = -2.4, x1 = 2.4, top = 2.4;
    const wall = { cell: 'yellow', glow: 0.75 };
    m.tiled([x0, 0, z1], [x1 - x0, 0, 0], [0, 0, z0 - z1], 5, 7, { cell: 'damp', glow: 0.6 });
    m.tiled([x0, top, z0], [x1 - x0, 0, 0], [0, 0, z1 - z0], 1, 1, { color: '#cfc48e', glow: 0.6 });
    m.tiled([x0, 0, z1], [0, 0, z0 - z1], [0, top, 0], 7, 2, wall);
    m.tiled([x1, 0, z0], [0, 0, z1 - z0], [0, top, 0], 7, 2, wall);
    m.tiled([x1, 0, z1], [x0 - x1, 0, 0], [0, top, 0], 5, 2, { ...wall, glow: 0.5 });
    m.box(-1.5, 0, 5.2, 1.8, top, 0.3, wall);
    m.box(1.6, 0, 7, 1.6, top, 0.3, { ...wall, glow: 0.6 });
    for (const z of [3.2, 5, 6.8, 8.5]) for (const x of [-1.2, 1.2]) {
        m.box(x, top - 0.02, z, 0.6, 0.015, 1.1, { color: '#fffbe0', glow: 1.6 });
    }
    // Through the thickness of the wall
    const jamb = { color: '#e6e1d6', glow: 0.1 };
    const { left: l, right: r, height: h, z } = DOOR;
    m.quad([[l, 0, z0], [l, 0, z], [l, h, z], [l, h, z0]], jamb);
    m.quad([[r, 0, z], [r, 0, z0], [r, h, z0], [r, h, z]], jamb);
    m.quad([[l, h, z], [r, h, z], [r, h, z0], [l, h, z0]], jamb);
    m.quad([[l, 0, z0], [r, 0, z0], [r, 0, z], [l, 0, z]], { cell: 'damp', glow: 0.5 });
}

// Swings on its left edge, so x runs from the hinge. Hung clear of the floor:
// the light under it is the Backrooms.
function addDoor(m) {
    const w = DOOR.right - DOOR.left;
    m.box(w / 2, 0.014, 0.02, w - 0.004, DOOR.height - 0.016, 0.036, {
        color: '#d9d2c4', back: { color: '#ffffff', cell: 'door' }, front: { color: '#d9d2c4', glow: 0.3 },
    });
    m.lathe(w - 0.07, 0.96, -0.045, [[0.014, 0], [0.03, 0.015], [0.03, 0.04], [0.014, 0.055], [0, 0.055]], { color: '#c9a24a' });
    m.box(w - 0.07, 0.975, -0.015, 0.018, 0.025, 0.04, { color: '#c9a24a' });
}

// Bulges towards you like a picture tube. Its uvs are the whole Doom picture.
function addScreen(m) {
    const nx = 16, ny = 12, { x, y, z, w, h } = SCREEN;
    const bulge = (s, t) => 0.012 * (1 - (2 * s - 1) ** 2 * 0.6 - (2 * t - 1) ** 2 * 0.4);
    const at = (i, j) => {
        const s = i / nx, t = j / ny;
        return [x + (s - 0.5) * w, y + (t - 0.5) * h, z + bulge(s, t), 0, 0, 1, 1, 1, 1, 1, s, 1 - t];
    };
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
        m.data.push(...[at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j), at(i + 1, j + 1), at(i, j + 1)].flat());
    }
}

const LAVA = { x: -1.72, y: 0.72, z: -0.26 };

// Where the light comes from. The monitor's colour follows the game, and the
// Backrooms' share grows as the door opens.
export const LIGHTS = {
    monitor: [SCREEN.x, SCREEN.y, SCREEN.z + 0.02],
    window: [1.2, 1.6, -0.15],
    lava: [LAVA.x, LAVA.y, LAVA.z],
    door: [0.1, 1.5, DOOR.z + 1.1],
};

// One vertex buffer, and which part of it is what: { room: [first, count], ... }
export function buildMeshes() {
    const parts = {
        room: m => { addShell(m); addDesk(m); addFurniture(m); addBackrooms(m); },
        door: addDoor,
        screen: addScreen,
        controller: m => {
            m.box(0, -0.015, 0.02, 0.034, 0.03, 0.12, { color: '#d3ccb6' });
            m.box(0, 0.015, -0.015, 0.012, 0.005, 0.012, { color: '#c2182b' });
        },
        ray: m => m.box(0, -0.0015, -1.5, 0.003, 0.003, 3, { color: '#ffe14a', glow: 0.8 }),
    };
    const mesh = new Mesh(), ranges = {};
    for (const [name, build] of Object.entries(parts)) {
        const first = mesh.data.length / FLOATS;
        build(mesh);
        ranges[name] = [first, mesh.data.length / FLOATS - first];
    }
    return { vertices: new Float32Array(mesh.data), ranges };
}
