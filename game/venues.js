// Four distinctive original curling rinks with unique architecture,
// palettes, lighting rigs, under-ice crests, and rinkside character props.

export const VENUES = {
  highland: {
    id: 'highland', name: 'Highland Timber Barn (1924)', short: 'Highland Barn',
    subtitle: 'Honey-oak boards • Brass pendant lamps • Tartan banners',
    bgHex: '#1b140f', fogHex: '#1f1610', floorHex: '#3c2718', boardHex: '#7d4d26', boardTrimHex: '#c89b4b',
    iceBaseHex: '#e7f2f8', iceTint: [0.95, 0.985, 1.02], ringOuter: '#1c4f8a', ringInner: '#b92b27',
    lineColor: '#253950', hogColor: '#a82723', crestTitle: 'LOCH AWE • 1924',
    ambientColor: 0xffe4c4, ambientInt: 0.78, keyColor: 0xfff1d6, keyInt: 1.05, fillColor: 0x99c2e8, fillInt: 0.42,
    lampColor: 0xffb85c, props: 'barn', tartanPrimary: '#8c1d18', tartanAccent: '#1c4d3a',
  },
  fjord: {
    id: 'fjord', name: 'Frozen Fjord Lantern Rink', short: 'Frozen Fjord',
    subtitle: 'Glacier ice • Nordic pier & oil lanterns • Snow-dusted spruces',
    bgHex: '#0b1624', fogHex: '#0d1b2c', floorHex: '#1b2b3d', boardHex: '#3e3229', boardTrimHex: '#8fa8be',
    iceBaseHex: '#dff0fa', iceTint: [0.89, 0.965, 1.05], ringOuter: '#164575', ringInner: '#c1332b',
    lineColor: '#1f3652', hogColor: '#b52e26', crestTitle: 'FJORDVIK ICE CLUB',
    ambientColor: 0x9fc4ee, ambientInt: 0.74, keyColor: 0xdff1ff, keyInt: 0.98, fillColor: 0xffb463, fillInt: 0.48,
    lampColor: 0xffa03b, props: 'fjord', tartanPrimary: '#1a426b', tartanAccent: '#c98e27',
  },
  bonspiel: {
    id: 'bonspiel', name: 'Grand Bonspiel Arena', short: 'Bonspiel Arena',
    subtitle: 'Championship sheet • Brass markers • Stone racks',
    bgHex: '#111722', fogHex: '#141c29', floorHex: '#252e3d', boardHex: '#2d3b4e', boardTrimHex: '#d4a64a',
    iceBaseHex: '#edf6fc', iceTint: [0.96, 0.99, 1.03], ringOuter: '#174d94', ringInner: '#c62828',
    lineColor: '#1e3554', hogColor: '#bf2222', crestTitle: 'GRAND BONSPIEL • SHEET B',
    ambientColor: 0xddeaff, ambientInt: 0.84, keyColor: 0xffffff, keyInt: 1.08, fillColor: 0xaad0f5, fillInt: 0.40,
    lampColor: 0xffe4a8, props: 'arena', tartanPrimary: '#1d3557', tartanAccent: '#d4a64a',
  },
  alpine: {
    id: 'alpine', name: 'Alpine Glass Pavilion', short: 'Alpine Pavilion',
    subtitle: 'Sunlit cedar terrace • Alpine flagstone • Brass rails',
    bgHex: '#1d2730', fogHex: '#222e38', floorHex: '#4b3b2c', boardHex: '#966b43', boardTrimHex: '#e0bc78',
    iceBaseHex: '#eef6fa', iceTint: [1.0, 0.99, 0.98], ringOuter: '#1d568f', ringInner: '#c2312a',
    lineColor: '#294057', hogColor: '#b82a23', crestTitle: 'ENGADIN PAVILION',
    ambientColor: 0xfff0d8, ambientInt: 0.88, keyColor: 0xfff6e5, keyInt: 1.12, fillColor: 0x9ac8eb, fillInt: 0.44,
    lampColor: 0xffd27d, props: 'alpine', tartanPrimary: '#2a5a44', tartanAccent: '#d9a441',
  },
};

export const VENUE_ORDER = ['highland', 'fjord', 'bonspiel', 'alpine'];
export const getVenue = (id) => VENUES[id] || VENUES.highland;
