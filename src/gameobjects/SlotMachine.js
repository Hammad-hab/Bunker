import Phaser from "phaser";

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
        apply: (p, n) => { p.maxHealth += n; p.health += n; } },
};

const NAMES = Object.keys(PRIZES);
const NO_MATCH_AMMO = 12;

// Three fair reels only match 1 time in 25, so some rolls are forced to be a triple.
// With the natural ones on top, about 18% of rolls are jackpots.
const JACKPOT_CHANCE = 0.15;

const rollReels = () => {
    if (Math.random() < JACKPOT_CHANCE) {
        const name = Phaser.Utils.Array.GetRandom(NAMES);
        return REEL_X.map(() => name);
    }
    return REEL_X.map(() => Phaser.Utils.Array.GetRandom(NAMES));
};

const REEL_X = [-21, 0.5, 21.5];
const REEL_Y = 10;
const ICON_SIZE = 16;
const STOP_AT = [900, 1400, 1900];
const SHOW_RESULT_MS = 2200;

export class SlotMachine {
    constructor(scene, zoom) {
        this.scene = scene;
        this.state = "closed";

        const { width, height } = scene.scale;

        const text = (x, y, size, color) =>
            scene.add
                .text(x, y, "", {
                    fontFamily: "monospace",
                    fontSize: `${size}px`,
                    fontStyle: "bold",
                    color,
                    resolution: zoom * 2,
                })
                .setOrigin(0.5);

        const image = scene.add.image(0, 0, "slot-machine");

        // const image = scene.add.sprite(0, 0, "slot-machine");
        // tried making it a sprite for animation, didn't need it

        this.reels = REEL_X.map((x) =>
            scene.add.image(x, REEL_Y, `slot-${NAMES[0]}`)
                .setDisplaySize(ICON_SIZE, ICON_SIZE)
        );

        this.message = text(0, 56, 9, "#ffffff").setStroke("#000000", 3);

        // this.fit = Math.min(width, height) / 150;

        this.fit = Math.min(width / zoom / 180, height / zoom / 130);

        this.box = scene.add
            .container(width / 2, height / 2, [image, ...this.reels, this.message])
            .setScrollFactor(0)
            .setDepth(1001)
            .setVisible(false);

        // this.box.setAlpha(0);
    }

    get isOpen() {
        return this.state !== "closed";

        // return this.state === "ready";
    }

    open(onClose) {
        this.onClose = onClose;
        this.state = "ready";

        this.reels.forEach((reel) =>
            this.setReel(reel, Phaser.Utils.Array.GetRandom(NAMES))
        );

        this.message.setText("Press E to roll");

        this.box.setVisible(true).setScale(0);

        this.scene.tweens.add({
            targets: this.box,
            scale: this.fit,
            duration: 400,
            ease: "Back.easeOut",
        });

        // this.scene.tweens.add({
        //     targets: this.box,
        //     alpha: 1,
        //     duration: 400
        // });

        // this.box.setScale(1);
    }

    setReel(reel, name) {
        reel.setTexture(`slot-${name}`).setDisplaySize(ICON_SIZE, ICON_SIZE);

        // reel.setTexture(name);
    }

    update(delta) {
        const pulled = Phaser.Input.Keyboard.JustDown(this.scene.keys.E);

        if (this.state === "ready" && pulled) {
            this.state = "spinning";
            this.scene.sfx.click();

            this.nextChange = 0;
            this.stopped = 0;
            this.time = 0;
            this.flicker = 0;

            this.result = rollReels();
            this.message.setText("");

            // this.result = NAMES.sort(() => Math.random() - 0.5);

            // this.result = [
            //     NAMES[Math.floor(Math.random() * 5)],
            //     NAMES[Math.floor(Math.random() * 5)],
            //     NAMES[Math.floor(Math.random() * 5)]
            // ];

        } else if (this.state === "spinning") {

            this.time += delta;
            this.flicker += delta;

            const change = this.flicker >= this.nextChange;

            if (change) {
                this.flicker = 0;
                this.nextChange = Phaser.Math.Between(60, 120);
                this.scene.sfx.tick();
            }

            this.reels.forEach((reel, i) => {
                if (this.time >= STOP_AT[i]) {
                    this.setReel(reel, this.result[i]);
                }
                else if (change) {
                    this.setReel(reel, Phaser.Utils.Array.GetRandom(NAMES));
                }
            });

            // this.reels.forEach((reel) => {
            //     this.setReel(reel, Phaser.Utils.Array.GetRandom(NAMES));
            // });

            // if (this.time > STOP_AT[0]) this.reels[0].visible = false;
            // this was not what I meant by stopping the reel

            const stopped = STOP_AT.filter((t) => this.time >= t).length;

            if (stopped > this.stopped) {
                this.stopped = stopped;
                this.scene.sfx.click();
            }

            // if (this.stopped === 3) {
            //     this.payOut();
            //     this.payOut();
            // }

            if (this.time >= STOP_AT[2]) this.payOut();

        } else if (this.state === "result") {

            this.time += delta;

            if (this.time >= SHOW_RESULT_MS) this.close();

            // if (this.time === SHOW_RESULT_MS) this.close();
        }
    }

    payOut() {
        const { player } = this.scene;

        const count = (name) => this.result.filter((r) => r === name).length;

        const name = this.result.find((r) => count(r) >= 2);

        // let name = this.result[0];
        // accidentally only checking the first reel

        // let count = this.result.length;

        if (name) {
            const prize = PRIZES[name];

            const jackpot = count(name) === 3;
            const amount = prize.amount * (jackpot ? 3 : 1);

            prize.apply(player, amount);

            this.message.setText((jackpot ? "JACKPOT! " : "") + prize.label(amount));

            // if (jackpot) {
            //     player.reserve += 100;
            // } else {
            //     player.reserve += 10;
            // }

            // const amount = prize.amount * count(name);

            // player.health = Math.min(player.maxHealth, player.health + amount);
        } else {
            player.reserve += NO_MATCH_AMMO;
            this.message.setText(`No match: +${NO_MATCH_AMMO} ammo`);

            // player.reserve = NO_MATCH_AMMO;

            // this.message.setText("YOU LOSE");
        }

        this.scene.sfx.prize();

        this.state = "result";
        this.time = 0;

        // this.state = "ready";
    }

    close() {
        this.state = "closed";
        this.box.setVisible(false);

        this.scene.input.keyboard.resetKeys();

        this.onClose();

        // this.scene.input.keyboard.removeAllKeys();

        // this.box.destroy();

        // this.onClose?.();
    }
}