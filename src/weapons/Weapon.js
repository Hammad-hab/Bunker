import Phaser from 'phaser';

export class Weapon{
    conructor({name,damage,critChance,critMult,knockback,attackSpeed,range,ammo,maxAmmo}){
        this.name = name;
        this.damage = damage;
        this.critChance = critChance;
        this.critMult = critMult;
        this.knockback = knockback;
        this.attackSpeed = attackSpeed;
        this.range = range;
        this.ammo = ammo;
        this.maxAmmo = maxAmmo;
        this.lastAttack = 0;
    }

    canAttack(attackSpeed){
        return attackSpeed - this.lastAttack >= this.attackSpeed; //super basic interpretation of attack speed
    }
}