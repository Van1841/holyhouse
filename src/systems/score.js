import { CONFIG } from '../config.js';

const S = CONFIG.score;

export class Score {
  constructor() {
    this.time = 0;
    this.anomalies = 0;
    this.scares = 0;
    this.bonus = 0; // Last Candle run
  }

  breakdown(game, won) {
    const rows = [['Keys found', game.keys * S.key]];
    if (won) {
      rows.push(['Escaped the house', S.escape]);
      rows.push(['Time left', Math.max(0, Math.round(S.timeBudget - this.time)) * S.perSecondLeft]);
      rows.push(['Battery left', Math.round(game.flashlight.battery) * S.perBattery]);
      rows.push(['Wax left', Math.round(game.candle.wax) * S.perWax]);
    }
    rows.push(['Anomalies spotted', this.anomalies * S.anomaly]);
    rows.push(['Scares survived', this.scares * S.scare]);
    if (this.bonus) rows.push(['Last Candle bonus', this.bonus]);
    return { rows, total: rows.reduce((a, r) => a + r[1], 0), time: this.time };
  }
}
