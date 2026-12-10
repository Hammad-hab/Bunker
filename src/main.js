import { Game } from "phaser";
import { Preloader } from "./preloader";
import { MainScene } from "./scenes/MainScene";
import { StartMenu } from "./scenes/StartMenu";
import { SplashScene } from "./scenes/SplashScene";
import { Player } from "./objects/Player";
import { Level1 } from "./scenes/Lvl1";

// More information about config: https://newdocs.phaser.io/docs/3.70.0/Phaser.Types.Core.GameConfig
const config = {
    type: Phaser.AUTO,
    parent: "phaser-container",
    width: window.innerWidth,
    height: window.innerHeight,
    backgroundColor: "#1c172e",
    pixelArt: true,
    roundPixel: false,
    max: {
        width: window.innerWidth,
        height: window.innerHeight,
    },
    scale: {
        mode: Phaser.Scale.FIT,
        autoCenter: Phaser.Scale.CENTER_BOTH
    },
    physics: {
        default: "arcade",
        arcade: {
            gravity: { y: 0 },
             debug: true
        }
    },
    scene: [
        Preloader,
        StartMenu,
        MainScene,
        Level1,
        // SplashScene,
    ]
};

new Game(config);