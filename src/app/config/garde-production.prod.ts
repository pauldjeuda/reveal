import { MODE_DEMO } from './reglages';

/**
 * Cette ligne ne compile pas tant que MODE_DEMO vaut `true` : « Type 'true' is not assignable to type 'false' ».
 * Un build de production n'a de sens qu'avec de vrais services branchés (voir README, « Passer en production »).
 */
export const GARDE_PRODUCTION: false = MODE_DEMO;
