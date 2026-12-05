import type { Playlist, Track } from '../types/spotify';

export const DEMO_LIKED_TRACKS: Track[] = [
  { id: 'd1', uri: 'demo:track:d1', name: 'Resonance', artist: 'HOME', durationMs: 212000 },
  { id: 'd2', uri: 'demo:track:d2', name: 'Nightcall', artist: 'Kavinsky', durationMs: 258000 },
  { id: 'd3', uri: 'demo:track:d3', name: 'A Real Hero', artist: 'College, Electric Youth', durationMs: 267000 },
  { id: 'd4', uri: 'demo:track:d4', name: 'Tech Noir', artist: 'Gunship', durationMs: 297000 },
  { id: 'd5', uri: 'demo:track:d5', name: 'Sunset', artist: 'The Midnight', durationMs: 277000 },
  { id: 'd6', uri: 'demo:track:d6', name: 'After Dark', artist: 'Mr.Kitty', durationMs: 257000 },
  { id: 'd7', uri: 'demo:track:d7', name: 'Days of Thunder', artist: 'The Midnight', durationMs: 249000 },
  { id: 'd8', uri: 'demo:track:d8', name: 'Turbo Killer', artist: 'Carpenter Brut', durationMs: 208000 },
  { id: 'd9', uri: 'demo:track:d9', name: 'Veridis Quo', artist: 'Daft Punk', durationMs: 345000 },
  { id: 'd10', uri: 'demo:track:d10', name: 'Something About Us', artist: 'Daft Punk', durationMs: 232000 },
  { id: 'd11', uri: 'demo:track:d11', name: 'Memory Reboot', artist: 'VØJ, Narvent', durationMs: 209000 },
  { id: 'd12', uri: 'demo:track:d12', name: 'Midnight City', artist: 'M83', durationMs: 243000 },
  { id: 'd13', uri: 'demo:track:d13', name: 'Time', artist: 'Hans Zimmer', durationMs: 275000 },
  { id: 'd14', uri: 'demo:track:d14', name: 'Breathe', artist: 'Télépopmusik', durationMs: 279000 },
];

const EXTRA_SEARCH_TRACKS: Track[] = [
  { id: 'd15', uri: 'demo:track:d15', name: 'Instant Crush', artist: 'Daft Punk, Julian Casablancas', durationMs: 337000 },
  { id: 'd16', uri: 'demo:track:d16', name: 'Running in the Night', artist: 'FM-84, Ollie Wride', durationMs: 271000 },
  { id: 'd17', uri: 'demo:track:d17', name: 'Los Angeles', artist: 'The Midnight', durationMs: 302000 },
  { id: 'd18', uri: 'demo:track:d18', name: 'Innerbloom', artist: 'RÜFÜS DU SOL', durationMs: 578000 },
  { id: 'd19', uri: 'demo:track:d19', name: 'K.', artist: 'Cigarettes After Sex', durationMs: 317000 },
  { id: 'd20', uri: 'demo:track:d20', name: 'Solitude (Felsmann + Tiley Reinterpretation)', artist: 'M83', durationMs: 256000 },
];

export const DEMO_ALL_TRACKS: Track[] = [...DEMO_LIKED_TRACKS, ...EXTRA_SEARCH_TRACKS];

export const DEMO_PLAYLIST_TRACKS: Record<string, Track[]> = {
  'pl-gece': [DEMO_LIKED_TRACKS[0], DEMO_LIKED_TRACKS[1], DEMO_LIKED_TRACKS[2], DEMO_LIKED_TRACKS[5], DEMO_LIKED_TRACKS[10]],
  'pl-kodlama': [DEMO_LIKED_TRACKS[0], DEMO_LIKED_TRACKS[8], DEMO_LIKED_TRACKS[9], DEMO_LIKED_TRACKS[12], DEMO_LIKED_TRACKS[13]],
  'pl-synth': [DEMO_LIKED_TRACKS[3], DEMO_LIKED_TRACKS[4], DEMO_LIKED_TRACKS[6], DEMO_LIKED_TRACKS[7], EXTRA_SEARCH_TRACKS[1]],
  'pl-odak': [DEMO_LIKED_TRACKS[12], EXTRA_SEARCH_TRACKS[3], EXTRA_SEARCH_TRACKS[4], EXTRA_SEARCH_TRACKS[5]],
};

export const DEMO_PLAYLISTS: Playlist[] = [
  { id: 'pl-gece', uri: 'demo:playlist:pl-gece', name: 'Gece Sürüşü', trackCount: DEMO_PLAYLIST_TRACKS['pl-gece'].length, ownerId: 'demo-user', isWritable: true },
  { id: 'pl-kodlama', uri: 'demo:playlist:pl-kodlama', name: 'Kodlama Akışı', trackCount: DEMO_PLAYLIST_TRACKS['pl-kodlama'].length, ownerId: 'demo-user', isWritable: true },
  { id: 'pl-synth', uri: 'demo:playlist:pl-synth', name: 'Synthwave & Analog', trackCount: DEMO_PLAYLIST_TRACKS['pl-synth'].length, ownerId: 'demo-user', isWritable: true },
  { id: 'pl-odak', uri: 'demo:playlist:pl-odak', name: 'Derin Odak', trackCount: DEMO_PLAYLIST_TRACKS['pl-odak'].length, ownerId: 'demo-user', isWritable: true },
];
