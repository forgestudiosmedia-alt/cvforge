// Laskee pelien teoreettiset palautusprosentit ja ajaa simulaation.
import { randomBytes } from 'node:crypto';
import { slotTheoreticalRtp, slotSpin, SLOT_FLOATS_NEEDED } from '../shared/games.js';

const t = slotTheoreticalRtp();
console.log(`Aurora Gems teoreettinen RTP: ${(t.total * 100).toFixed(3)} % (linjat ${(t.lines * 100).toFixed(3)} %, scatter ${(t.scatter * 100).toFixed(3)} %)`);

const N = Number(process.argv[2] ?? 200000);
let bet = 0, win = 0, hits = 0;
for (let i = 0; i < N; i++) {
  const b = randomBytes(SLOT_FLOATS_NEEDED * 4);
  const f: number[] = [];
  for (let j = 0; j < SLOT_FLOATS_NEEDED; j++) f.push(b.readUInt32BE(j * 4) / 2 ** 32);
  const r = slotSpin(f, 100);
  bet += 100; win += r.totalWin; if (r.totalWin > 0) hits++;
}
console.log(`Simulaatio ${N} kierrosta: RTP ${((win / bet) * 100).toFixed(2)} %, osumatiheys ${((hits / N) * 100).toFixed(1)} %`);
