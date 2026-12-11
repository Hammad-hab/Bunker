//for storing data bout weapons

export const weapons = {
    makarov: {
        name:  'Makarov',
        damage: 10,
        critChance: 0.05,
        critmult: 1.2,
        knockback: {x:100,y:35},
        cooldown: 300,
        range: 350,
        ammo: 8,
        maxAmmo:8,
    },
    ak47:{
        name:  'AK-47',
        damage: 20,
        critChance: 0.1,
        critmult: 1.5,
        knockback: {x:20,y:5},
        cooldown: 100,
        range:500,
        ammo: 30,
        maxAmmo:30,
    },
    ks23:{
        name:  'KS-23',
        damage: 50,
        critChance: 0.2,
        critmult: 2,
        knockback: {x:600,y:150},
        cooldown: 500,
        range: 350,
        ammo: 4,
        maxAmmo:4
    }
};