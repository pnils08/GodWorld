// The kind of room a business gets, read off its Business_Ledger row's own words — the sector and the name, nothing
// else. One function, used twice: the page calls it when a room is gone into (template.html enterPlace), and the page
// check calls it on the ledger row and compares (scripts/worldViewCheck.js, rule `room`). ES5: it is inlined in the page.
//   name, sector: the row's Name and Sector.   rooms: a trade's own room is on (build.js ROOMS).
//   can: the trades the furniture file can furnish (life-rooms.js LIFE.rooms.TRADES); a trade not on it keeps the general room.
// Returns the flags the room is built from, and `kind`, its one-word name.
var ROOM_KIND = function (name, sector, rooms, can) {
  var KS = sector || '', nm = KS + ' ' + (name || '');
  var BAR = /tavern|\bpub\b|brew|lounge|nightlife|night ?club|dance club|tap ?room|cocktail|saloon|(sports|wine|dive) bar|^bar\b/i.test(KS); // by the sector, not the name: a supper club or a ramen bar is a place to eat
  var FOOD = !BAR && /caf|coffee|dining|restaurant|kitchen|food|ramen|grill|baker|roast|taquer|deli|\btea|pizza|diner|eatery/i.test(nm);
  var STAGE = /comedy|theat|venue|concert|cinema|jazz/i.test(KS);
  var FAITH = /faith|church|temple|masjid|mosque|synagog|parish|chapel/i.test(KS);
  var CLINIC = !FAITH && /health|medical|clinic|dental|hospital|therapy/i.test(KS);
  if (STAGE) { BAR = false; FOOD = true; } if (FAITH || CLINIC) { BAR = false; FOOD = false; }
  var SHOP = !BAR && !FOOD && !FAITH && !CLINIC && /retail|shop|store|boutique|grocer|market|pharmacy|antique|merchant|cycle|clothing|record|book|vintage|florist|hardware|cleaners|menswear/i.test(nm);
  var OFFICE = !BAR && !FOOD && !FAITH && !CLINIC && !SHOP && /research|architect|construction|systems|software|tech|law|consult|engineer|office|studio|public safety|crisis|authority|agency|media|financ|bank|insurance|real estate/i.test(KS);
  // a trade's own room (ROOMS=1; off without the switch): only a room that would otherwise be the general
  // one changes, and only on the row's own words. The sector first: a sector that says bar is a bar, one that names
  // desk work is an office. Where the sector says no more than "Services", the name: a laundry, a barber, a press.
  // A name that tells nothing (a mover, a tailor's neighbour) keeps the general room. "Moltbook" is not a bookshop.
  var TRADE = '', SECBAR = false;
  if (rooms && !BAR && !FOOD && !FAITH && !CLINIC && !STAGE) {
    if (SHOP && !/retail|shop|store|boutique|grocer|market|pharmacy|antique|merchant|cycle|clothing|record|\bbooks?\b|vintage|florist|hardware|cleaners|menswear/i.test(nm)) SHOP = false; // "book" inside another word is not a bookshop; any other shop word still makes a shop
    if (!SHOP && !OFFICE) {
      var BYNAME = /services|\bclub\b/i.test(KS); // the name is read only where the sector says no more than this
      if (/\b(karaoke|sports|wine|dive|cocktail|piano) bar\b|& bar\b|^bar\b/i.test(KS)) BAR = SECBAR = true; // not every "bar" pours: a juice bar, a nail bar
      else if (/\bschool\b|\beducation\b|\btutoring\b|\bcollege\b/i.test(KS)) TRADE = /driv|danc|cook|culinar|martial|yoga|beauty|flight|swim|riding/i.test(nm) ? '' : /music/i.test(KS) ? 'music' : /preschool|childcare|nursery/i.test(nm) ? 'nursery' : 'school';
      else if (/\bgallery\b/i.test(KS)) TRADE = 'gallery';
      else if (BYNAME) TRADE = /\blaundr/i.test(nm) ? 'laundry' : /\bbarbers?\b/i.test(nm) ? 'barber' : /\bsalon\b|\bbraids?\b/i.test(nm) ? 'salon' : /\bclimbing\b/i.test(nm) ? 'climb' : /\bgym\b|\bathletic club\b/i.test(nm) ? 'gym' : /\bauto\b|\btires?\b|\btransmission\b/i.test(nm) ? 'garage' : /\browing\b/i.test(nm) ? 'rowing' : /\bkayaks?\b|\bpaddle\b/i.test(nm) ? 'kayak' : /\bprint/i.test(nm) ? 'print' : ''; // "Press" alone is not read: in this ledger it is also juice and ironing
      if (TRADE && !(can || {})[TRADE]) TRADE = ''; // only a trade the furniture file can furnish
      if (!TRADE && !BAR && !/workforce/i.test(KS) && /\bcapital\b|\bcorporate\b|\bmanagement\b|\banalytics\b|\bcloud\b|\bplatform\b|\bdevelopment\b|\bscience\b|\btransit\b|\butilit(y|ies)\b|\blegal\b|\bjudicial\b|\bgovernment\b|\blogistics\b|\bcommunication\b/i.test(KS)) OFFICE = true;
    }
  }
  return { BAR: BAR, FOOD: FOOD, STAGE: STAGE, FAITH: FAITH, CLINIC: CLINIC, SHOP: SHOP, OFFICE: OFFICE, TRADE: TRADE, SECBAR: SECBAR,
    kind: STAGE ? 'stage' : BAR ? 'bar' : FOOD ? 'food' : FAITH ? 'faith' : CLINIC ? 'clinic' : SHOP ? 'shop' : OFFICE ? 'office' : TRADE || 'general' };
};
if (typeof module !== 'undefined' && module.exports) { // node: build.js and the page check
  module.exports = ROOM_KIND;
  ROOM_KIND.trades = function () { var L = {}; new Function('LIFE', require('fs').readFileSync(require('path').join(__dirname, 'life-rooms.js'), 'utf8'))(L); return L.rooms.TRADES; };
}
