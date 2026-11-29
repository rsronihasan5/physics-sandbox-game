// State — one place for the run's score, stars, budget, log and undo history.
// Nothing here touches the network; undo snapshots are kept in memory.

export class GameState {
  constructor() {
    this.levelId = 'sandbox';
    this.score = 0;
    this.stars = { bridge: 0, topple: 0, launch: 0 };
    this.partsUsed = 0;
    this.partsLeft = null; // {toolId: n} when the level has a budget
    this.won = false;
    this.winText = '';
    this.winStars = 0;
    this.collapses = 0; // structures broken — the fun stat
    this.launches = 0;
    this.log = [];
    this.undoStack = [];
    this.gravityFlipped = false;
    this.wind = 0;
    this.soundOn = true;
    this.startedAt = Date.now();
  }
  reset(level) {
    this.levelId = level.id;
    this.partsUsed = 0;
    this.won = false;
    this.winText = '';
    this.winStars = 0;
    this.collapses = 0;
    this.launches = 0;
    this.undoStack = [];
    this.gravityFlipped = false;
    this.wind = 0;
    this.partsLeft = level.budget ? { ...level.budget } : null;
    this.startedAt = Date.now();
    this.addLog(`Started: ${level.name}`);
  }
  canAfford(toolId) {
    if (!this.partsLeft) return true;
    return (this.partsLeft[toolId] || 0) > 0;
  }
  spend(toolId) {
    this.partsUsed++;
    if (this.partsLeft && this.partsLeft[toolId] != null) this.partsLeft[toolId]--;
  }
  refund(toolId) {
    if (this.partsLeft && this.partsLeft[toolId] != null) this.partsLeft[toolId]++;
    this.partsUsed = Math.max(0, this.partsUsed - 1);
  }
  addLog(text) {
    const t = ((Date.now() - this.startedAt) / 1000).toFixed(0);
    this.log.unshift(`[${t}s] ${text}`);
    if (this.log.length > 8) this.log.pop();
  }
  awardWin(stars, text) {
    if (this.won) return;
    this.won = true;
    this.winStars = stars;
    this.winText = text;
    this.stars[this.levelId] = Math.max(this.stars[this.levelId] || 0, stars);
    this.score += stars * 100 + Math.max(0, 300 - this.partsUsed * 10);
    this.addLog(`★ ${text} (${stars} star${stars > 1 ? 's' : ''})`);
  }
  pushUndo(snapshot) {
    this.undoStack.push(snapshot);
    if (this.undoStack.length > 30) this.undoStack.shift();
  }
  popUndo() { return this.undoStack.pop(); }
  totalStars() {
    return (this.stars.bridge || 0) + (this.stars.topple || 0) + (this.stars.launch || 0);
  }
}
