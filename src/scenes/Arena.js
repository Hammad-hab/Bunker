import Phaser from "phaser";
import { Level1, mapFile } from "./Lvl1";
import { ArenaWaves } from "../objects/ArenaWaves";
import { BOSSES } from "../objects/Boss";
import { winBadge } from "../objects/Badge";
import { COLORS } from "../gameobjects/ui";

const FALL_DAMAGE = 25;
const CRATE_GAP = 40;

// The boss fight. Same game as the city, on another map and with its own waves.
export class Arena extends Level1 {
    constructor() {
        super("Arena", { mapUrl: "/maps/Arena.ldtk", levelId: "Level_0", tilesetUrl: mapFile });
        this.isArena = true;
        this.avoidPits = true; // zombies don't walk into the holes here
    }

    createBackground() {
        super.createBackground();
        this.parallax.layers.forEach(({ images }) => images.forEach((image) => image.setTint(0xff9a90)));
    }

    createWaves(zoom) {
        return new ArenaWaves(this, zoom);
    }

    onEnemyKilled(enemy) {
        super.onEnemyKilled(enemy);
        if (!enemy.isBoss) return;
        this.run.bosses++;
        if (this.run.bosses % BOSSES.length === 0) winBadge();
        this.slots.bounty = true; // the next roll is a free jackpot
        this.waves.onBossKilled();
        this.player.health = this.player.maxHealth;
        this.hud.popup(this.player.body.center.x, this.player.body.top - 8, "Healed", COLORS.green);
    }

    // Back to the city, or to the victory screen after the last boss
    useDoor() {
        if (this.run.bosses % BOSSES.length) return this.leave("Level1");
        this.leave("GameOverScene", { won: true });
    }

    // There are holes everywhere, so falling hurts instead of ending the run
    onPlayerFell() {
        this.player.hurtAt = -Infinity;
        this.player.takeDamage(FALL_DAMAGE);
        if (!this.player.isDead) this.respawn();
        return true;
    }

    // Ruletka prize
    dropExplosives(count) {
        const { x, y } = this.player;
        const far = (a, b, min) => Phaser.Math.Distance.Between(a.x, a.y, b.x, b.y) >= min;
        const crates = this.explosives.map(({ bounds: b }) => ({ x: b.centerX, y: b.bottom }));

        for (const spot of Phaser.Utils.Array.Shuffle(this.waves.spots.slice())) {
            if (!count) break;
            if (!far(spot, { x, y: y + 32 }, 50) || !crates.every((c) => far(spot, c, CRATE_GAP))) continue;
            crates.push(spot);
            count--;

            const [crate] = this.addExplosive(spot.x, spot.y, "slot-EXPLOSIVE").tiles;
            crate.setAlpha(0).setY(spot.y - 24);
            this.tweens.add({ targets: crate, alpha: 1, y: spot.y, delay: count * 70, duration: 350, ease: "Bounce.easeOut" });
        }
    }
}
