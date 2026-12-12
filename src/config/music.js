const releases = [
  ['play-it-smart', 'PLAY IT SMART!', 'Funky Pop Hip-Hop', 110, 58, '#d7ef39', 'tablet'],
  ['good-to-go', 'GOOD TO GO', 'Hip-Hop Soul', 105, 53, '#ff963f', 'sneaker'],
  ['click-clack', 'CLICK CLACK', 'Funky Breakbeat', 118, 53, '#70dceb', 'watch'],
  ['on-a-roll', 'ON A ROLL', 'UK Garage', 130, 58, '#f6a4ce', 'compass'],
  ['keep-it-movin', "KEEP IT MOVIN'", 'Hip House', 124, 55, '#c8b0fe', 'phones'],
  ['main-theme', 'N-D-C STREET SESSION', 'Funky Pop Hip-Hop', 107, 58, '#d7ef39', 'logo'],
];

export const TRACKS = releases.map(([id, title, genre, bpm, cueNote, color, motif]) => ({
  id, title, genre, bpm, cueNote, color,
  artwork: new URL('../../assets/' + (motif === 'logo' ? 'logo.webp' : 'gear/' + motif + '.webp'), import.meta.url).href,
  url: new URL('../../assets/audio/' + id + '.mp3', import.meta.url).href,
}));
export const endingTrack = {
  id:'ending',shortTitle:'After Hours Mix',title:'NDC STREET SESSION — After Hours Mix',genre:'MELLOW R&B',bpm:105,cueNote:53,color:'#c6acff',
  artwork:new URL('../../assets/story/ending.webp',import.meta.url).href,
  url:new URL('../../assets/audio/ending.mp3',import.meta.url).href,
};
export const takeoverTrack = {
  id:'takeover',artwork:new URL('../../assets/characters/takeover.webp',import.meta.url).href,shortTitle:'Flash!',title:'Flash! ひらめく瞬間',color:'#ffab48',
  url:new URL('../../assets/audio/takeover.mp3',import.meta.url).href,
};
const expanded=[...TRACKS,endingTrack];
export const arcadeTracks = cleared => cleared ? expanded : TRACKS;
export const trackById = id => expanded.find(track => track.id === id) ?? TRACKS[0];
