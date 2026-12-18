// One entry per map. Add a map here, run `npm run import`, then write its YAML files.
export default [
  {
    id: 'ambrose-island',
    hitmaps: { game: 'hitman2', location: 'ambrose-island', mission: 'shadows-in-the-water', variant: 'Professional' },
  },
  {
    id: 'ambrose-island-mutiny',
    hitmaps: { game: 'hitman2', location: 'ambrose-island', mission: 'mutiny-assignment', variant: 'Standard' },
  },
  {
    id: 'whittleton-creek',
    hitmaps: { game: 'hitman2', location: 'whittleton-creek', mission: 'another-life', variant: 'Professional' },
  },
  {
    id: 'isle-of-sgail',
    hitmaps: { game: 'hitman2', location: 'isle-of-sgail', mission: 'ark-society', variant: 'Professional' },
  },
  {
    id: 'mumbai',
    hitmaps: { game: 'hitman2', location: 'mumbai', mission: 'chasing-a-ghost', variant: 'Professional' },
  },
  {
    id: 'whittleton-creek-bitter-pill',
    hitmaps: { game: 'hitman2', location: 'whittleton-creek', mission: 'a-bitter-pill', variant: 'Professional' },
  },
  {
    // The five escalations play on the Another Life map, so they share its HITMAPS mission.
    id: 'whittleton-creek-escalations',
    hitmaps: { game: 'hitman2', location: 'whittleton-creek', mission: 'another-life', variant: 'Professional' },
  },
  {
    id: 'mumbai-illusions-of-grandeur',
    hitmaps: { game: 'hitman2', location: 'mumbai', mission: 'illusions-of-grandeur', variant: 'Professional' },
  },
  {
    // The six escalations play on the Chasing a Ghost map, so they share its HITMAPS mission.
    id: 'mumbai-escalations',
    hitmaps: { game: 'hitman2', location: 'mumbai', mission: 'chasing-a-ghost', variant: 'Professional' },
  },
  {
    // The six escalations play on the Ark Society map, so they share its HITMAPS mission.
    id: 'isle-of-sgail-escalations',
    hitmaps: { game: 'hitman2', location: 'isle-of-sgail', mission: 'ark-society', variant: 'Professional' },
  },
];
