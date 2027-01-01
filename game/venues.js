// Four distinctive curling rinks with per-venue living ice physics profiles,
// authentic color palettes, lighting rigs, and character architecture.

export const VENUES = {
  highland: {
    id: 'highland', name: 'Highland Timber Barn (1924)', short: 'Highland Barn',
    iceProfile: 'Heavy Swingy Ice', decelMul: 1.07, curlMul: 1.24, sunSide: 0,
    subtitle: 'Heavy swingy barn ice • Oak floors • Stone racks & brass lamps',
    bgHex: '#1b130d', fogHex: '#1f160f', floorHex: '#5c3c22', boardHex: '#7c4c24', boardTrimHex: '#cfa14e',
    iceBaseHex: '#ebf3f8', iceTint: [0.97, 0.99, 1.01], ringOuter: '#1e4d88', ringInner: '#b62634',
    lineColor: '#243a52', hogColor: '#a82632', crestTitle: 'LOCH AWE • 1924',
    ambientColor: 0xffe6c8, ambientInt: 0.80, keyColor: 0xfff2d8, keyInt: 1.06, fillColor: 0x9bc4ea, fillInt: 0.42,
    lampColor: 0xffbc62, props: 'barn', tartanPrimary: '#8c1d24', tartanAccent: '#1c4d3a',
  },
  fjord: {
    id: 'fjord', name: 'Frozen Fjord Lantern Rink', short: 'Frozen Fjord',
    iceProfile: 'Keen Fast Glacier Ice', decelMul: 0.90, curlMul: 0.94, sunSide: 0,
    subtitle: 'Keen fast natural ice • Timber dock & oil lanterns • Starlit fjord',
    bgHex: '#0a1524', fogHex: '#0c192b', floorHex: '#1b2b3d', boardHex: '#423328', boardTrimHex: '#9ab2c8',
    iceBaseHex: '#e4f1fa', iceTint: [0.92, 0.975, 1.04], ringOuter: '#1a497d', ringInner: '#b82c34',
    lineColor: '#1f3652', hogColor: '#b02a30', crestTitle: 'FJORDVIK ICE CLUB',
    ambientColor: 0xa4c8f0, ambientInt: 0.76, keyColor: 0xe3f3ff, keyInt: 1.00, fillColor: 0xffb668, fillInt: 0.48,
    lampColor: 0xffa442, props: 'fjord', tartanPrimary: '#1a426b', tartanAccent: '#c98e27',
  },
  bonspiel: {
    id: 'bonspiel', name: 'Grand Bonspiel Arena', short: 'Bonspiel Arena',
    iceProfile: 'Tournament True Ice', decelMul: 1.00, curlMul: 1.05, sunSide: 0,
    subtitle: 'Tournament true ice • Sheet B glass dashers & stone racks',
    bgHex: '#121824', fogHex: '#151d2b', floorHex: '#2a3342', boardHex: '#2a394d', boardTrimHex: '#d9ae52',
    iceBaseHex: '#eef5fb', iceTint: [0.97, 0.99, 1.02], ringOuter: '#1c4f90', ringInner: '#b82532',
    lineColor: '#1e3554', hogColor: '#b42430', crestTitle: 'GRAND BONSPIEL • SHEET B',
    ambientColor: 0xdfeaff, ambientInt: 0.85, keyColor: 0xffffff, keyInt: 1.08, fillColor: 0xaad0f5, fillInt: 0.40,
    lampColor: 0xffe6b0, props: 'arena', tartanPrimary: '#1d3557', tartanAccent: '#d4a64a',
  },
  alpine: {
    id: 'alpine', name: 'Alpine Glass Pavilion', short: 'Alpine Pavilion',
    iceProfile: 'Sun-Side Melt Ice', decelMul: 0.97, curlMul: 1.04, sunSide: 1,
    subtitle: 'Right-wing morning sun melt • Sunlit cedar & alpine flagstones',
    bgHex: '#1d2730', fogHex: '#222e38', floorHex: '#4b3b2c', boardHex: '#946840', boardTrimHex: '#e2bf7a',
    iceBaseHex: '#eff6fa', iceTint: [1.0, 0.992, 0.982], ringOuter: '#1e528a', ringInner: '#b82a32',
    lineColor: '#294057', hogColor: '#b0282e', crestTitle: 'ENGADIN PAVILION',
    ambientColor: 0xfff1da, ambientInt: 0.88, keyColor: 0xfff6e5, keyInt: 1.12, fillColor: 0x9ac8eb, fillInt: 0.44,
    lampColor: 0xffd482, props: 'alpine', tartanPrimary: '#2a5a44', tartanAccent: '#d9a441',
  },
};

export const VENUE_ORDER = ['highland', 'fjord', 'bonspiel', 'alpine'];
export const getVenue = (id) => VENUES[id] || VENUES.highland;
