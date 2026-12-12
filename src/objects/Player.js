import Phaser from 'phaser';
import { Entity } from './Entity'; // NEW
import { weaponSystem } from '../systems/WeaponSystem.js'; // NEW


// export class Player extends Phaser.Physics.Arcade.Sprite {
export class Player extends Entity { // NEW
    constructor({scene, x, y, texture, moveSpeed, jumpSpeed, weaponName}){//can add frame later for like animations and stuff
        super(scene,x,y,texture);

        //weapon
        this.weaponName= weaponName;
        this.weaponVisual = scene.add.sprite(x,y,weaponName,0).setOrigin(.5,.5).setDepth(this.depth+1).setScale(.35);
        this.weaponSystem = new weaponSystem(this,weaponName);
        this.reloadKey = scene.input.keyboard.addKey(Phaser.Input.Keyboard.KeyCodes.R);

        //so the sprite is like way too big... so scale them down here, lets be consistent with other weapon sprites too please
        
        // Entity does these now
        // scene.add.existing(this)
        // this.scene = scene
        // scene.physics.add.existing(this)

        //physics constants and stuff
        // this.setCollideWorldBounds(true);

        this.moveSpeed = moveSpeed
        this.jumpSpeed = jumpSpeed


        this.lastGrounded = -1000;
        this.lastJumpPressed = -1000;
        
        this.speed = 200; //measurement in pixels i think
        this.jumpForce = -500; //to test
        // this.health = 100; //yeah idk what to do with this yet i just feel like we'll need it if we want enemies
    }

    update(cursors, time){//game loop area
        //super.update(cursors, time);
        this.handleMovement(cursors, time);
        this.updateWeaponVisual();
        this.weaponSystem.update(time.now);
      if (Phaser.Input.Keyboard.JustDown(this.reloadKey)) {
        this.weaponSystem.weapon.reload();
      }
    }

    //TODO
    //handlemovement does what it says it does
    handleMovement(cursors, time){
        //ill do this later probably
        //     const body = this.player.body;
        const now = time.now;
        const scene = this.scene 
        const left = cursors.left.isDown || scene.keys.A.isDown;
        const right = cursors.right.isDown || scene.keys.D.isDown;
        if (left && !right) {
          this.setVelocityX(-this.moveSpeed);
          this.setFlipX(true);
        } else if (right && !left) {
          this.setVelocityX(this.moveSpeed);
          this.setFlipX(false);
        } else {
          this.setVelocityX(0);
          
        }
        if (this.body.blocked.down || this.body.touching.down) this.lastGrounded = now;
    
        const jumpPressed =
          Phaser.Input.Keyboard.JustDown(cursors.up) ||
          Phaser.Input.Keyboard.JustDown(scene.keys.W) ||
          Phaser.Input.Keyboard.JustDown(scene.keys.SPACE);
        if (jumpPressed) this.lastJumpPressed = now;
    
        if (now - this.lastJumpPressed < 120 && now - this.lastGrounded < 100) {
          this.setVelocityY(-this.jumpSpeed);
          this.lastJumpPressed = -1000;
          this.lastGrounded = -1000;
        }
    
        const jumpReleased =
          Phaser.Input.Keyboard.JustUp(cursors.up) ||
          Phaser.Input.Keyboard.JustUp(scene.keys.W) ||
          Phaser.Input.Keyboard.JustUp(scene.keys.SPACE);
        if (jumpReleased && this.body.velocity.y < 0) {
          this.setVelocityY(this.body.velocity.y * 0.5);
        }
    
        // if (this.player.y > this.mapH + this.tileH * 3) this.respawn();
    }
    
    die(){
      this.setVelocity(0,0);
      this.body.enable = false;
      //respawn

      this.scene.time.delayedCall(1000,() => {//1 second
        this.scene.respawn();//respawn method is in scenes
      });
    }

    updateWeaponVisual(){
      const pointer = this.scene.input.activePointer;
      const angle = Phaser.Math.Angle.Between(this.x,this.y,pointer.worldX,pointer.worldY);

      this.setFlipX(Math.cos(angle)<0);
      const distance = 12;//distance (in px)

      this.weaponVisual.setPosition(this.x + Math.cos(angle)*distance, this.y + Math.sin(angle)*distance);//follow palyer

      //to make sure it isnt upside when facing right
      this.weaponVisual.setRotation(angle-Math.PI);//sprite faces left so rotate 1 pi radians
      this.weaponVisual.setFlipY(Math.cos(angle)>0);
      
    }
}