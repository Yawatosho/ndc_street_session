// Motifs use open fifths and octaves so their colour survives chord changes.
const fifth = 2 ** (7 / 12);
const notes = [fifth, 2, fifth, 2, 2];

function answerHit(p, hz, combo) {
  const degree = notes[(combo - 1) % notes.length];
  p.rim(0, .14);
  p.tone('triangle', .006, .102, hz * .52, hz * .5, .15, {glide: .023});
  p.brass(.024, .092, hz, .105);
  p.brass(.109, .121, hz * degree, .13, 1.015);
  if (combo >= 3) p.dust(.081, .031, 5100, 3200, .075);
  if (combo >= 8) p.clap(.11, .052);
}

function hornFill(p, hz, grid, steps, hold, bend, levelLift = false) {
  // Sixteenth-note pickups end in a longer call with a quiet single tape repeat.
  const last = steps.length - 1;
  steps.forEach(([position, ratio], i) => {
    const time = position * grid;
    const duration = i === last ? hold : grid * .60;
    p.brass(time, duration, hz * ratio, i === last ? .18 : .145, i === last ? bend : .99);
    if (i === last) {
      p.brass(time + grid * .82, duration * .68, hz * ratio, .033, bend);
      if (levelLift) p.dust(time, .10, 1200, 4100, .095);
    }
  });
}

const comboSteps = {
  5: [[0, 1], [1, 1], [2, fifth]],
  10: [[0, 1], [.75, 1], [1.5, fifth], [2.5, 2]],
  20: [[0, fifth], [1, 1], [1.5, 1], [2.5, 2]],
  30: [[0, 2], [.75, fifth], [1.5, 1], [2, 1], [3, fifth]],
  50: [[0, 1], [.5, 1], [1, fifth], [2, fifth], [3, 2]],
};

export const cues = {
  menu_open(p) { p.rim(0, .10); p.dust(.028, .066, 940, 2600, .09); },
  menu_back(p) { p.scratch(0, .079, false, .115); },
  gear_select(p) { p.rim(0, .115); p.dust(.025, .032, 3700, 2300, .09); },
  boost_select(p) { p.kick(0,.115); p.rim(.033,.095); },
  snap(p) { p.rim(0,.06); },
  linked_all(p,hz) { p.rim(0,.10); p.brass(.035,.086,hz*2,.065); },
  verdict_tap(p,hz,grid,{combo=0,miss=false}) {
    p.rim(0,.076);
    if(miss)p.dust(.004,.042,1700,620,.062);
    else {
      p.tone('triangle',0,.055,hz*2,hz*2,.06);
      if(combo>=5)p.clap(.024,.04);
      if(combo>=10)p.brass(.045,.078,hz*fifth,.055);
    }
  },
  gear_lock(p) { p.kick(0, .135); p.clap(.048, .14); },
  record_flip(p) { p.scratch(0, .051, true, .13); p.scratch(.054, .072, false, .14); },
  transport(p) { p.rim(0, .09); },
  input_on(p) { p.rim(0, .093); p.dust(.012, .032, 3300, 4100, .08); },
  input_off(p) { p.tone('triangle', 0, .048, 460, 290, .108); p.dust(0, .024, 2110, 1350, .085); },
  link(p) { p.rim(0, .105); p.rim(.053, .084); },
  question_start(p) { p.dust(0, .048, 3400, 1750, .085); p.rim(.021, .040); },
  round_ready(p, hz, grid) { p.rim(0, .11); p.scratch(grid, .085, true, .10); },
  correct(p, hz, grid, {combo}) { answerHit(p, hz, combo); },
  incorrect(p, hz) {
    p.rim(0, .08); p.scratch(.010, .115, false, .19);
    p.tone('triangle', .060, .14, hz * .75, hz * .5, .13, {color: [790, 460]});
    p.dust(.145, .04, 1950, 1060, .065);
  },
  combo_milestone(p, hz, grid, {combo, levelUp}) {
    p.rim(0, .14); p.kick(0, .20);
    const steps = comboSteps[combo] ?? comboSteps[5];
    hornFill(p, hz, grid, steps, .19, combo >= 20 ? 1.12 : 1.035, levelUp);
    p.clap(grid * steps.at(-1)[0], combo >= 10 ? .18 : .12);
  },
  level_up(p, hz, grid) {
    p.rim(0, .14);
    // Dub-siren pickup opens into the answer horn.
    p.tone('triangle', .012, grid * 1.4, hz * .56, hz * 1.42, .115, {attack: .018});
    hornFill(p, hz, grid, [[0, 1], [1.5, fifth], [2.5, 2]], .19, 1.07, true);
  },
  time_low(p) { p.rim(0, .095); p.dust(.115, .055, 3100, 1420, .14); },
  session_end(p, hz) {
    p.scratch(0, .20, false, .22);
    p.tone('triangle', 0, .29, hz, hz * .18, .19, {color: [1210, 330]});
    p.rim(.24, .082);
  },
  new_record(p, hz, grid) {
    p.kick(0, .24); p.clap(grid * 2, .16);
    hornFill(p, hz, grid, [[0, 1], [.75, 1], [1.5, fifth], [2.5, fifth], [4, 2]], .34, 1.075);
    p.brass(grid * 4, .25, hz, .07);
    p.tone('sine', grid * 4.8, .22, hz * 2.04, hz * fifth, .058);
  },
};
