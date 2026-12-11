import Phaser from 'phaser';

export class Weapon{
    constructor({name,damage,critChance,critMult,knockback,cooldown,range,ammo,maxAmmo}){
        this.name = name;
        this.damage = damage;
        this.critChance = critChance;
        this.critMult = critMult;
        this.knockback = knockback;
        this.cooldown = cooldown;
        this.range = range;
        this.ammo = ammo;
        this.maxAmmo = maxAmmo;
        this.lastAttack = -Infinity;
    }

    canAttack(currentTime){
        return currentTime - this.lastAttack >= this.cooldown
        && this.ammo > 0; //super basic interpretation of attack speed
    }

    attack(currentTime){
        if(!this.canAttack(currentTime)) return false;

        this.lastAttack = currentTime;
        if(this.ammo!==Infinity)this.ammo--;
        return true;
    }

    reload(){
        this.ammo = this.maxAmmo;
    }
}