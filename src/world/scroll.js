// Scrolls whichever map is active, plus the obstacles, toward the player.
import { game, settings } from '../state.js';
import { scrollNeon } from './neonTrack.js';
import { scrollCity, cityInfo } from './city.js';
import { scrollObstacles } from './obstacles.js';

export function scrollWorld(dt) {
  if (game.speed <= 0) return;
  if (settings.map === 'city' && cityInfo.state === 'ready') scrollCity(dt);
  else scrollNeon(dt);
  scrollObstacles(dt);
}
