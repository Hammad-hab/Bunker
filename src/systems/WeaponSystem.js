import {Weapon} from '../weapons/Weapon.js';
import {weapons} from '../weapons/weapons.js';
import {DamageSystem} from './DamageSystem.js';
import Phaser from 'phaser';

export class weaponSystem{
    constructor(player,weaponName){
        this.player = player;
        this.scene = player.scene;

        const weaponData = weapons[weaponName];
        if(!weaponData) throw new Error('thats not real ${weaponName} doesn\'t exist');

        this.weapon = new Weapon(this.scene,weaponData);
    }

    update(currentTime){
        const pointer = this.scene.input.activePointer;
        if(pointer.leftButtonDown()){
            this.tryAttack(currentTime,pointer);
        }
    }

    tryAttack(currentTime,pointer){
        if(!this.weapon.canAttack(currentTime)) return;

        const player = this.player;
        const startX = player.x;
        const startY = player.y;

        //aiming and shooting
        const angle = Phaser.Math.Angle.Between(startX, startY, pointer.worldX, pointer.worldY);
        const distance = Phaser.Math.Distance.Between(startX,startY,pointer.worldX,pointer.worldY);
        const attackDistance = Math.min(distance,this.weapon.range);

        const endX = startX + Math.cos(angle) * attackDistance;
        const endY = startY + Math.sin(angle) * attackDistance;

        this.showAttackLine(startX,startY,endX,endY);
        //raycast
        const attackLine = new Phaser.Geom.Line(startX, startY, endX, endY);
        if(!this.weapon.attack(currentTime)) return;
        const enemies = this.scene.enemies ?? (this.scene.enemy ? [this.scene.enemy]:[]);//get enemies (not sure how the enemy objects work)

        for(const enemy of enemies){
            if(!enemy || !enemy.active || enemy.isDead) continue;
            const hit = Phaser.Geom.Intersects.LineToRectangle(attackLine, enemy.getBounds());

            if(!hit) continue;

            const isCrit = Math.random()<this.weapon.critChance;
            DamageSystem.dealDamage(player,enemy,
                {
                    damage:this.weapon.damage,
                    isCrit:isCrit,
                    critMult:this.weapon.critMult,
                    knockback:this.weapon.knockback
                }
            );
            break;
        }
    }

    showAttackLine(startX,startY,endX,endY){
        const graphics = this.scene.add.graphics();
        const width = Phaser.Math.Between(2,6);
        graphics.lineStyle(width, 0xF9CF57, .9);

        graphics.beginPath();
        graphics.moveTo(startX, startY);
        graphics.lineTo(endX, endY);
        graphics.strokePath();

        graphics.setDepth(1000);

        this.scene.tweens.add({
            targets: graphics,
            alpha: 0,
            duration: 100,
            onComplete: () => {graphics.destroy();}
        })
    }        
}