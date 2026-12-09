// engine.387 Task 8 (ii): the Task 9 content, loaded on SANDBOX 1004 ONLY, before candidate fire 2 (plan Task 8: "the Task 9
// rows loaded on the bench only before fire 2"). NOT the Task 9 live load: no Task 9 script exists yet; these rows follow the
// plan's mapping table (§Mood lines → ECL mapping) and its six worked rows word for word. The plan gives the dial: tag only
// for worked rows 1-5; every other row's dial: tag, evening kind and voice condition is this bench's reading of agy's
// annotation against the plan's voice table — a bench draft, not the approved live load.
//   node ecl.js            dry: build, preflight through the real loader at the worktree HEAD, print
//   node ecl.js --apply    also: append the 61 rows, set rows 335 and 1166 (conditions, Active yes), read back
require('/root/GodWorld/lib/env');
const LIVE = process.env.GODWORLD_SHEET_ID;
const fs = require('fs');
const sheets = require('/root/GodWorld/lib/sheets');
const BENCH = '1tByPpT8QIgJppabjpEdAqPlTjcq2RBSkL_QDrGk8YcA', TITLE = 'Sandox_104_c109-live_Simulation_Narrative';
const apply = process.argv.includes('--apply');
const V = { reg: 'outabout>=55', home: 'outabout<=45', drag: 'outabout<=50', yell: 'fandom>=60', diner: 'fandom<=40', none: '' };
// [vibe, line#, text (agy tokens renamed), voice, kind, dial, extraCond, weight, extraTags]
const L = [
  ['celebratory', 1, 'stepped out onto the porch just to hear half of $HOMEHOOD yelling at midnight last night', 'home', 'vibe', 'warmth:up'],
  ['celebratory', 2, 'spent three times too long waiting for a glass at $NIGHTSPOT before midnight last night', 'reg', 'nightOut', 'composure:down'],
  ['celebratory', 3, 'got talked into staying out past midnight and finally called it around one last night', 'drag', 'vibe', 'sociability:up'],
  ['celebratory', 4, 'watched the countdown on $SHOW in pajamas while fireworks popped a block over last night', 'home', 'watched', 'outabout:down'],
  ['celebratory', 5, 'could not get a cab out of $HOTSPOT after the midnight toast last night', 'none', 'nightOut', 'composure:down'],
  ['celebratory', 6, 'clinked glasses with total strangers outside $NIGHTSPOT when the clock turned over last night', 'reg', 'nightOut', 'sociability:up', '', 1.1],   // worked row 1
  ['lively', 1, 'gave up trying to get a stool at $NIGHTSPOT and ended up laughing on the sidewalk instead last night', 'reg', 'nightOut', 'sociability:up'],
  ['lively', 2, 'meant to grab one quiet drink and did not get home until the kitchens closed last night', 'drag', 'vibe', 'outabout:up'],
  ['lively', 3, 'could hear music and patio chatter two blocks down $HOMEHOOD until late last night', 'home', 'vibe', 'warmth:up'],
  ['lively', 4, 'waited forty minutes for a table near $HOTSPOT because everybody had the same idea last night', 'none', 'nightOut', 'composure:down'],
  ['lively', 5, 'texted a friend to just put $SHOW on because there was nowhere to park by $NIGHTSPOT last night', 'none', 'watched', 'outabout:down'],
  ['cozy', 1, 'tucked into a back booth at $NIGHTSPOT while the chill sat on the windows last night', 'reg', 'nightOut', 'warmth:up'],
  ['cozy', 2, 'stayed wrapped up on the couch with $SHOW and a mug until the eyelids went heavy last night', 'home', 'watched', 'outabout:down', '', 1.0, ['act:rest']],   // worked row 2
  ['cozy', 4, 'nursed one slow pour at $RESTAURANT and never checked the clock once last night', 'reg', 'dinedOut', 'composure:up'],
  ['cozy', 5, 'walked past $NIGHTSPOT and almost went in just because the warm light looked so good from the curb last night', 'none', 'vibe', 'warmth:up'],
  ['festive-spooky', 1, 'ran through three bowls of candy before eight o\'clock on the porch last night', 'home', 'vibe', 'warmth:up'],
  ['festive-spooky', 2, 'spotted two people wearing the exact same homemade costume at $NIGHTSPOT last night', 'reg', 'nightOut', 'sociability:up'],
  ['festive-spooky', 3, 'only put on an old jacket and a hat so friends would stop nagging about coming out last night', 'drag', 'vibe', 'sociability:up'],
  ['festive-spooky', 4, 'had to inch the car down $HOMEHOOD behind a crowd of flashlights and capes last night', 'none', 'vibe', 'composure:down'],
  ['festive-spooky', 5, 'watched old creature features after $SHOW went off and picked through the leftover chocolates last night', 'home', 'watched', 'outabout:down'],
  ['festive-spooky', 6, 'walked past $CITYEVENT in $CITYEVENTHOOD and laughed at how seriously the grown-ups took their masks last night', 'none', 'cityEventAttend', 'warmth:up'],
  ['art-scene', 1, 'went for free sparkling water at a $HOMEHOOD gallery and accidentally argued about a painting for an hour last night', 'drag', 'vibe', 'openness:up', 'ARTS'],
  ['art-scene', 2, 'blocked out $HOTSPOT on purpose because First Friday sidewalks move at half speed last night', 'none', 'vibe', 'composure:down'],
  ['art-scene', 3, 'followed a chalk trail from $CITYEVENT straight over to $NIGHTSPOT for a late set last night', 'reg', 'nightOut', 'openness:up'],
  ['art-scene', 4, 'bought a small print off a folding table in $CITYEVENTHOOD before the good ones went last night', 'none', 'cityEventAttend', 'openness:up'],
  ['art-scene', 5, 'skipped the gallery crush and caught $SHOW at home with the windows open to the street band last night', 'home', 'watched', 'outabout:down'],
  ['community-pride', 1, 'sat at a long folding table outside $CITYEVENT trading stories with neighbors who have lived on the block thirty years last night', 'reg', 'cityEventAttend', 'warmth:up'],
  ['community-pride', 2, 'heard the older folks in $HOMEHOOD arguing fondly over how the avenue used to look last night', 'none', 'vibe', 'warmth:up'],
  ['community-pride', 3, 'only meant to stop by $CITYEVENT for ten minutes and stayed until the chairs got stacked last night', 'drag', 'cityEventAttend', 'sociability:up'],
  ['community-pride', 4, 'could not get $RESTAURANT without a wait because everybody was toasting Creation Day with family last night', 'none', 'dinedOut', 'composure:down'],
  ['community-pride', 5, 'stayed in reading old neighborhood photos while $SHOW played low in the background last night', 'home', 'watched', 'outabout:down'],
  ['sports-fever', 1, 'lost half a voice yelling at the screen inside $NIGHTSPOT over a third-quarter call last night', 'yell', 'nightOut', 'fandom:up', 'nightoaksplayed'],   // worked row 4
  ['sports-fever', 2, 'could tell how tense the block was just from how loud every porch cheered during $BROADCAST last night', 'home', 'watchedSports', 'fandom:up'],
  ['sports-fever', 4, 'tried to eat dinner at $RESTAURANT and gave up on hearing anyone across the table over the game roar last night', 'diner', 'dinedOut', 'composure:down'],
  ['sports-fever', 5, 'had $BROADCAST on in the kitchen with the sound up high enough to follow from the hallway last night', 'home', 'watchedSports', 'fandom:up'],
  ['game-night', 1, 'watched the whole room at $NIGHTSPOT go dead quiet on a free throw before erupting a second later last night', 'reg', 'nightOut', 'fandom:up', 'nightoaksplayed'],
  ['game-night', 3, 'got pulled out to watch the game at $NIGHTSPOT and spent more time watching the bartender\'s reactions than the screen last night', 'drag', 'nightOut', 'sociability:up'],
  ['game-night', 4, 'had to mute the group chat until getting home to watch $BROADCAST without spoilers last night', 'home', 'watchedSports', 'fandom:up'],
  ['active', 1, 'caught a decent crowd at $NIGHTSPOT — lively enough to stay two rounds without shouting to be heard last night', 'reg', 'nightOut', 'sociability:up'],
  ['active', 2, 'had to circle $NIGHTSPOTHOOD twice for parking before giving up and walking four blocks in last night', 'none', 'nightOut', 'composure:down'],   // worked row 5
  ['active', 3, 'got talked into one late dessert near $RESTAURANT and noticed the sidewalks stayed busy past ten last night', 'drag', 'dinedOut', 'outabout:up'],
  ['active', 4, 'leaned out the window watching couples and dog walkers still crossing $HOMEHOOD late last night', 'home', 'vibe', 'warmth:up'],
  ['active', 5, 'bumped into two different acquaintances on the walk down to $NIGHTSPOT last night', 'reg', 'nightOut', 'sociability:up'],
  ['quiet', 1, 'had the corner stools at $NIGHTSPOT practically wide open and traded stories with the bartender for an hour last night', 'reg', 'nightOut', 'sociability:up'],
  ['quiet', 2, 'turned off the porch light early and actually finished two chapters before $SHOW came on last night', 'home', 'watched', 'composure:up'],
  ['quiet', 3, 'walked right into $RESTAURANT with zero wait and felt almost guilty having the dining room so empty last night', 'none', 'dinedOut', 'outabout:up'],
  ['quiet', 4, 'got talked into coming out only to find $NIGHTSPOT stacking chairs twenty minutes early last night', 'drag', 'nightOut', 'composure:down'],   // worked row 3
  ['quiet', 5, 'heard a single late bus pass in $HOMEHOOD and nothing else for twenty minutes after last night', 'none', 'vibe', 'composure:up'],
  ['weather-muted', 1, 'watched people sprint from awnings to $NIGHTSPOT with wet collars and half-folded umbrellas last night', 'reg', 'nightOut', 'warmth:up'],
  ['weather-muted', 2, 'cancelled a walk across town the second the wind rattled the sash and put $SHOW on instead last night', 'home', 'watched', 'outabout:down'],
  ['weather-muted', 3, 'ended up at $RESTAURANT anyway because cabin fever beat staying dry at home last night', 'drag', 'dinedOut', 'outabout:up'],
  ['weather-muted', 4, 'stepped in a curb puddle outside $NIGHTSPOT ten paces from the door and spent the rest of the evening drying socks by the radiator last night', 'none', 'nightOut', 'composure:down'],
  ['weather-muted', 5, 'watched the patio chairs stacked against the glass at $RESTAURANT while four tables inside stayed full last night', 'none', 'dinedOut', 'warmth:up'],
  ['tense', 2, 'kept checking the block messages after deciding not to go near $HOTSPOT last night', 'home', 'vibe', 'composure:down'],
  ['tense', 3, 'got halfway down the block with friends and turned back to somebody\'s kitchen table instead last night', 'none', 'vibe', 'outabout:down'],
  ['tense', 4, 'felt the whole room at $NIGHTSPOT go stiff every time the door swung open loud last night', 'none', 'nightOut', 'composure:down'],
  ['steady', 1, 'had an unhurried dinner at $RESTAURANT and made it home before the late news without checking a watch last night', 'none', 'dinedOut', 'composure:up'],
  ['steady', 2, 'stopped into $NIGHTSPOT for one glass, swapped neighborhood gossip, and walked home on schedule last night', 'reg', 'nightOut', 'sociability:up'],
  ['steady', 3, 'let $SHOW run in the background while folding laundry and cleaning the kitchen sink last night', 'home', 'watched', 'outabout:down'],
  ['steady', 4, 'went looking for excitement at $NIGHTSPOT and got a Tuesday-grade crowd that only wanted to talk work last night', 'drag', 'nightOut', 'sociability:down'],
  ['steady', 5, 'sat out on the steps in $HOMEHOOD watching folks walk dogs at an ordinary pace last night', 'none', 'vibe', 'warmth:up']
];
const LEFT_OUT = ['cozy 3 held ({foodTrend})', 'sports-fever 3 out ({eveningSports})', 'game-night 2 out ({eveningSports})', 'game-night 5 out ("team colors", invented citywide mood)', 'tense 1 out ("sirens", invented incident)'];
const SLOTS = ['NIGHTSPOT', 'NIGHTSPOTHOOD', 'RESTAURANT', 'CITYEVENT', 'CITYEVENTHOOD', 'SHOW', 'HOTSPOT', 'HOMEHOOD', 'BROADCAST'];
const R335 = { text: 'left the playoff watch party with hoarse vocals and sticky shoes', cond: 'hood=Jack London;nightclubplayed;nightclubphase=playoffs' };
const R1166 = { text: 'a bartender wipes down the counter, their movements practiced as the crowd hums with post-game energy', cond: 'hood=Jack London;nightclubplayed' };

function buildRows(artsHoods) {
  return L.map(([vibe, n, text, voice, kind, dial, extra, weight, xtags]) => {
    const c = ['nightvibe=' + vibe];
    if (vibe === 'sports-fever' || vibe === 'game-night') c.push('nightclubplayed');
    if (extra === 'ARTS') c.push('hood=' + artsHoods.join('|')); else if (extra) c.push(extra);
    if (V[voice]) c.push(V[voice]);
    const tags = ['source:prevEvening', 'evening:' + kind, 'nightmood:' + vibe, 'dial:' + dial].concat(xtags || [], ['when:evening', 'auth:agy-1209']);
    return { vibe, n, row: ['line', 'evening.mood.' + vibe, '', text, weight || 1.0, c.join(';'), tags.join(','), '', 'yes'] };
  });
}

(async () => {
  if (BENCH === LIVE) throw new Error('bench = live');
  process.env.GODWORLD_SHEET_ID = BENCH;
  const client = await sheets.getClient();
  const t = (await client.spreadsheets.get({ spreadsheetId: BENCH, fields: 'properties.title' })).data.properties.title;
  if (t !== TITLE) throw new Error('title ' + t);
  console.log('TARGET ' + BENCH + ' "' + t + '"' + (apply ? ' (WRITE)' : ' (dry)'));
  const nm = await sheets.getSheetData('Neighborhood_Map'); const nh = nm[0].map(x => String(x).trim().toLowerCase());
  const iH = nh.indexOf('neighborhood'), iC = nh.indexOf('employercharacter');
  if (iH < 0 || iC < 0) throw new Error('Neighborhood_Map: no Neighborhood / EmployerCharacter column ' + JSON.stringify(nm[0]));
  const arts = [...new Set(nm.slice(1).filter(r => String(r[iC]).trim().toLowerCase() === 'arts').map(r => String(r[iH]).trim()).filter(Boolean))];
  if (!arts.length) throw new Error('no arts hood on Neighborhood_Map');
  console.log('arts hoods (Neighborhood_Map EmployerCharacter arts): ' + arts.join(' | '));
  const built = buildRows(arts);
  // ---- preflight ----
  const problems = [];
  const counts = {}; built.forEach(b => counts[b.vibe] = (counts[b.vibe] || 0) + 1);
  if (built.length !== 61) problems.push('row count ' + built.length + ' != 61');
  const heads = {};
  for (const b of built) {
    const [, pk, , text, , cond, tags] = b.row; const tl = tags.split(',');
    if (tl[0] !== 'source:prevEvening') problems.push(b.vibe + ' ' + b.n + ': first tag ' + tl[0]);
    if (tl.filter(x => /^dial:/.test(x)).length !== 1) problems.push(b.vibe + ' ' + b.n + ': dial tags');
    if (/[{}]/.test(text) || /\$[a-z]/.test(text)) problems.push(b.vibe + ' ' + b.n + ': brace or lowercase $ token');
    (text.match(/\$([A-Z_]+)/g) || []).forEach(tok => { if (!SLOTS.includes(tok.slice(1))) problems.push(b.vibe + ' ' + b.n + ': token ' + tok); });
    if (/\s,|,\s|;/.test(tags)) problems.push(b.vibe + ' ' + b.n + ': tags not comma-only');
    const hk = pk + '#' + text.slice(0, 40); if (heads[hk]) problems.push('shared 40-char head in ' + pk + ': ' + text.slice(0, 40)); heads[hk] = 1;
  }
  // the real loader (worktree HEAD = the candidate's code), bench ECL as is vs bench ECL + these rows + 335/1166 changed
  global.Logger = { log() {} };
  eval(fs.readFileSync('/root/gw-e387/phase02-world-state/loadEventContentLedger.js', 'utf8'));
  const ecl = await sheets.getSheetData('Event_Content_Ledger'); const h = ecl[0];
  const ci = n => h.indexOf(n);
  const find = txt => { const ix = ecl.map((r, i) => (i > 0 && String(r[ci('Text')]).trim() === txt) ? i : -1).filter(i => i > 0); if (ix.length !== 1) throw new Error('expected one row for ' + txt + ', found ' + ix.length); return ix[0]; };
  const i335 = find(R335.text), i1166 = find(R1166.text);
  console.log('row ' + (i335 + 1) + ' now: ' + JSON.stringify(ecl[i335]) + '\nrow ' + (i1166 + 1) + ' now: ' + JSON.stringify(ecl[i1166]));
  const run = rows => { const ctx = { summary: {}, ss: { getSheetByName: n => n === 'Event_Content_Ledger' ? { getDataRange: () => ({ getValues: () => rows }) } : null } }; loadEventContentLedger_(ctx); return ctx.summary.contentLedger; };
  const before = run(ecl);
  const after = ecl.map(r => r.slice());
  after[i335][ci('Conditions')] = R335.cond; after[i335][ci('Active')] = 'yes';
  after[i1166][ci('Conditions')] = R1166.cond; after[i1166][ci('Active')] = 'yes';
  built.forEach(b => after.push(b.row));
  const aft = run(after);
  const moodLoaded = Object.keys(aft.lines).filter(k => /^evening\.mood\./.test(k)).reduce((s, k) => s + aft.lines[k].length, 0);
  console.log('real loader: before lineCount ' + before.lineCount + ' skipped ' + before.skipped + ' | after lineCount ' + aft.lineCount + ' skipped ' + aft.skipped + ' | mood rows loaded ' + moodLoaded);
  if (aft.skipped !== before.skipped) problems.push('skipped moved ' + before.skipped + ' → ' + aft.skipped);
  if (moodLoaded !== 61) problems.push('mood rows loaded ' + moodLoaded);
  if (aft.lineCount - before.lineCount !== 63) problems.push('lineCount delta ' + (aft.lineCount - before.lineCount) + ' != 63 (61 + rows 335, 1166)');
  console.log('per vibe: ' + JSON.stringify(counts));
  console.log('left out (5 of agy\'s 66): ' + LEFT_OUT.join('; '));
  built.forEach(b => console.log('  ' + b.row[1] + ' #' + b.n + ' | ' + b.row[5] + ' | ' + b.row[6] + ' | ' + b.row[3]));
  fs.writeFileSync(__dirname + '/ecl-rows.json', JSON.stringify({ arts, rows: built.map(b => b.row), row335: R335, row1166: R1166, leftOut: LEFT_OUT }, null, 1));
  if (problems.length) { console.log('PREFLIGHT FAIL:\n  ' + problems.join('\n  ')); process.exit(1); }
  console.log('PREFLIGHT PASS (61 rows, 0 new skipped, 0 shared heads, one dial tag each, tokens ⊂ slots)');
  if (!apply) return;
  await sheets.appendRows('Event_Content_Ledger', built.map(b => b.row));
  await sheets.updateCell('Event_Content_Ledger', i335 + 1, 'Conditions', R335.cond); await sheets.updateCell('Event_Content_Ledger', i335 + 1, 'Active', 'yes');
  await sheets.updateCell('Event_Content_Ledger', i1166 + 1, 'Conditions', R1166.cond); await sheets.updateCell('Event_Content_Ledger', i1166 + 1, 'Active', 'yes');
  const back = await sheets.getSheetData('Event_Content_Ledger');
  const backRun = run(back);
  const mine = back.filter(r => String(r[ci('Tags')]).indexOf('auth:agy-1209') >= 0).length;
  console.log('READ BACK: ECL rows ' + (back.length - 1) + ', agy-1209 rows ' + mine + ', row ' + (i335 + 1) + ' ' + JSON.stringify([back[i335][ci('Conditions')], back[i335][ci('Active')]]) + ', row ' + (i1166 + 1) + ' ' + JSON.stringify([back[i1166][ci('Conditions')], back[i1166][ci('Active')]]) + ', loader lineCount ' + backRun.lineCount + ' skipped ' + backRun.skipped);
})().catch(e => { console.error('ERR', e.message); process.exit(1); });
