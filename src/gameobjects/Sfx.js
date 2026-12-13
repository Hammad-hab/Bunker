import Phaser from "phaser";

// const FOOTSTEP_VOLUME=0.1
// const SCREM_VARIATION=12 
const FOOTSTEP_MS = 300; 
const SCREAM_MAX_VOLUME = 0.25;
const SCREM_GAP_MS = [2000, 5000];

export function preloadSfx(scene) {
    scene.load.audio("footstep", "/sfx/footstep_carpet_001.ogg");
    scene.load.audio("scream", "/sfx/dragon-studio-zombie-scream-324752.mp3");
    scene.load.audio("shotgun", "/sfx/universfield-shotgun-blast-352038.mp3");
    scene.load.audio("hurt", "/sfx/freesound_community-young-man-being-hurt-95628.mp3");
    scene.load.audio("death", "/sfx/universfield-dramatic-death-collapse-352720.mp3");
    scene.load.audio("bite", "/sfx/freesound_community-zombie-bite-96528.mp3");
    // scene.load.audio("prize", "/sfx/achievement-badge-pop-sound-1-547860");
    scene.load.audio("prize", "/sfx/vadim_makes_sound-achievement-badge-pop-sound-1-547860.mp3");
    scene.load.audio("zombie-death", "/sfx/freesound_community-zombie-death-2-95167.mp3");

    // scene.load.audio("ambient", "/sfx/ambience.mp3");
    // scene.load.audio("click", "/sfx/click.mp3");
}

export class Sfx {
    constructor(scene) {
        this.scene = scene;
        this.nextStep = 0;
        this.screamTimer = 1000;
        this.scream = null;

        // scene.events.on("shutdown", () => this.scream.stop());

        scene.events.once("shutdown", () => this.scream?.destroy());
    }

    footstep(now) {
        if (now < this.nextStep) return;

        this.nextStep = now + FOOTSTEP_MS;

        this.scene.sound.play("footstep", {
            volume: 0.4,
            rate: Phaser.Math.FloatBetween(0.9, 1.1),
        });

        // OLD ATTEMPT:
        // if (now % FOOTSTEP_MS === 0) {
        //     this.scene.sound.play("footstep");
        // }
    }

    shot(gun) {
        // the pistol is the same blast, higher and shorter
        this.scene.sound.play("shotgun", gun === "pistol" ? { volume: 0.35, rate: 1.7 } : { volume: 0.5 });

        // this.scene.sound.play("shotgun", { volume: 1 });
    }

    explosion() {
        // the shotgun blast slowed down, until there is a real explosion sound
        this.scene.sound.play("shotgun", { volume: 0.9, rate: 0.5 });
    }

    roar() {
        this.scene.sound.play("scream", { volume: 0.5, rate: 0.5 });
    }

    rumble() {
        this.scene.sound.play("shotgun", { volume: 0.5, rate: 0.25 });
    }

    hurt() {
        this.scene.sound.play("hurt", {
            volume: 0.5,
            rate: Phaser.Math.FloatBetween(0.95, 1.05),
        });
    }

    death() {
        this.scream?.stop();
        this.scene.sound.stopByKey("hurt");
        this.scene.sound.play("death", { volume: 0.6 });

        // this.scene.sound.stopAll();
    }

    bite() {
        this.scene.sound.play("bite", {
            volume: 0.4,
            rate: Phaser.Math.FloatBetween(0.9, 1.1),
        });
    }

    zombieDeath() {
        this.scene.sound.play("zombie-death", {
            volume: 0.35,
            rate: Phaser.Math.FloatBetween(0.8, 1.2),
        });
    }

    prize() {
        this.scene.sound.play("prize", { volume: 0.5 });
    }

    click() {
        this.blip(1800, 0.04, 0.2);
        this.blip(300, 0.07, 0.25);

        // this.scene.sound.play("click");
    }

    tick() {
        let randomThing = Phaser.Math.Between(700, 1300);
        let vol = Phaser.Math.FloatBetween(0.04, 0.1);

        this.blip(
            randomThing,
            0.025,
            vol
        );

        // this.blip(1000, 0.025, 0.05);
    }

    blip(freq, seconds, volume) {
        const { context, destination, mute } = this.scene.sound;
        if (!context || mute) return;

        const now = context.currentTime;
        const osc = context.createOscillator();
        const gain = context.createGain();

        osc.type = "square";
        osc.frequency.value = freq;

        gain.gain.setValueAtTime(volume, now);
        gain.gain.exponentialRampToValueAtTime(0.001, now + seconds);

        osc.connect(gain).connect(destination ?? context.destination);

        osc.start(now);
        osc.stop(now + seconds);

        // osc.start(now);
        // osc.start(now + seconds);

        // gain.gain.value = 0;
    }

    update(delta, zombies, player) {
        this.screamTimer -= delta;

        if (this.screamTimer > 0 || this.scream) return;

        const alive = zombies.filter((z) => !z.isDead);

        if (!alive.length) return;

        let guy = Phaser.Utils.Array.GetRandom(alive);

        let distancee = Phaser.Math.Distance.Between(
            guy.x,
            guy.y,
            player.x,
            player.y
        );

        // tried dist / 1000 but zombies were practically whispering
        let close = Phaser.Math.Clamp(1 - distancee / 600, 0.2, 1);

        this.scream = this.scene.sound.add("scream");

        this.scream.once("complete", () => {
            this.scream.destroy();
            this.scream = null;

            this.screamTimer = Phaser.Math.Between(...SCREM_GAP_MS);
        });

        this.scream.play({
            volume: SCREAM_MAX_VOLUME * close * Phaser.Math.FloatBetween(0.4, 1),
            rate: Phaser.Math.FloatBetween(0.75, 1.25),
        });

        // OLD ATTEMPT:
        //
        // zombies.forEach(z => {
        //     if (!z.isDead) {
        //         this.scene.sound.play("scream");
        //     }
        // });
        //

        // OLD DISTANCE CHECK:
        //
        // if (distanceLol < 200) {
        //     this.scream.play({ volume: 1 });
        // } else {
        //     this.scream.play({ volume: 0.1 });
        // }
        //

        // const close = 600 / distanceLol; ??????!??

        // TODO: different scream for each zombie maybe

    }
}