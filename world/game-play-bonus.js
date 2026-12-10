export const PLAY_BONUS_GAMES=Object.freeze(['drop-the-beat','word-catch','word-alchemist','word-matching']);
export function playBonusPlan(completed){if(!Number.isSafeInteger(completed)||completed<0||completed>=Number.MAX_SAFE_INTEGER)throw Error('invalid completion count');const count=completed+1;return {count,amount:count%10===0?100:0};}
