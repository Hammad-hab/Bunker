
import Phaser from 'phaser';
import "./style.css"

class MainScene extends Phaser.Scene {
  constructor() {
    super('MainScene');
  }

  create() {
    this.add.text(100, 100, 'Hello, Phaser!', {
      fontSize: '32px',
      color: '#ffffff'
    });
  }
}


const config: any = {
  type: Phaser.AUTO,
  width: window.innerWidth,
  height: window.innerHeight,
  scene: MainScene,
  physics: {
    default: "arcade",
    arcade: {
      gravity: { y: 200 },
    },
  },
};

const game = new Phaser.Game(config);
