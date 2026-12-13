
import Phaser from "phaser";
import { WaveSpawner } from "./WaveSpawner";
import { Boss, BOSSES } from "./Boss";
import { COLORS } from "../gameobjects/ui";

// boss arena: a few regular waves first, then the boss shows up
export const SUB_WAVES = 4;

const WEAK = {
    health: 0.5,
    damage: 0.6,
};

// const WEAK = { health: 0.7, damage: 0.5 };

const BOSS_HELP_MS = 6000;
const MIN_PLATFORM = 5; // too narrow and zombies get stuck everywhere

export class ArenaWaves extends WaveSpawner {
    constructor(scene, zoom) {
        super(scene, zoom);

        const { bosses } = scene.run;

        this.number = bosses + 1;
        this.def = BOSSES[bosses % BOSSES.length];

        // every time the boss list loops, make the next round harder
        this.round = Math.floor(bosses / BOSSES.length);
        this.sub = 0;

        this.zombieSpots = this.spots.filter(
            (spot) => this.platformWidth(spot) >= MIN_PLATFORM
        );

        // this.zombieSpots = this.spots;
    }

    platformWidth({ x, y }) {
        const { tileW } = this.scene;

        const isPlatformTile = (tileX) =>
            this.spots.some((spot) => spot.x === tileX && spot.y === y);

        let width = 1;

        for (const direction of [-1, 1]) {
            for (
                let tileX = x + direction * tileW;
                isPlatformTile(tileX);
                tileX += direction * tileW
            ) {
                width++;
            }
        }

        // let width = 0;
        // while (isPlatformTile(x + width * tileW)) width++;

        return width;
    }

    get gap() {
        if (this.sub === SUB_WAVES) return BOSS_HELP_MS;
        return super.gap;
    }

    makeZombie(spot) {
        const zombie = super.makeZombie(spot);

        zombie.stats.health = zombie.health = Math.round(
            zombie.stats.health * WEAK.health
        );

        zombie.stats.damage = Math.round(
            zombie.stats.damage * WEAK.damage
        );

        // zombie.setTint(0xaaaaaa); // maybe distinguish arena zombies visually
        return zombie;
    }

    summon(count) {
        for (let i = 0; i < count; i++) {
            this.spawnOne();
        }

        // this.spawnMany(count);
    }

    spawnBoss() {
        const { scene } = this;

        const [bossWidth, bossHeight] = this.def.body.map(
            (size) => size * this.def.scale
        );

        const { x: playerX, y: playerY } = scene.player;

        const distanceFromPlayer = (spot) =>
            Phaser.Math.Distance.Between(
                playerX, playerY, spot.x, spot.y
            );

        const possibleSpots = this.roomySpots(bossWidth, bossHeight)
            .filter((spot) => this.zombieSpots.includes(spot));

        // close enough to see the entrance, but not right beside the player
        const spawnSpot = possibleSpots.sort(
            (a, b) =>
                Math.abs(distanceFromPlayer(a) - 170) -
                Math.abs(distanceFromPlayer(b) - 170)
        )[0];

        // const spawnSpot = possibleSpots[0];

        const boss = new Boss(
            scene,
            spawnSpot.x,
            spawnSpot.y,
            this.def,
            this.round
        );

        scene.enemies.add(boss);
        boss.setAlpha(0);

        scene.tweens.add({
            targets: boss,
            alpha: 1,
            duration: 600,
        });

        scene.sfx.roar();
        scene.shake(500, 0.006);

        // boss.setScale(0.5);
    }

    onBossKilled() {
        this.toSpawn = 0;

        for (const enemy of this.scene.enemies.getChildren().slice()) {
            if (!enemy.isBoss && !enemy.isDead) {
                enemy.takeDamage(enemy.health);
            }
        }

        // this.scene.enemies.clear(true, true);
    }

    advance() {
        const { hud } = this.scene;

        if (this.sub === SUB_WAVES) {
            return this.openDoor("The way out is open");
        }

        this.rolled = false;
        this.sub++;

        this.scene.sfx.waveStart();
        this.startCurse();

        this.toSpawn = 2 + this.sub + Math.min(this.number - 1, 3);

        this.label.setText(
            `Boss ${this.number}: ${this.sub} of ${SUB_WAVES}`
        );

        if (this.sub === SUB_WAVES) {
            this.toSpawn = 3;
            this.timer = BOSS_HELP_MS;

            this.spawnBoss();
            hud.banner(this.def.name, COLORS.red);
        } else {
            const bannerText = this.cursed
                ? "Cursed wave"
                : `Wave ${this.sub} of ${SUB_WAVES}`;

            hud.banner(
                bannerText,
                this.cursed ? COLORS.purple : undefined
            );
        }

        // this.timer = 0; // tried making the next wave start immediately
    }
}
