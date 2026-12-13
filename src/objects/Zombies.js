import { Enemy } from "./Enemy";

export class Zombie1 extends Enemy {
    constructor(scene, x, y) {
        super(scene, x, y, {
            type: "zombie1",
            stats: { health: 100, walkSpeed: 36, damage: 8 }, // 2 shots
        });
    }
}

// export class Werewolf extends Enemy {
//     constructor(scene, x, y) {
//         super(scene, x, y, {
//             type: "werewolf",
//             stats: { health: 220, walkSpeed: 90, damage: 25 },
//         });
//     }
// }

export class Zombie2 extends Enemy {
    constructor(scene, x, y) {
        super(scene, x, y, {
            type: "zombie2",
            stats: { health: 50, walkSpeed: 54, damage: 6 }, // fast, fragile: 1 shot, slower than the player (64)
        });
    }
}

export class Zombie3 extends Enemy {
    constructor(scene, x, y) {
        super(scene, x, y, {
            type: "zombie3",
            stats: { health: 160, walkSpeed: 26, damage: 14 }, // slow tank: 3 shots
        });
    }
}

export class Zombie4 extends Enemy {
    constructor(scene, x, y) {
        super(scene, x, y, {
            type: "zombie4",
            stats: { health: 120, walkSpeed: 46, damage: 11 }, // late-wave threat: 2 shots
        });
    }
}

// Shows up every few waves. Can't be stunned or pushed around.
export class Boss extends Enemy {
    constructor(scene, x, y, level = 1) {
        super(scene, x, y, {
            type: "zombie4",
            stats: {
                health: 360 + level * 120, walkSpeed: 34, damage: 20,
                scale: 0.65, attackRange: 26, stunMs: 0,
            },
        });
        this.isBoss = true;
        this.setTint(0xff9a6b);
    }
}

export const ZOMBIE_TYPES = [Zombie1, Zombie2, Zombie3, Zombie4];
// export const WEREWOLF_TYPES = [Werewolf];

// key suffix -> file name, frames per second, repeat
const ANIMS = {
    idle: ["Idle", 6, -1],
    walk: ["Walk", 10, -1],
    attack: ["Attack", 10, -1],
    // attack2: ["Attack_2", 10, -1],
    hurt: ["Hurt", 10, 0],
    dead: ["Dead", 6, 0],
};

export function preloadZombies(scene) {
    for (let i = 1; i <= ZOMBIE_TYPES.length; i++) {
        for (const [name, [file]] of Object.entries(ANIMS)) {
            scene.load.image(
                `zombie${i}-${name}`,
                `/spritesheets/Zombie_${i}/${file}.png`,
            );
        }
    }
}

// export function preloadWerewolf(scene) {
//     for (let i = 1; i <= WEREWOLF_TYPES.length; i++) {
//         for (const [name, [file]] of Object.entries(ANIMS)) {
//             scene.load.image(
//                 `zombie${i}-${name}`,
//                 `/spritesheets/Werewolf${i}/${file}.png`,
//             );
//         }
//     }
// }
export function createZombieAnims(scene) {
    //  (let i = 1; i <= ; i++) {
    for (let i = 1; i <= ZOMBIE_TYPES.length; i++) {
        
        for (const [name, [, frameRate, repeat]] of Object.entries(ANIMS)) {
            const key = `zombie${i}-${name}`;
            if (scene.anims.exists(key)) continue; // already made before a restart

            const texture = scene.textures.get(key);
            const { width, height } = texture.getSourceImage();
            const frames = [];

            // const frameCount = width / 128;
            // assumed every spritesheet was 128px high

            // for (let f = 0; f <= width / height; f++) {
            //     frames.push({ key, frame: f });
            // }

            for (let f = 0; f < Math.floor(width / height); f++) {
                texture.add(f, 0, f * height, 0, height, height);
                frames.push({ key, frame: f });
            }

            // texture.add(0, 0, 0, 0, width, height);
            // tried loading the whole sheet as one frame

            // scene.anims.create({
            //     key,
            //     frames: scene.anims.generateFrameNumbers(key),
            //     frameRate: 12,
            //     repeat: -1
            // });

            scene.anims.create({ key, frames, frameRate, repeat });

            // scene.anims.create({ key: name, frames, frameRate, repeat });
        }
    }
}