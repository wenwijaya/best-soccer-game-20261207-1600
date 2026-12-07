// Sunset Strikers — game configuration: pitch geometry, team identities,
// match timing and tuning numbers. Every other module reads from here so a
// single edit re-balances the whole game.

export const CANVAS_WIDTH = 1280;
export const CANVAS_HEIGHT = 720;

// The pitch lives inside the stands. Goals sit on the left and right edges.
export const PITCH = {
  left: 96,
  top: 116,
  right: 1184,
  bottom: 604,
  goalMouthHalf: 72, // half-height of each goal mouth, in pixels
  goalDepth: 26, // how deep the net box sticks out past the goal line
};

export const MATCH_LENGTH_SECONDS = 120; // two-minute match
export const GOAL_CELEBRATION_SECONDS = 3.5;
export const KICKOFF_COUNTDOWN_SECONDS = 1.2;

export const BALL_RADIUS = 7;
export const PLAYER_RADIUS = 13;

// Ember FC attacks left-to-right; Azure Rovers defend the right goal.
export const TEAMS = {
  ember: {
    name: 'Ember FC',
    short: 'EMB',
    kit: '#ff5a2a',
    kitTrim: '#ffd23e',
    skin: '#f2c79b',
    attackDirection: 1, // +x
  },
  azure: {
    name: 'Azure Rovers',
    short: 'AZR',
    kit: '#2a7bff',
    kitTrim: '#e8f1ff',
    skin: '#8a5a3b',
    attackDirection: -1, // -x
  },
};

export const PLAYER_SPEED = 215; // px per second, jogging
export const PLAYER_SPRINT_SPEED = 305;
export const PLAYER_ACCELERATION = 1800;
export const STAMINA_MAX = 100;
export const STAMINA_SPRINT_DRAIN = 32; // per second while sprinting
export const STAMINA_REGEN = 16; // per second while not sprinting
export const STAMINA_MIN_TO_SPRINT = 12;

export const BALL_FRICTION = 0.62; // exponential damping per second
export const BALL_STOP_SPEED = 12;
export const PASS_SPEED = 560;
export const SHOT_SPEED = 760;
export const DRIBBLE_KICK = 260; // nudge the ball gets when its carrier runs
export const TACKLE_RADIUS = 26;
export const POSSESSION_RADIUS = 24;
export const GOALKEEPER_DIVE_SPEED = 420;

export const CROWD_ROWS = 5;
export const CROWD_DENSITY = 0.62; // fraction of stand seats filled

// Deterministic scenes the game accepts through the URL, so a screenshot can
// stage a moment (kickoff, an attack, a goal, full time) with the real game.
export const SCENES = ['kickoff', 'attack', 'goal', 'fulltime'];
