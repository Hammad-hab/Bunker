import Phaser from 'phaser';

export class Player extends Phaser.Physics.Arcade.Sprite {
    constructor(scene,x,y,texture){//can add frame later for like animations and stuff
        super(scene,x,y,texture);
        
        scene.add.existing(this)
        scene.Physics.add.existing(this)

        //physics constants and stuff
        this.setCollideWorldBounds(true);
        this.speed = 200; //measurement in pixels i think
        this.jumpForce = -10000; //to test
        this.health = 100; //yeah idk what to do with this yet i just feel like we'll need it if we want enemies
    }

    update(time,delta){//game loop area
        super.update(time,delta);
        this.handleMovement();
        this.handleHealth();
    }

    //TODO
    //handlemovement does what it says it does
    handleMovement(){
        //ill do this later probably
    }
    
    handleHealth(){
        //this is for, well, yk
        //ill do it later as well
    }
}