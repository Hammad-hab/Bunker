import Phaser from "phaser";
import { COLORS, addText } from "./ui";

// // const PRIZES = {
//     BULLETS: { amount: 20, label: (n) => `+${n} bullets`,
//         apply: (p, n) => (p.reserve += n) },
//     MEDKIT: { amount: 50, label: (n) => `+${n} health`,
//         apply: (p, n) => (p.health += n) },
//     POWER: { amount: 25, label: (n) => `+${n}% damage`,
//         apply: (p, n) => (p.damageMult += n / 100) },
//     RUN: { amount: 15, label: (n) => `+${n}% speed`,
//         apply: (p, n) => (p.moveSpeed += n) },
//     ARMOR: { amount: 40, label: (n) => `+${n} armor`,
//         apply: (p, n) => (p.armor += n) },
// };
const PRIZES = {
    AMMO: { amount: 20, label: (n) => `+${n} ammo`,
        apply: (p, n) => (p.reserve += n) },
    HP: { amount: 30, label: (n) => `Heal ${n} HP`,
        apply: (p, n) => (p.health = Math.min(p.maxHealth, p.health + n)) },
    DMG: { amount: 10, label: (n) => `+${n}% damage`,
        apply: (p, n) => (p.damageMult += n / 100) },
    SPD: { amount: 5, label: (n) => `+${n}% speed`,
        apply: (p, n) => (p.moveSpeed *= 1 + n / 100) },
    VIT: { amount: 10, label: (n) => `+${n} max HP`,
        apply: (p, n) => { p.baseHealth += n; p.health += n; } },
    DEF: { amount: 5, label: (n) => `${n}% less damage taken`,
        // each one works on what the others let through, so it never reaches 100%
        apply: (p, n) => (p.defense = 1 - (1 - p.defense) * (1 - n / 100)) },
    SLOW: { amount: 10, label: (n) => `${n}s slow motion`,
        apply: (p, n) => (p.scene.slowMs += n * 1000) },

    // Only on the reels when `when` says so. weight: how many times it's on each reel.
    EXPLOSIVE: { amount: 3, label: (n) => `${n} explosives`, weight: 2,
        when: (scene) => scene.isArena,
        apply: (p, n) => p.scene.dropExplosives(n) },
    // Needs all three, and only HP bets after the first boss can roll it
    PISTOL: { amount: 1, label: () => "You got the pistol", single: true,
        when: (scene, bet) => bet.curse && scene.run.bosses > 0 && scene.player.gunName !== "pistol",
        apply: (p) => p.equip("pistol") },
    // Bad luck, see settle(). Playing it safe never rolls it.
    SKULL: { weight: 2, when: (scene, bet) => bet.mult > 1 },
};
const NEVER_FORCED = ["PISTOL", "SKULL"];
const PISTOL_CHANCE = 0.08; // forced triples, on top of the very rare natural ones

const NAMES = Object.keys(PRIZES).filter((name) => !PRIZES[name].when); // always on the reels
const NO_MATCH_AMMO = 12;

// Three fair reels only match 1 time in 25, so some rolls are forced to be a triple.
// With the natural ones on top, about 18% of rolls are jackpots.
const JACKPOT_CHANCE = 0.15;
// The more symbols there are, the fewer pairs come up, so some are forced too.
// Keeps the chance to win something at a bit over half.
const PAIR_CHANCE = 0.25;

// What can come up with this bet
const reelNames = (scene, bet) =>
    Object.entries(PRIZES)
        .filter(([, prize]) => !prize.when || prize.when(scene, bet))
        .flatMap(([name, { weight = 1 }]) => Array(weight).fill(name));

const rollReels = (names, forceJackpot) => {
    const { GetRandom } = Phaser.Utils.Array;
    const triple = (name) => REEL_X.map(() => name);
    const prizes = names.filter((n) => !NEVER_FORCED.includes(n));

    if (names.includes("PISTOL") && !forceJackpot && Math.random() < PISTOL_CHANCE) return triple("PISTOL");
    if (forceJackpot || Math.random() < JACKPOT_CHANCE) return triple(GetRandom(prizes));
    if (Math.random() < PAIR_CHANCE) {
        const name = GetRandom(prizes);
        return Phaser.Utils.Array.Shuffle([name, name, GetRandom(names)]);
    }
    return REEL_X.map(() => GetRandom(names));
};

// What the player can put on the table. The safe roll never costs anything.
const SHELLS = 10;
const BLOOD = 25;
const BETS = [
    { label: "Play it safe", info: "Free, normal prize", mult: 1,
        can: () => true, pay: () => {} },
    { label: `Bet ${SHELLS} ammo`, info: "Prize x1.5 or nothing, skulls = curse", mult: 1.5,
        can: (p) => p.reserve >= SHELLS, pay: (p) => (p.reserve -= SHELLS) },
    { label: `Bet ${BLOOD} HP`, info: "Prize x2, no match = cursed wave", mult: 2, curse: true,
        can: (p) => p.health > BLOOD, pay: (p) => (p.health -= BLOOD) },
];

const REEL_X = [-21, 0.5, 21.5];
const REEL_Y = 4;
const ICON_SIZE = 16;
const STOP_AT = [900, 1400, 1900];
const FLIP_MS = 1200;
const SHOW_RESULT_MS = 2200;

// closed -> ready (pick a bet) -> spinning -> offer (take it or double) -> flipping -> result
// Each state except "closed" has a method of the same name that runs every frame.
export class SlotMachine {
    constructor(scene, zoom) {
        this.scene = scene;
        this.state = "closed";
        this.bet = 0;
        this.bounty = false; // set when a boss dies: next roll is a free jackpot

        const { width, height } = scene.scale;

        const text = (y, size, color) =>
            addText(scene, 0, y, "", size, color, {
                align: "center",
                stroke: "#000000",
                strokeThickness: 3,
                resolution: zoom * 2,
            }).setOrigin(0.5, 0);

        const shade = scene.add.rectangle(0, 0, width, height, 0x0b0710, 0.6);
        const image = scene.add.image(0, 0, "slot-machine");

        this.reels = REEL_X.map((x) =>
            scene.add.image(x, REEL_Y, `slot-${NAMES[0]}`)
                .setDisplaySize(ICON_SIZE, ICON_SIZE)
        );

        this.message = text(48, 10, COLORS.text);
        this.hint = text(61, 7, COLORS.text);

        this.fit = Math.min(width / zoom / 180, height / zoom / 140);

        this.box = scene.add
            .container(width / 2, height / 2 - 16 * this.fit, [shade, image, ...this.reels, this.message, this.hint])
            .setScrollFactor(0)
            .setDepth(1001)
            .setVisible(false);
    }

    get isOpen() {
        return this.state !== "closed";
    }

    pressed(...names) {
        const { keys, cursors } = this.scene;
        const all = { ...keys, LEFT: cursors.left, RIGHT: cursors.right };
        // map first, so every key is consumed
        return names.map((n) => Phaser.Input.Keyboard.JustDown(all[n])).some(Boolean);
    }

    say(message, hint = "", color = COLORS.text) {
        this.message.setText(message).setColor(color);
        this.hint.setText(hint);
    }

    open(onClose) {
        this.onClose = onClose;
        this.state = "ready";
        this.bet = 0;

        // keys pressed during the fight shouldn't count here
        this.pressed("A", "D", "LEFT", "RIGHT", "E", "Q");

        this.reels.forEach((reel) =>
            this.setReel(reel, Phaser.Utils.Array.GetRandom(NAMES))
        );
        this.showBet();

        this.box.setVisible(true).setScale(0);
        this.scene.tweens.add({
            targets: this.box,
            scale: this.fit,
            duration: 400,
            ease: "Back.easeOut",
        });
    }

    setReel(reel, name) {
        reel.setTexture(`slot-${name}`).setDisplaySize(ICON_SIZE, ICON_SIZE);
    }

    showBet() {
        if (this.bounty) {
            this.say("Boss bounty: free jackpot!", "E: roll", COLORS.gold);
            return;
        }
        const bet = BETS[this.bet];
        const ok = bet.can(this.scene.player);
        const pistol = reelNames(this.scene, bet).includes("PISTOL");
        this.say(
            `< ${bet.label} >`,
            ok ? `${pistol ? "x2 or curse, 3 pistols = new gun" : bet.info}\nA/D: change bet   E: roll` : "You can't afford this\nA/D: change bet",
            ok ? COLORS.gold : COLORS.red,
        );
    }

    update(delta) {
        this.time += delta;
        this[this.state]();
    }

    ready() {
        const step = (this.pressed("D", "RIGHT") ? 1 : 0) - (this.pressed("A", "LEFT") ? 1 : 0);
        if (step && !this.bounty) {
            this.bet = Phaser.Math.Wrap(this.bet + step, 0, BETS.length);
            this.scene.sfx.click();
            this.showBet();
        }

        const bet = BETS[this.bet];
        if (!this.pressed("E") || !bet.can(this.scene.player)) return;

        bet.pay(this.scene.player);
        // a crate jackpot would be wasted once the boss is dead
        this.names = this.bounty ? NAMES : reelNames(this.scene, bet);
        this.reelNames = rollReels(this.names, this.bounty);
        this.bounty = false;
        this.state = "spinning";
        this.time = 0;
        this.nextTick = 0;
        this.stopped = 0;
        this.scene.sfx.click();
        this.say("");
    }

    // True every 60-120ms, with a tick sound
    ticked() {
        if (this.time < this.nextTick) return false;
        this.nextTick = this.time + Phaser.Math.Between(60, 120);
        this.scene.sfx.tick();
        return true;
    }

    spinning() {
        const change = this.ticked();

        this.reels.forEach((reel, i) => {
            if (this.time >= STOP_AT[i]) this.setReel(reel, this.reelNames[i]);
            else if (change) this.setReel(reel, Phaser.Utils.Array.GetRandom(this.names));
        });

        const stopped = STOP_AT.filter((t) => this.time >= t).length;
        if (stopped > this.stopped) {
            this.stopped = stopped;
            this.scene.sfx.click();
        }

        if (stopped === STOP_AT.length) this.settle();
    }

    settle() {
        const { player, waves, sfx } = this.scene;
        const bet = BETS[this.bet];
        const count = (name) => this.reelNames.filter((r) => r === name).length;
        const name = this.reelNames.find((r) => count(r) >= 2);

        if (name === "SKULL") {
            waves.curseNext = true;
            if (count(name) < 3) return this.finish("Bad luck!", "Next wave is faster and hits harder", COLORS.purple);
            player.reserve = Math.floor(player.reserve / 2);
            this.finish("Terrible luck!", "Cursed, and half your ammo is gone", COLORS.red);
        } else if (name && PRIZES[name].single) {
            if (count(name) < 3) return this.finish("So close!", "The pistol needs all three", COLORS.gold);
            this.prize = PRIZES[name];
            this.amount = this.prize.amount;
            sfx.prize();
            this.payOut("JACKPOT! ");
        } else if (name) {
            const jackpot = count(name) === 3;
            this.prize = PRIZES[name];
            this.amount = Math.round(this.prize.amount * bet.mult * (jackpot ? 3 : 1));
            this.state = "offer";
            this.pressed("E", "Q"); // ignore presses made while the reels were spinning
            sfx.prize();
            this.say(
                (jackpot ? "JACKPOT! " : "") + this.prize.label(this.amount),
                "E: take it\nQ: double or nothing",
                jackpot ? COLORS.gold : COLORS.green,
            );
        } else if (bet.curse) {
            waves.curseNext = true;
            this.finish("Cursed!", "Next wave is faster and hits harder", COLORS.purple);
        } else if (this.bet > 0) {
            this.finish("No match", "The house keeps your ammo", COLORS.red);
        } else {
            player.reserve += NO_MATCH_AMMO;
            this.finish(`No match: +${NO_MATCH_AMMO} ammo`);
        }
    }

    offer() {
        if (this.pressed("E")) {
            this.payOut();
        } else if (this.pressed("Q")) {
            this.state = "flipping";
            this.time = 0;
            this.nextTick = 0;
            this.flip = false;
        }
    }

    flipping() {
        if (this.ticked()) {
            this.flip = !this.flip;
            this.say(this.flip ? "Double..." : "Nothing...", "", this.flip ? COLORS.gold : COLORS.red);
        }
        if (this.time < FLIP_MS) return;

        if (Math.random() < 0.5) {
            this.amount *= 2;
            this.scene.sfx.prize();
            this.payOut("DOUBLED! ");
        } else {
            this.finish("Nothing!", "Should have walked away", COLORS.red);
        }
    }

    payOut(prefix = "") {
        this.prize.apply(this.scene.player, this.amount);
        this.finish(prefix + this.prize.label(this.amount), "", COLORS.gold);
    }

    finish(message, hint, color) {
        this.say(message, hint, color);
        this.scene.sfx.click();
        this.state = "result";
        this.time = 0;
    }

    result() {
        if (this.time >= SHOW_RESULT_MS) this.close();
    }

    close() {
        this.state = "closed";
        this.box.setVisible(false);
        this.scene.input.keyboard.resetKeys();
        this.onClose();
    }
}
