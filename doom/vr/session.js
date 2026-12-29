// Doom in VR: the running game, on a monitor in a bedroom in 1996.
//
// This does not start another Doom. main.js hands over the one that is already
// running (see offerVR's host), this file calls its main loop from the headset's
// frames, and hands it back when the session ends.

import { SEAT, SCREEN, DOOR, LIGHTS, STRIDE, paintAtlas, buildMeshes } from './room.js';

const TIC_MS = 1000 / 35;

const KEY = {
    left: 0xac, up: 0xad, right: 0xae, down: 0xaf,
    strafeLeft: 0x2c, strafeRight: 0x2e, // , and .
    fire: 0x9d, use: 0x20, run: 0xb6, enter: 0x0d, escape: 0x1b, map: 0x09, yes: 0x79,
};
// get_ready_weapon()'s numbering, in key order. The chainsaw shares the fist's key.
const WEAPON_KEYS = [0, 1, 2, 3, 4, 5, 6].map(weapon => ({ weapon, key: 0x31 + weapon }));

// xr-standard gamepad layout
const TRIGGER = 0, GRIP = 1, STICK = 3, LOWER = 4, UPPER = 5; // LOWER: A or X, UPPER: B or Y

// ── Matrices, column-major ────────────────────────────────────────────────

const IDENTITY = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);

function multiply(a, b) {
    const out = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) {
        out[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    }
    return out;
}

// Turned by angle around the y axis, then moved to x, y, z
function placed(angle, x, y, z) {
    const c = Math.cos(angle), s = Math.sin(angle);
    return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, x, y, z, 1]);
}

// Inverse of a rotation and a translation
function inverse(m) {
    const t = (r) => -(m[r * 4] * m[12] + m[r * 4 + 1] * m[13] + m[r * 4 + 2] * m[14]);
    return new Float32Array([m[0], m[4], m[8], 0, m[1], m[5], m[9], 0, m[2], m[6], m[10], 0, t(0), t(1), t(2), 1]);
}

const positionOf = (m) => ({ x: m[12], y: m[13], z: m[14] });
const forwardOf = (m) => ({ x: -m[8], y: -m[9], z: -m[10] });
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// ── Drawing ───────────────────────────────────────────────────────────────

const VERTEX_SHADER = `#version 300 es
layout(location=0) in vec3 position;
layout(location=1) in vec3 normal;
layout(location=2) in vec3 color;
layout(location=3) in float glow;
layout(location=4) in vec2 uv;
uniform mat4 viewProjection, model;
out vec3 vPosition, vNormal, vColor;
out float vGlow;
out vec2 vUv;
void main() {
    vec4 p = model * vec4(position, 1.0);
    vPosition = p.xyz;
    vNormal = mat3(model) * normal;
    vColor = color;
    vGlow = glow;
    vUv = uv;
    gl_Position = viewProjection * p;
}`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;
in vec3 vPosition, vNormal, vColor;
in float vGlow;
in vec2 vUv;
uniform sampler2D atlas, doom;
uniform bool isScreen;
uniform float highlight;
uniform vec3 lightAt[4], lightColor[4]; // the first is the monitor
uniform vec4 fade;                      // to rgb, by a
out vec4 result;
void main() {
    vec3 c;
    if (isScreen) {
        vec2 edge = smoothstep(vec2(0.0), vec2(0.02), vUv) * smoothstep(vec2(0.0), vec2(0.02), 1.0 - vUv);
        c = texture(doom, vUv).rgb * edge.x * edge.y + vec3(0.012);
    } else {
        vec3 albedo = pow(texture(atlas, vUv).rgb, vec3(2.2)) * vColor;
        vec3 n = normalize(vNormal);
        vec3 light = vec3(0.012, 0.016, 0.03) * (1.2 + n.y * 0.5) + vGlow + highlight;
        for (int i = 0; i < 4; i++) {
            vec3 to = lightAt[i] - vPosition;
            float d2 = dot(to, to);
            to /= sqrt(d2);
            float facing = max(dot(n, to), 0.0);
            if (i == 0) facing *= max(-to.z, 0.0); // a screen only shines forwards
            light += lightColor[i] * facing / (d2 + 0.05);
        }
        c = pow(albedo * light, vec3(1.0 / 2.2));
    }
    result = vec4(mix(c, fade.rgb, fade.a), 1.0);
}`;

class Renderer {
    constructor(gl, width, height) {
        this.gl = gl;
        this.size = [width, height];
        const program = this.program = gl.createProgram();
        for (const [type, source] of [[gl.VERTEX_SHADER, VERTEX_SHADER], [gl.FRAGMENT_SHADER, FRAGMENT_SHADER]]) {
            const shader = gl.createShader(type);
            gl.shaderSource(shader, source);
            gl.compileShader(shader);
            if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(shader));
            gl.attachShader(program, shader);
        }
        gl.linkProgram(program);
        if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
        this.uniform = Object.fromEntries(
            ['viewProjection', 'model', 'atlas', 'doom', 'isScreen', 'highlight', 'lightAt', 'lightColor', 'fade']
                .map(name => [name, gl.getUniformLocation(program, name)]));

        const { vertices, ranges } = buildMeshes();
        this.ranges = ranges;
        this.vao = gl.createVertexArray();
        gl.bindVertexArray(this.vao);
        gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
        gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW);
        let offset = 0;
        [3, 3, 3, 1, 2].forEach((size, i) => {
            gl.enableVertexAttribArray(i);
            gl.vertexAttribPointer(i, size, gl.FLOAT, false, STRIDE, offset);
            offset += size * 4;
        });

        const texture = (unit) => {
            gl.activeTexture(gl.TEXTURE0 + unit);
            gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
            gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        };
        texture(0);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, paintAtlas());
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3); // smaller, and the cells would mix
        gl.generateMipmap(gl.TEXTURE_2D);
        texture(1);
        gl.texStorage2D(gl.TEXTURE_2D, Math.floor(Math.log2(Math.max(width, height))) + 1, gl.RGBA8, width, height);

        this.glow = [0, 0, 0]; // average colour of the picture
    }

    // The next picture for the monitor, as RGBA bytes
    showPicture(bytes) {
        const { gl, size: [width, height], glow } = this;
        gl.activeTexture(gl.TEXTURE1);
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, bytes);
        gl.generateMipmap(gl.TEXTURE_2D);

        const sum = [0, 0, 0], step = 4 * 499; // a prime number of pixels, so as not to follow a column
        let n = 0;
        for (let i = 0; i < bytes.length; i += step, n++) for (let k = 0; k < 3; k++) sum[k] += (bytes[i + k] / 255) ** 2.2;
        for (let k = 0; k < 3; k++) glow[k] += (sum[k] / n - glow[k]) * 0.35; // phosphor and eyes both lag
    }

    begin(layer, { doorOpen, fade, time }) {
        const { gl, uniform, glow } = this;
        gl.bindFramebuffer(gl.FRAMEBUFFER, layer.framebuffer);
        gl.enable(gl.DEPTH_TEST);
        gl.clearColor(0, 0, 0, 1);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.useProgram(this.program);
        gl.bindVertexArray(this.vao);
        gl.uniform1i(uniform.atlas, 0);
        gl.uniform1i(uniform.doom, 1);
        const lava = 0.05 + 0.008 * Math.sin(time / 900), hall = 0.03 + 1.6 * doorOpen;
        gl.uniform3fv(uniform.lightAt, [LIGHTS.monitor, LIGHTS.window, LIGHTS.lava, LIGHTS.door].flat());
        gl.uniform3fv(uniform.lightColor, [
            glow.map(v => 0.02 + v * 1.1),
            [0.07, 0.1, 0.2],
            [lava, lava * 0.28, lava * 0.08],
            [hall, hall * 0.85, hall * 0.4],
        ].flat());
        gl.uniform4fv(uniform.fade, fade);
    }

    look(viewport, projection, view) {
        this.gl.viewport(viewport.x, viewport.y, viewport.width, viewport.height);
        this.gl.uniformMatrix4fv(this.uniform.viewProjection, false, multiply(projection, view));
    }

    draw(part, model = IDENTITY, highlight = 0) {
        const { gl, uniform } = this;
        gl.uniformMatrix4fv(uniform.model, false, model);
        gl.uniform1i(uniform.isScreen, part === 'screen' ? 1 : 0);
        gl.uniform1f(uniform.highlight, highlight);
        gl.drawArrays(gl.TRIANGLES, ...this.ranges[part]);
    }
}

// ── The session ───────────────────────────────────────────────────────────

class Bedroom {
    constructor(host, session, gl, space) {
        Object.assign(this, { host, session, gl, space });
        this.renderer = new Renderer(gl, host.width, host.height);
        this.rig = IDENTITY;          // from the headset's space to the room's
        this.rigYaw = 0;
        this.seated = false;          // has the rig been put in the chair?
        this.playing = true;          // do the controllers play Doom, or walk the room?
        this.keys = new Set();        // Doom keys held down
        this.buttons = new Map();     // last state of buttons that act once
        this.weaponKey = null;
        this.melt = null;             // screen melt being played back
        this.drewThisTick = false;
        this.doorOpening = false;
        this.doorOpen = 0;            // 0 to 1
        this.leaving = 0;             // 0 to 1, once through the door
        this.left = false;            // went out of the door, not just out of VR
        this.time = 0;

        // The headset was recentred: sit down again, facing the new way
        space.addEventListener('reset', () => { this.seated = false; });
        session.addEventListener('select', (e) => this.onSelect(e));
        session.addEventListener('end', () => this.onEnd());
        host.drive(this);
        session.requestAnimationFrame(this.onXRFrame);
    }

    onEnd() {
        this.holdKeys(new Set());
        this.host.drive(null);
        this.gl.getExtension('WEBGL_lose_context')?.loseContext();
        if (this.left) document.dispatchEvent(new CustomEvent('doomBedroomDoor'));
        else document.getElementById('screen').focus();
    }

    onXRFrame = (time, frame) => {
        this.session.requestAnimationFrame(this.onXRFrame);
        const dt = this.time ? Math.min((time - this.time) / 1000, 0.1) : 0;
        this.time = time;

        const pose = frame.getViewerPose(this.space);
        if (pose) {
            if (!this.seated) this.sit(pose.transform.matrix);
            this.readControllers(frame, pose.transform.matrix, dt);
        } else {
            this.holdKeys(new Set());
        }
        this.runGame(time);
        this.moveDoor(dt);
        if (pose) this.draw(frame, pose);
    };

    // ── Doom ──

    runGame(time) {
        const { melt } = this;
        if (melt) {
            const due = Math.floor((time - melt.start) / TIC_MS);
            if (due < melt.frames.length) {
                if (due > melt.shown) this.renderer.showPicture(melt.frames[melt.shown = due]);
                return;
            }
            this.renderer.showPicture(melt.frames[melt.frames.length - 1]);
            this.host.returnTime(Math.min(melt.skipped, performance.now() - melt.began));
            this.melt = null;
        }
        this.drewThisTick = false;
        this.meltFrames = [];
        const skipped = this.host.tick();
        if (this.meltFrames.length) {
            this.melt = { frames: this.meltFrames, shown: -1, start: time, began: performance.now(), skipped };
        }
    }

    // Called by main.js during host.tick(). Doom draws once, unless the screen melts.
    onFrame(bytes) {
        if (this.drewThisTick) this.meltFrames.push(bytes.slice());
        else this.renderer.showPicture(bytes);
        this.drewThisTick = true;
    }

    holdKeys(wanted) {
        for (const key of this.keys) if (!wanted.has(key)) this.host.keyUp(key);
        for (const key of wanted) if (!this.keys.has(key)) this.host.keyDown(key);
        this.keys = wanted;
    }

    nextWeaponKey() {
        const { exports } = this.host;
        const ready = exports.get_ready_weapon();
        const owned = WEAPON_KEYS.filter(({ weapon }) => exports.get_weapon(weapon) === 1);
        return (owned.find(({ weapon }) => weapon > ready) ?? owned[0])?.key ?? null;
    }

    // ── You ──

    // Put the room around you so that you are in the chair, facing the monitor
    sit(head) {
        const forward = forwardOf(head);
        this.placeRig(Math.atan2(forward.x, -forward.z), head, SEAT);
        this.seated = true;
    }

    // Turn the rig to yaw, with your head at a point in the room
    placeRig(yaw, head, at) {
        const p = positionOf(multiply(placed(yaw, 0, 0, 0), head));
        this.rigYaw = yaw;
        this.rig = placed(yaw, at.x - p.x, at.y - p.y, at.z - p.z);
    }

    pressedOnce(id, isPressed) {
        const was = this.buttons.get(id);
        this.buttons.set(id, isPressed);
        return isPressed && !was;
    }

    readControllers(frame, head, dt) {
        const at = positionOf(multiply(this.rig, head));
        const facing = forwardOf(multiply(this.rig, head));

        // Doom gets the controllers while you are at the desk and looking its way
        const toScreen = { x: SCREEN.x - at.x, z: SCREEN.z - at.z };
        const aim = (facing.x * toScreen.x + facing.z * toScreen.z)
            / ((Math.hypot(facing.x, facing.z) * Math.hypot(toScreen.x, toScreen.z)) || 1);
        const atDesk = Math.hypot(at.x - SEAT.x, at.z - SEAT.z) < 0.9;
        this.playing = atDesk && aim > (this.playing ? 0.2 : 0.45) && !this.leaving;

        const pads = {};
        for (const { handedness, gamepad } of this.session.inputSources) if (gamepad) pads[handedness] = gamepad;
        const held = (hand, button) => pads[hand]?.buttons[button]?.pressed ?? false;
        const stick = (hand) => ({ x: pads[hand]?.axes[2] ?? 0, y: pads[hand]?.axes[3] ?? 0 });
        const left = stick('left'), right = stick('right');

        const keys = new Set();
        const nextWeapon = this.pressedOnce('weapon', held('right', GRIP));
        if (this.playing) {
            const map = (on, ...codes) => { if (on) codes.forEach(code => keys.add(code)); };
            map(left.y < -0.4, KEY.up);
            map(left.y > 0.4, KEY.down);
            map(left.x < -0.4, KEY.strafeLeft);
            map(left.x > 0.4, KEY.strafeRight);
            map(right.x < -0.4, KEY.left);
            map(right.x > 0.4, KEY.right);
            map(held('right', TRIGGER), KEY.fire);
            map(held('left', TRIGGER), KEY.run);
            // Enter first: it picks the menu item, and then space means nothing to the menu
            map(held('right', LOWER), KEY.enter, KEY.use);
            map(held('right', UPPER), KEY.escape);
            map(held('left', LOWER), KEY.map);
            map(held('left', UPPER), KEY.yes);
            if (nextWeapon) this.weaponKey = this.nextWeaponKey();
            map(held('right', GRIP) && this.weaponKey, this.weaponKey);
        }
        this.holdKeys(keys);
        if (this.leaving) return;

        if (this.pressedOnce('sit', held('left', STICK))) { this.sit(head); return; }
        // For chairs that don't swivel
        if (this.pressedOnce('swivel', held('left', GRIP))) { this.placeRig(this.rigYaw + Math.PI, head, at); return; }
        const snap = this.pressedOnce('snap', Math.abs(right.x) > 0.6);
        if (!this.playing) {
            if (snap) this.placeRig(this.rigYaw - Math.sign(right.x) * Math.PI / 4, head, at);
            else if (Math.hypot(left.x, left.y) > 0.2) this.walk(head, at, facing, left, dt);
        }
        if (at.z > DOOR.z + 0.15 && this.doorOpen > 0.5) this.leave();
    }

    walk(head, at, facing, stick, dt) {
        const flat = Math.hypot(facing.x, facing.z) || 1;
        const fx = facing.x / flat, fz = facing.z / flat, speed = 1.3 * dt;
        let x = at.x + (-fx * stick.y - fz * stick.x) * speed;
        let z = at.z + (-fz * stick.y + fx * stick.x) * speed;
        const inDoorway = this.doorOpen > 0.8 && Math.abs(x) < DOOR.right - 0.1;
        z = clamp(z, -0.25, inDoorway ? DOOR.z + 1 : DOOR.z - 0.3);
        x = z > DOOR.z - 0.3 ? clamp(x, DOOR.left + 0.12, DOOR.right - 0.12) : clamp(x, z > 0 ? -0.75 : -1.2, 1.4);
        this.placeRig(this.rigYaw, head, { x, y: at.y, z });
    }

    // ── The door ──

    pointsAtDoor(ray) {
        const from = positionOf(ray), to = forwardOf(ray);
        if (to.z <= 0) return false;
        const t = (DOOR.z - from.z) / to.z, x = from.x + to.x * t, y = from.y + to.y * t;
        return t > 0 && x > DOOR.left && x < DOOR.right && y > 0 && y < DOOR.height;
    }

    // Any trigger or pinch, so this works with bare hands too
    onSelect({ frame, inputSource }) {
        const ray = frame.getPose(inputSource.targetRaySpace, this.space);
        if (this.playing || !ray || !this.pointsAtDoor(multiply(this.rig, ray.transform.matrix))) return;
        if (this.doorOpen > 0.8) this.leave();
        else this.doorOpening = true;
    }

    leave() {
        if (!this.leaving) this.leaving = 0.001;
    }

    moveDoor(dt) {
        if (this.doorOpening) this.doorOpen = Math.min(1, this.doorOpen + dt / 1.4);
        if (!this.leaving || this.left) return;
        this.leaving = Math.min(1, this.leaving + dt / 0.9);
        if (this.leaving === 1) {
            this.left = true;
            this.session.end();
        }
    }

    // ── Drawing ──

    draw(frame, pose) {
        const { renderer, session, space, rig } = this;
        const layer = session.renderState.baseLayer;
        const swing = this.doorOpen * this.doorOpen * (3 - 2 * this.doorOpen);

        const controllers = [], rays = [];
        for (const { gripSpace, targetRaySpace } of session.inputSources) {
            const grip = gripSpace && frame.getPose(gripSpace, space);
            if (grip) controllers.push(multiply(rig, grip.transform.matrix));
            const ray = !this.playing && frame.getPose(targetRaySpace, space);
            if (ray) rays.push(multiply(rig, ray.transform.matrix));
        }
        const doorLit = rays.some(ray => this.pointsAtDoor(ray)) ? 0.12 : 0;
        const door = placed(-swing * 1.75, DOOR.left, 0, DOOR.z);

        renderer.begin(layer, { doorOpen: swing, fade: [0.86, 0.79, 0.48, this.leaving], time: this.time });
        const toRig = inverse(rig);
        for (const view of pose.views) {
            renderer.look(layer.getViewport(view), view.projectionMatrix, multiply(view.transform.inverse.matrix, toRig));
            renderer.draw('room');
            renderer.draw('screen');
            renderer.draw('door', door, doorLit);
            controllers.forEach(m => renderer.draw('controller', m));
            rays.forEach(m => renderer.draw('ray', m));
        }
    }
}

async function enterVR(host) {
    // First, while the click still counts as permission
    const session = await navigator.xr.requestSession('immersive-vr');
    try {
        const gl = document.createElement('canvas').getContext('webgl2', { xrCompatible: true });
        if (!gl) throw new Error('WebGL 2 is unavailable');
        await gl.makeXRCompatible();
        await session.updateRenderState({ baseLayer: new XRWebGLLayer(session, gl), depthNear: 0.05, depthFar: 30 });
        // 'local' starts at your head. Sitting down fixes the height, so the real floor doesn't matter.
        new Bedroom(host, session, gl, await session.requestReferenceSpace('local'));
    } catch (err) {
        session.end();
        throw err;
    }
}

export function offerVR(host) {
    const button = document.getElementById('enterVR');
    document.getElementById('vrBox').hidden = false;
    button.addEventListener('click', async () => {
        button.disabled = true;
        try {
            await enterVR(host);
        } catch (err) {
            console.error('[doom] could not enter VR:', err);
        }
        button.disabled = false;
    });
}
