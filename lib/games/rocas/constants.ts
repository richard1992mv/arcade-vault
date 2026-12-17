// Valores portados sin cambios de references/started-games/02-asteroids/game.js.
// Espacio lógico del juego. El canvas se escala para ocupar el .crt-screen.
export const W = 800;
export const H = 600;
// Paso de simulación máximo (s): evita saltos de física tras un frame lento.
export const MAX_DT = 0.05;
// Asteroides, indexados por tamaño (1 pequeño, 2 mediano, 3 grande).
export const RADII = [0, 16, 30, 50] as const;
export const SPEEDS = [0, 85, 55, 32] as const;
export const POINTS = [0, 100, 50, 20] as const;
export const ASTEROID_SPEED_JITTER = 15;
export const ASTEROID_MAX_ROT_SPEED = 1.2;
export const ASTEROID_MIN_VERTS = 8;
export const ASTEROID_MAX_VERTS = 13;
// Factor del radio del asteroide en la colisión con la nave.
export const ASTEROID_HIT_FACTOR = 0.82;
// Generación de niveles.
export const FIRST_LEVEL_ASTEROIDS = 4;
export const LEVEL_ASTEROIDS_BASE = 3; // nivel N → 3 + N asteroides
export const SAFE_DIST = 130;
// Power-up de triple disparo.
export const POWERUP_DROP_CHANCE = 0.15;
export const POWERUP_GUARANTEED_KILLS = 5;
export const POWERUP_DURATION = 5;
export const POWERUP_TTL = 12;
export const POWERUP_RADIUS = 12;
export const POWERUP_MIN_SPEED = 20;
export const POWERUP_MAX_SPEED = 40;
export const TRIPLE_SPREAD = 0.18;
// Balas.
export const BULLET_SPEED = 520;
export const BULLET_TTL = 1.1;
export const BULLET_RADIUS = 2;
// Nave.
export const SHIP_RADIUS = 12;
export const SHIP_ROT = 3.5; // rad/s
export const SHIP_THRUST = 260; // px/s²
export const SHIP_DRAG = 0.987;
export const SHIP_NOSE = 21;
export const SHIP_SHOOT_COOLDOWN = 0.2;
export const SHIP_INVINCIBLE = 3;
// Vidas y reaparición.
export const START_LIVES = 3;
export const DEAD_TIME = 2;
// Partículas de explosión.
export const PARTICLE_MIN_SPEED = 30;
export const PARTICLE_MAX_SPEED = 130;
export const PARTICLE_MIN_LIFE = 0.4;
export const PARTICLE_MAX_LIFE = 1.1;
export const SHIP_EXPLOSION_PARTICLES = 14;
export const ASTEROID_PARTICLES_PER_SIZE = 5;
