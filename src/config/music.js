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
export const trackById = id => TRACKS.find(track => track.id === id) ?? TRACKS[0];
