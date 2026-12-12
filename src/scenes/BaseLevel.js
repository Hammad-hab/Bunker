// NOTE from Hammad: this thing currently is just tied to the platforer asset pack, we'll need to change that
import Phaser from "phaser";

export const DEFAULT_TILE_NAMES = [
    "Bonus",
    "Brick 01",
    "Brick 02",
    "Bridge Part 01",
    "Bridge Part 02",
    "Ground 01",
    "Ground 02",
    "Ground 03",
    "Ground 04",
    "Ground 05",
    "Ground 06",
    "Ground 07",
    "Ground 08",
    "Ground 09",
    "Ground 10",
    "Ground 11",
    "Ground 12",
    "Ground 13",
    "Ground Additional 01",
    "Ground Additional 02",
    "Ground Additional 03",
    "Ground Additional 04",
    "Ground Additional 05",
    "Ground Additional 06",
    "Ground Additional 07",
    "Ladder",
    "Spike",
    "Stone",
    "Wooden Barrel",
    "Wooden Box",
];

const DEFAULT_TILE_URL = (name) =>
    `/Platformer/Plague_Town_2D_Platformer_Tileset_Platformer - ${name}.png`;


export class BaseLevel extends Phaser.Scene {

    constructor(key, config = {}) {
        super(key);
        this.levelKey = key;
        this.mapUrl = config.mapUrl;
        this.tileNames = config.tileNames ?? DEFAULT_TILE_NAMES;
        this.tileUrl = config.tileUrl ?? DEFAULT_TILE_URL;
        this.mapScale = 1; // NEW: Enemy and Parallax read this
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
        this.tileNames.forEach((name, id) => {
            this.load.image(this.tileTextureKey(id), this.tileUrl(name));
        });
        this.preloadExtra();
    }

    create() {
        this.loadLevel();
        this.onLevelLoaded();
        console.log('level loaded:', this.levelKey);
    }

    update(time, delta) {
        this.updateLevel(time, delta);
    }

    preloadExtra() {}
    createBackground() {}
    onLevelLoaded() {}
    updateLevel(time, delta) {}

    getTileType(name) {
        if (name === "Ladder") return "decor";
        if (name === "Spike") return "hazard";
        return "solid";
    }

    get mapCacheKey() {
        return `level-data-${this.levelKey}`;
    }

    tileTextureKey(id) {
        return `tile-${id}`;
    }

    loadLevel() {
        const data = this.cache.json.get(this.mapCacheKey);
        if (!data) {
            throw new Error(
                `[BaseLevel] Map "${this.mapUrl}" was not loaded for scene "${this.levelKey}"`,
            );
        }

        this.mapData = data;
        this.tileW = data.tilewidth;
        this.tileH = data.tileheight;
        this.mapW = data.width * this.tileW;
        this.mapH = data.height * this.tileH;

        this.createBackground();
        this.setupPhysicsWorld();
        this.buildTiles(data);
        this.computeSpawnColumn();
    }

    setupPhysicsWorld() {
        const [l, r, u, d] = this.boundsCollision;
        this.physics.world.setBounds(0, 0, this.mapW, this.mapH);
        this.physics.world.setBoundsCollision(l, r, u, d);
        this.physics.world.gravity.y = this.tileH * this.gravityTiles;

        this.solids = this.physics.add.staticGroup();
        this.spikes = this.physics.add.staticGroup();
        this.decor = this.add.group();
    }

    buildTiles(data) {
        const tileset = data.tilesets[0];
        const layer = data.layers.find((l) => l.type === "tilelayer");
        if (!layer) throw new Error("[BaseLevel] No tile layer in map");

        this.columnTop = new Map();

        for (let i = 0; i < layer.data.length; i++) {
            const raw = layer.data[i];
            if (!raw) continue;

            // strip Tiled flip/rotate flag bits
            const gid = raw & 0x1fffffff;
            const tileId = gid - tileset.firstgid;
            const key = this.tileTextureKey(tileId);
            if (!this.textures.exists(key)) continue;

            const tileX = i % layer.width;
            const tileY = Math.floor(i / layer.width);
            const x = tileX * this.tileW;
            const y = (tileY + 1) * this.tileH;
            const name = this.tileNames[tileId];

            switch (this.getTileType(name)) {
                case "ignore":
                    break;
                case "decor":
                    this.decor.add(this.add.image(x, y, key).setOrigin(0, 1));
                    break;
                case "hazard": {
                    const tile = this.spikes.create(x, y, key).setOrigin(0, 1);
                    tile.refreshBody();
                    break;
                }
                default: {
                    const tile = this.solids.create(x, y, key).setOrigin(0, 1);
                    tile.refreshBody();
                    const top = y - tile.height;
                    const best = this.columnTop.get(tileX);
                    if (best === undefined || top < best)
                        this.columnTop.set(tileX, top);
                }
            }
        }
    }

    // NEW: so Level1 and Enemy keep working
    addSolidCollider(obj) {
        this.physics.add.collider(obj, this.solids);
    }

    // NEW
    isSolidAt(x, y) {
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
        if (!this.spawnColumn) return { x: 100, y: 100 };
        return {
            x: this.spawnColumn.x,
            y: this.spawnColumn.top - entityHeight - clearance,
        };
    }

    respawn(){
        this.player.setPosition(this.spawn.x, this.spawn.y);
        this.player.setVelocity(0, 0);

        //health
        this.player.health = this.player.maxHealth;
        this.player.isDead = false;

        //physics
        this.player.body.enable = true;
        this.player.setActive(true);
        this.player.setVisible(true);
    }
}