import Phaser from 'phaser';

export class DamageSystem{
    //attacker (entity that initiated attack)
    //attacked (entity that is hit)
    //data (information about the type of attack, ex: data ={crit,damage,modifiers,knockback,isEffect,etc.})
    /* 
        example data pack:
        data = {
            damage: 10,
            isCrit: true,
            critMult: 2,
            knockback: {x:50,y:50},
            effect: {'type':'burn','duration':5,'dps':2}
        }
    */
    static dealDamage(attacker,attacked,data={}){
        //content tbd ill work on it after finishing entity class since my idea for it lowk needs that
        if(!attacked || attacked.isDead) return;//edge case, null or dead
        
        const baseDamage = Number.isFinite(data.damage) ? data.damage : 0;
        const critMult = Number.isFinite(data.critMult) ? data.critMult : 1.5;
        let damage = Number.isFinite(data.damage) ? data.damage : 0;
        if(damage<0) damage = 0;

        if(data.isCrit){
            damage*=data.critMult ?? 1.5; 
        } 
        attacked.takeDamage(damage);
        //edge case again
        
        if(data.knockback && !attacked.isDead){
            const direction = attacker ? Math.sign(attacked.x-attacker.x)  || 1: 1;//knockback direction only on x axis, if for some reason same x it will just go right
            attacked.setVelocityX(
                direction * (data.knockback.x ?? 0)
            );
            attacked.setVelocityY(
                -(data.knockback.y ?? 0)
            )

        }
        return true;
    }
}