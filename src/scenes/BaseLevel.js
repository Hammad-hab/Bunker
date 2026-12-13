import Phaser from "phaser";
import { settings } from "../settings";

const FLIP_X = 1;
const FLIP_Y = 2;

// Draw order: parallax < background tiles < everything else (blocks, player, enemies)
const PARALLAX_DEPTH = -1000;
const BACKGROUND_DEPTH = -100;

// Maps LDtk enum value ids (set via "Enum tags" on a tileset) to tile behaviour.
// Anything without a tag is "decor" (no collision). Compared case-insensitively.
const DEFAULT_TILE_TYPES = {
    collidable: "solid",
    hazard: "hazard",
    spike: "hazard",
    decor: "decor",
    background: "background", // no collision, always behind blocks and player
    ignore: "ignore",
    explosive: "explosive", // no collision, blows up when shot (see explode)
    ladder: "ladder", // no collision, can be climbed (see buildLadders)
    spawn: "spawn", // marks where the player starts (not drawn)
    playerspawn: "spawn",
    player_spawn: "spawn",
    playerstart: "spawn",
};

// How strong explosives are, unless the level says otherwise. Damage is for the middle
// of the explosion, half as much at its edge.
const DEFAULT_BLAST = { radius: 72, zombies: 180, player: 40 };
const CHAIN_DELAY_MS = 120; // before an explosion sets off the explosives next to it

// Slope surface height at the tile's LEFT and RIGHT edge, as a fraction of the tile
// height measured from the top (0 = top edge, 1 = bottom edge). Keys are LDtk enum
// value ids (lowercase). Other shapes can be set per tile with tileset custom data,
// e.g. "slope 1 0.5" (see buildTilesetInfo).
const DEFAULT_SLOPES = {
    slopeup: [1, 0], //   "/"  rises to the right
    slopedown: [0, 1], // "\"  rises to the left
};

export class BaseLevel extends Phaser.Scene {
    /**
     * config:
     *   mapUrl          URL of the .ldtk file (required)
     *   levelId         LDtk level identifier, e.g. "Level_0" (default: first level)
     *   tilesetUrl      (relPath, tilesetDef) => url. Default: relPath resolved against mapUrl
     *   tileTypes       override of enum-tag -> type map
     *   decorLayers     layer identifiers whose tiles are always decor (no collision)
     *   backgroundLayers  layer identifiers drawn entirely as background (default: "Background")
     *   slopeShapes     override of enum-tag -> [leftY, rightY] slope map
     *   gravityTiles, boundsCollision as before
     */
    constructor(key, config = {}) {
        super(key);
        this.levelKey = key;
        this.mapUrl = config.mapUrl;
        this.levelId = config.levelId ?? null;
        this.tilesetUrl =
            config.tilesetUrl ??
            ((relPath) =>
                new URL(
                    relPath,
                    new URL(this.mapUrl, window.location.href),
                ).href);
        this.tileTypes = config.tileTypes ?? DEFAULT_TILE_TYPES;
        this.decorLayers = new Set(config.decorLayers ?? []);
        this.backgroundLayers = new Set(
            config.backgroundLayers ?? ["Background"],
        );
        this.slopeShapes = config.slopeShapes ?? DEFAULT_SLOPES;
        this.blast = { ...DEFAULT_BLAST, ...config.blast };
        this.explosives = []; // { tiles, bounds }, filled by buildExplosives()
        this.ladders = []; // { x, left, right, top, bottom }, filled by buildLadders()
        this.slopes = new Map(); // "col,row" -> { left, right }
        this.slopeBodies = new Set(); // game objects that walk on slopes
        this.maxSlopeRatio = 1; // steepest slope used (rise per unit of width)
        this.mapScale = 1; // Enemy and Parallax read this
        this.gravityTiles = config.gravityTiles ?? 35;
        this.boundsCollision = config.boundsCollision ?? [
            true,
            true,
            true,
            false,
        ];
    }

    preload() {
        this.load.json(this.mapCacheKey, this.mapUrl);

        // Tilesets are only known once the project JSON is parsed,
        // so queue their images as soon as it arrives.
        this.load.once(`filecomplete-json-${this.mapCacheKey}`, () => {
            const project = this.cache.json.get(this.mapCacheKey);
            for (const ts of project?.defs?.tilesets ?? []) {
                if (!ts.relPath) continue; // embedded/internal atlas not supported
                // Loaded as a plain image; frames are cut per tile from LDtk's
                // own `src` pixel coords (see tileFrame), so atlases whose size
                // isn't a multiple of the grid still work.
                this.load.image(
                    this.tilesetKey(ts.uid),
                    this.tilesetUrl(ts.relPath, ts),
                );
            }
        });

        this.preloadExtra();
    }

    create() {
        this.loadLevel();
        this.onLevelLoaded();
    }

    update(time, delta) {
        this.resolveSlopes(); // after the physics step, before entities react
        this.updateLevel(time, delta);
    }

    preloadExtra() {}
    createBackground() {}
    onLevelLoaded() {}
    updateLevel(time, delta) {}
    onExplosion(x, y, blast) {} // hurt whatever is in range here

    get mapCacheKey() {
        return `level-data-${this.levelKey}`;
    }

    tilesetKey(uid) {
        return `tileset-${this.levelKey}-${uid}`; // every map numbers its tilesets from 1
    }

    // Returns a frame name for the tile's source rect, creating it on first use.
    tileFrame(texKey, src, size) {
        const name = `${src[0]},${src[1]}`;
        const tex = this.textures.get(texKey);
        if (!tex.has(name)) {
            const img = tex.getSourceImage();
            const w = Math.min(size, img.width - src[0]);
            const h = Math.min(size, img.height - src[1]);
            tex.add(name, 0, src[0], src[1], w, h);
        }
        return name;
    }

    // Override for custom rules. `tileId` is the index in the tileset grid.
    getTileType(tileId, tilesetInfo, layer) {
        // these work on any layer, including decor and background
        const tagged = tilesetInfo.typeById.get(tileId);
        if (tagged === "spawn" || tagged === "explosive") return tagged;
        if (this.backgroundLayers.has(layer.__identifier)) return "background";
        if (this.decorLayers.has(layer.__identifier)) return "decor";
        return tilesetInfo.typeById.get(tileId) ?? "decor";
    }

    loadLevel() {
        const project = this.cache.json.get(this.mapCacheKey);
        if (!project) {
            throw new Error(
                `[BaseLevel] Map "${this.mapUrl}" was not loaded for scene "${this.levelKey}"`,
            );
        }

        const level = this.levelId
            ? project.levels.find((l) => l.identifier === this.levelId)
            : project.levels[0];
        if (!level) {
            throw new Error(
                `[BaseLevel] Level "${this.levelId ?? "(first)"}" not found in "${this.mapUrl}"`,
            );
        }
        if (!level.layerInstances) {
            throw new Error(
                `[BaseLevel] Level "${level.identifier}" has no layer data. ` +
                    `"Save levels to separate files" is not supported; turn it off in LDtk, ` +
                    `or the level is simply empty.`,
            );
        }

        this.project = project;
        this.level = level;
        this.tilesetInfo = this.buildTilesetInfo(project);

        // World tile size comes from the first layer with solid tiles, so a finer-grid
        // layer (e.g. 16px trees or crates) doesn't change physics scale.
        const firstTileLayer = level.layerInstances.find((l) => {
            const info = this.tilesetInfo.get(l.__tilesetDefUid);
            return info && this.layerTiles(l).some((t) => this.getTileType(t.t, info, l) === "solid");
        });
        const grid = firstTileLayer?.__gridSize ?? project.defaultGridSize;
        this.tileW = grid;
        this.tileH = grid;
        this.mapW = level.pxWid;
        this.mapH = level.pxHei;

        this.createBackground();
        // Push whatever createBackground() added to the very back
        for (const obj of this.children.list.slice()) {
            obj.setDepth?.(PARALLAX_DEPTH + obj.depth);
        }
        this.setupPhysicsWorld();
        this.buildTiles(level);
        this.buildLadders();
        this.buildExplosives();
        this.collectEntities(level);
        this.computeSpawnColumn();

        if (!this.solids.getLength()) {
            console.warn(
                `[BaseLevel] "${level.identifier}" produced no solid tiles ` +
                    `(${level.layerInstances.length} layers, ` +
                    `${this.project.defs.tilesets.length} tilesets defined). ` +
                    `Are any tiles tagged "Collidable"? Without them, entities will fall.`,
            );
        }
    }

    buildTilesetInfo(project) {
        const info = new Map();
        for (const ts of project.defs.tilesets) {
            const typeById = new Map();
            const shapeById = new Map(); // slope tiles: tileId -> [leftY, rightY]
            for (const tag of ts.enumTags ?? []) {
                const key = tag.enumValueId.toLowerCase();
                const shape = this.slopeShapes[key];
                if (shape) {
                    for (const id of tag.tileIds) {
                        typeById.set(id, "slope");
                        shapeById.set(id, shape);
                    }
                    continue;
                }
                const type = this.tileTypes[key];
                if (!type) continue;
                for (const id of tag.tileIds) {
                    // "Collidable" never overrides a more specific tag (hazard, slope, etc.)
                    if (type === "solid" && typeById.has(id)) continue;
                    typeById.set(id, type);
                }
            }
            // Custom data on a tile, e.g. "slope 1 0.5" = left edge at the bottom,
            // right edge halfway up (a gentle slope).
            for (const cd of ts.customData ?? []) {
                // numbers may go outside 0..1 for slopes that leave the tile (steep ones)
                const m = /^\s*slope\s+(-?[\d.]+)\s+(-?[\d.]+)\s*$/i.exec(cd.data ?? "");
                if (!m) continue;
                typeById.set(cd.tileId, "slope");
                shapeById.set(cd.tileId, [Number(m[1]), Number(m[2])]);
            }
            info.set(ts.uid, { def: ts, typeById, shapeById });
        }
        return info;
    }

    layerTiles(layer) {
        // Tiles layers use gridTiles; IntGrid/Auto layers use autoLayerTiles
        return [...(layer.gridTiles ?? []), ...(layer.autoLayerTiles ?? [])];
    }

    setupPhysicsWorld() {
        const [l, r, u, d] = this.boundsCollision;
        this.physics.world.setBounds(0, 0, this.mapW, this.mapH);
        this.physics.world.setBoundsCollision(l, r, u, d);
        this.physics.world.gravity.y = this.tileH * this.gravityTiles;

        this.solids = this.physics.add.staticGroup();
        this.spikes = this.physics.add.staticGroup();
        this.ladderTops = this.physics.add.staticGroup();
        this.decor = this.add.group();
    }

    buildTiles(level) {
        this.columnTop = new Map();
        this.spawnTile = null;
        this.ladderTiles = []; // { x, y, size }, y is the top
        this.explosiveTiles = [];

        // LDtk lists layers top-most first, so draw in reverse
        const layers = [...level.layerInstances].reverse();

        layers.forEach((layer, depth) => {
            if (layer.__tilesetDefUid == null) return; // entity layer / plain IntGrid
            const info = this.tilesetInfo.get(layer.__tilesetDefUid);
            const texKey = this.tilesetKey(layer.__tilesetDefUid);
            if (!info || !this.textures.exists(texKey)) return;

            const offX = layer.__pxTotalOffsetX ?? layer.pxOffsetX ?? 0;
            const offY = layer.__pxTotalOffsetY ?? layer.pxOffsetY ?? 0;

            for (const t of this.layerTiles(layer)) {
                const tileId = t.t;
                const frame = this.tileFrame(texKey, t.src, layer.__gridSize);
                const x = t.px[0] + offX;
                const y = t.px[1] + offY + layer.__gridSize; // bottom edge, origin (0,1)
                const flipX = (t.f & FLIP_X) !== 0;
                const flipY = (t.f & FLIP_Y) !== 0;

                const type = this.getTileType(tileId, info, layer);
                if (type === "ignore") continue;
                if (type === "spawn") {
                    // the player's feet go at the bottom centre of this tile
                    this.spawnTile ??= { x: x + layer.__gridSize / 2, bottom: y };
                    continue;
                }

                const decorate = (img) =>
                    img
                        .setOrigin(0, 1)
                        .setFlip(flipX, flipY)
                        .setAlpha((t.a ?? 1) * (layer.__opacity ?? 1))
                        .setDepth(depth);

                if (type === "background") {
                    this.decor.add(
                        decorate(this.add.image(x, y, texKey, frame)).setDepth(
                            BACKGROUND_DEPTH + depth,
                        ),
                    );
                } else if (type === "decor") {
                    this.decor.add(
                        decorate(this.add.image(x, y, texKey, frame)),
                    );
                } else if (type === "explosive") {
                    const image = decorate(this.add.image(x, y, texKey, frame));
                    this.decor.add(image);
                    this.explosiveTiles.push({ image, layer, x, y, src: t.src });
                } else if (type === "ladder") {
                    this.decor.add(
                        decorate(this.add.image(x, y, texKey, frame)),
                    );
                    const size = layer.__gridSize;
                    this.ladderTiles.push({ x, y: y - size, size });
                } else if (type === "slope") {
                    // Drawn like decor; collision is handled in resolveSlopes()
                    this.decor.add(
                        decorate(this.add.image(x, y, texKey, frame)),
                    );
                    let [left, right] = info.shapeById.get(tileId);
                    if (flipX) [left, right] = [right, left];
                    const g = this.tileW;
                    const key = `${Math.floor(x / g)},${Math.floor((y - layer.__gridSize) / g)}`;
                    this.slopes.set(key, { left, right });
                    this.maxSlopeRatio = Math.max(
                        this.maxSlopeRatio,
                        Math.abs(right - left),
                    );
                } else if (type === "hazard") {
                    const tile = decorate(
                        this.spikes.create(x, y, texKey, frame),
                    );
                    tile.refreshBody();
                } else {
                    const tile = decorate(
                        this.solids.create(x, y, texKey, frame),
                    );
                    tile.refreshBody();
                    const tileX = Math.floor((x - offX) / this.tileW);
                    const top = y - tile.height;
                    const best = this.columnTop.get(tileX);
                    if (best === undefined || top < best)
                        this.columnTop.set(tileX, top);
                }
            }
        });
    }

    // An explosive can be drawn with several tiles. Tiles that are neighbours both on
    // the map and in the tileset are parts of the same one.
    buildExplosives() {
        const left = new Set(this.explosiveTiles);
        const joined = (a, b) => {
            const dx = b.x - a.x;
            const dy = b.y - a.y;
            return (
                a.layer === b.layer &&
                Math.abs(dx) + Math.abs(dy) === a.layer.__gridSize &&
                b.src[0] - a.src[0] === dx &&
                b.src[1] - a.src[1] === dy
            );
        };

        this.explosives = [];
        for (const first of left) {
            left.delete(first);
            const parts = [first];
            for (const part of parts) {
                for (const other of left) {
                    if (!joined(part, other)) continue;
                    left.delete(other);
                    parts.push(other);
                }
            }

            const bounds = parts[0].image.getBounds();
            for (const { image } of parts) Phaser.Geom.Rectangle.Union(bounds, image.getBounds(), bounds);
            this.explosives.push({ tiles: parts.map((p) => p.image), bounds });
        }
    }

    // First explosive a horizontal shot from (x, y) would hit. dir is -1 or 1.
    explosiveInLine(x, y, dir, range) {
        const distance = ({ bounds: b }) => Math.max(0, dir > 0 ? b.left - x : x - b.right);
        return this.explosives
            .filter(
                (e) =>
                    y >= e.bounds.top && y <= e.bounds.bottom &&
                    (e.bounds.centerX - x) * dir > 0 && distance(e) <= range,
            )
            .map((e) => ({ explosive: e, distance: distance(e) }))
            .sort((a, b) => a.distance - b.distance)[0];
    }

    explode(explosive) {
        const index = this.explosives.indexOf(explosive);
        if (index < 0) return; // already gone
        this.explosives.splice(index, 1);
        explosive.tiles.forEach((tile) => tile.destroy());

        const { centerX: x, centerY: y } = explosive.bounds;
        const { radius } = this.blast;
        this.drawExplosion(x, y);
        this.onExplosion(x, y, this.blast);

        // set off the others nearby
        this.time.delayedCall(CHAIN_DELAY_MS, () => {
            this.explosives
                .filter(({ bounds: b }) => Phaser.Math.Distance.Between(x, y, b.centerX, b.centerY) <= radius)
                .forEach((e) => this.explode(e));
        });
    }

    shake(duration, intensity) {
        if (settings.shake) this.cameras.main.shake(duration, intensity);
    }

    drawExplosion(x, y) {
        const { radius } = this.blast;
        const done = (tween, [target]) => target.destroy();
        const ring = (color, size, duration) => {
            const circle = this.add.circle(x, y, size, color).setDepth(20).setScale(0.2);
            this.tweens.add({ targets: circle, scale: 1, alpha: 0, duration, ease: "Cubic.easeOut", onComplete: done });
        };
        ring(0xd0342c, radius, 450);
        ring(0xff9a3c, radius * 0.7, 380);
        ring(0xfff1b8, radius * 0.4, 300);

        for (let i = 0; i < 18; i++) {
            const angle = Phaser.Math.FloatBetween(0, Math.PI * 2);
            const reach = Phaser.Math.Between(radius * 0.4, radius + 15);
            const size = Phaser.Math.Between(2, 4);
            const bit = this.add
                .rectangle(x, y, size, size, Phaser.Utils.Array.GetRandom([0xffcc4d, 0xff7a3c, 0xd0342c, 0x2a1a2e]))
                .setDepth(21);
            this.tweens.add({
                targets: bit,
                x: x + Math.cos(angle) * reach,
                y: y + Math.sin(angle) * reach,
                alpha: 0,
                duration: Phaser.Math.Between(350, 700),
                ease: "Cubic.easeOut",
                onComplete: done,
            });
        }
        this.shake(250, 0.008);
    }

    // Joins neighbouring ladder tiles into climbable ladders. Works for any tile size.
    buildLadders() {
        const { tileH } = this;
        const solids = this.solids.getChildren().map((tile) => tile.body);
        const left = new Set(this.ladderTiles);

        this.ladders = [];
        for (const first of left) {
            left.delete(first);
            const parts = [first];
            for (const a of parts) {
                for (const b of left) {
                    if (Math.abs(a.x - b.x) + Math.abs(a.y - b.y) !== a.size) continue;
                    left.delete(b);
                    parts.push(b);
                }
            }

            const x1 = Math.min(...parts.map((t) => t.x));
            const x2 = Math.max(...parts.map((t) => t.x + t.size));
            const y1 = Math.min(...parts.map((t) => t.y));
            const y2 = Math.max(...parts.map((t) => t.y + t.size));
            const over = solids.filter((b) => b.right > x1 && b.x < x2);
            const beside = solids.filter((b) => b.right >= x1 && b.x <= x2 && b.y >= y1 && b.y < y2);

            // The handles stick out above the floor the ladder leads to, so you get off
            // at the highest floor next to it and not at the top of the drawing.
            const top = Math.min(
                ...over.filter((b) => b.y <= y1 && b.bottom > y1).map((b) => b.y),
                ...beside.filter((b) => b.y < y2 - tileH).map((b) => b.y),
            );
            this.ladders.push({
                x: x1 + (x2 - x1) * 0.375, // the rungs are left of the drawing's middle
                left: x1,
                right: x2,
                top: Number.isFinite(top) ? top : y1,
                bottom: y2,
                // nothing to stand on below: the player holds on to the last rung
                hangs: !over.some((b) => b.y >= y2 - 4 && b.y <= y2 + 4),
            });

            // Something to stand on at the top. Open from below, so you can climb through.
            const ladder = this.ladders.at(-1);
            if (!over.some((b) => b.y === ladder.top)) {
                const floor = this.add.zone((x1 + x2) / 2, ladder.top + 4, x2 - x1, 8);
                this.ladderTops.add(floor);
                floor.body.checkCollision.down = false;
                floor.body.checkCollision.left = false;
                floor.body.checkCollision.right = false;
            }
        }
    }

    // Puts an extra explosive in the level, standing on (x, feetY)
    addExplosive(x, feetY, texture) {
        const image = this.add.image(x, feetY, texture).setOrigin(0.5, 1).setDepth(1);
        this.decor.add(image);
        const explosive = { tiles: [image], bounds: image.getBounds() };
        this.explosives.push(explosive);
        return explosive;
    }

    // The ladder a body's centre is on, if any. Feet may be on its top or bottom edge.
    ladderAt(x, feetY) {
        return this.ladders.find(
            (l) => x >= l.left && x <= l.right && feetY >= l.top - 2 && feetY <= l.bottom + 2,
        );
    }

    collectEntities(level) {
        this.entities = [];
        for (const layer of level.layerInstances) {
            for (const e of layer.entityInstances ?? []) {
                this.entities.push({
                    name: e.__identifier,
                    layer: layer.__identifier,
                    x: e.px[0],
                    y: e.px[1],
                    width: e.width,
                    height: e.height,
                    pivot: e.__pivot ?? [0, 0],
                    fields: Object.fromEntries(
                        (e.fieldInstances ?? []).map((f) => [
                            f.__identifier,
                            f.__value,
                        ]),
                    ),
                });
            }
        }
    }

    getEntities(name) {
        return this.entities.filter((e) => e.name === name);
    }

    addSolidCollider(obj) {
        this.physics.add.collider(obj, this.solids);
        this.addSlopeCollider(obj);
    }

    // Lets a sprite with an Arcade body walk up/down slope tiles.
    addSlopeCollider(obj) {
        this.slopeBodies.add(obj);
    }

    // Y of the slope surface under world point (x, feetY), or null if none.
    // `snap` lets a body slightly above the surface still count as on it.
    slopeSurfaceAt(x, feetY, snap = 0) {
        if (!this.slopes.size) return null;
        const g = this.tileW;
        const col = Math.floor(x / g);
        const r0 = Math.floor(feetY / g);
        let best = null;
        for (let r = r0 - 1; r <= r0 + 1; r++) {
            const s = this.slopes.get(`${col},${r}`);
            if (!s) continue;
            const u = Phaser.Math.Clamp((x - col * g) / g, 0, 1);
            const surfaceY = r * g + (s.left + (s.right - s.left) * u) * g;
            if (
                feetY >= surfaceY - snap &&
                feetY <= surfaceY + g &&
                (best === null || surfaceY < best)
            )
                best = surfaceY;
        }
        return best;
    }

    // Arcade only has box colliders, so slopes are done by hand: after the physics
    // step, push any falling/walking body that sank into a slope back onto its surface.
    resolveSlopes() {
        if (!this.slopes.size) return;
        const dt = this.game.loop.delta / 1000;
        for (const obj of this.slopeBodies) {
            const body = obj.body;
            if (!obj.active || !body || !body.enable) continue;
            if (body.velocity.y < 0) continue; // jumping up: let it leave the slope
            // follow the slope downhill instead of hopping off it
            const snap =
                Math.abs(body.velocity.x) * dt * this.maxSlopeRatio + 2;
            const surface = this.slopeSurfaceAt(
                body.position.x + body.halfWidth,
                body.bottom,
                snap,
            );
            if (surface === null) continue;
            body.position.y += surface - body.bottom;
            body.velocity.y = 0;
            body.blocked.down = true;
            body.touching.down = true;
            body.touching.none = false;
        }
    }

    isSolidAt(x, y) {
        if (this.slopeSurfaceAt(x, y) !== null) return true;
        return this.physics
            .overlapRect(x - 1, y - 1, 2, 2, false, true)
            .some((body) => this.solids.contains(body.gameObject));
    }

    computeSpawnColumn() {
        const cols = [...this.columnTop.keys()].sort((a, b) => a - b);
        if (!cols.length) {
            this.spawnColumn = null;
            return;
        }
        const c = cols[Math.min(2, cols.length - 1)];
        this.spawnColumn = {
            x: c * this.tileW + this.tileW / 2,
            top: this.columnTop.get(c),
        };
    }

    getSpawnPoint(entityHeight = 0, clearance = 20) {
        if (this.spawnTile) {
            return {
                x: this.spawnTile.x,
                y: this.spawnTile.bottom - entityHeight,
            };
        }
        // Otherwise an entity named "PlayerStart" placed in LDtk
        const start = this.getEntities("PlayerStart")[0];
        if (start) {
            return {
                x: start.x + (0.5 - start.pivot[0]) * start.width,
                y:
                    start.y +
                    (1 - start.pivot[1]) * start.height -
                    entityHeight,
            };
        }
        if (!this.spawnColumn) return { x: 100, y: 100 };
        return {
            x: this.spawnColumn.x,
            y: this.spawnColumn.top - entityHeight - clearance,
        };
    }
}