
import Phaser from 'phaser';
import "./style.css"

class MainScene extends Phaser.Scene {
  constructor() {
    super('MainScene');
  }

  preload() {
    
    this.load.image('north-wall', "/Cracked_doll_on_wooden_dresser_e9b90eb7.jpg")
    this.load.image('south-wall', "/Horror_room_with_cracked_mirror_798432a4.jpg")
    this.load.image('east-wall', "/Horror_room_with_rocking_chair_e8524290.jpg")
    this.load.image('west-wall', "/Scratched_wooden_door_in_horror_71e4e1c9.jpg")
  }
  
  create() {
    this.add.image(window.innerWidth/2, window.innerHeight/2, "north-wall", )
    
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
