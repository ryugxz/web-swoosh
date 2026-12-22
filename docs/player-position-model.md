# Player Position Model

## Overview

The TeamSwoosh website uses a **dual-layer position model**: the database stores **real football positions** while the public-facing frontend displays **grouped positions** for simplicity.

## Why Real Positions in the Database?

1. **League Synchronisation** — External league systems (e.g. FIFA, AFF) use real positions. Storing `CB` instead of `DEF` avoids lossy conversion when syncing.
2. **Accuracy** — A centre-back (`CB`) plays a very different role from a right-back (`RB`). Grouping them both as `DEF` loses meaningful information.
3. **Analytics** — Future stat dashboards can break down performance by exact position.
4. **Admin Control** — Admins need to assign precise positions when managing the squad.

## Why Grouped Positions on the Frontend?

1. **User Experience** — Casual fans understand GK / DEF / MID / FWD better than CDM vs CAM.
2. **Visual Simplicity** — Player cards and filters stay clean with 4 options instead of 15.
3. **Consistent Display** — All public-facing pages show the same grouped labels.

## Position Mapping

| Real Position | Display Group |
|:---:|:---:|
| GK | GK |
| LB | DEF |
| CB | DEF |
| RB | DEF |
| LWB | DEF |
| RWB | DEF |
| CDM | MID |
| CM | MID |
| CAM | MID |
| LM | MID |
| RM | MID |
| LW | FWD |
| RW | FWD |
| CF | FWD |
| ST | FWD |

## Code Architecture

### Constants — `src/constants/playerPositions.js`

Single source of truth. Exports:

| Export | Purpose |
|---|---|
| `POSITION_GROUPS` | Group enum: `{ GK, DEF, MID, FWD }` |
| `POSITION_GROUP_MAP` | Maps every real position → group |
| `PRIMARY_POSITIONS` | All 15 real positions (for admin forms) |
| `SECONDARY_POSITIONS` | `[null, ...PRIMARY_POSITIONS]` (for optional secondary position) |
| `GROUP_OPTIONS` | `['GK', 'DEF', 'MID', 'FWD']` (for public filters) |
| `GROUPED_POSITION_OPTIONS` | Organised by group with `<optgroup>` support |
| `getPositionsForGroup(group)` | Returns positions belonging to a group |

### Utilities — `src/utils/playerPosition.js`

| Function | Purpose |
|---|---|
| `getPositionGroup(position)` | `'CB'` → `'DEF'`, `'CAM'` → `'MID'` |
| `isValidPosition(position)` | Returns `true` if position is in `PRIMARY_POSITIONS` |
| `getPositionDisplayLabel(position)` | Same as `getPositionGroup` (semantic alias) |
| `filterPlayersByGroup(players, group)` | Filters array by group |
| `matchesPositionFilter(position, filter)` | Supports both group and exact filters |

## Usage Examples

### Display Position to Users (Public Pages)

```jsx
import { getPositionGroup } from '../utils/playerPosition';

// In a player card:
<p>{getPositionGroup(player.position)}</p>
// CB → "DEF", CAM → "MID", ST → "FWD"
```

### Admin Form — Select Real Position

```jsx
import { GROUPED_POSITION_OPTIONS } from '../constants';

<select name="position" value={form.position} onChange={handleChange}>
  {GROUPED_POSITION_OPTIONS.map(group => (
    <optgroup key={group.group} label={group.group}>
      {group.positions.map(pos => <option key={pos} value={pos}>{pos}</option>)}
    </optgroup>
  ))}
</select>
```

### Filter by Group

```jsx
import { matchesPositionFilter } from '../utils/playerPosition';

// When user selects "DEF" in the filter:
const filtered = players.filter(p => matchesPositionFilter(p.position, 'DEF'));
// Returns players with position CB, LB, RB, LWB, RWB
```

## Adding a New Position

1. Add the position to `POSITION_GROUP_MAP` in `src/constants/playerPositions.js`
2. Add it to the appropriate group in `GROUPED_POSITION_OPTIONS`
3. That's it — everything else derives from the map automatically

## Database Schema

```sql
-- position and secondary_position are plain text columns
-- No enum constraint — supports any position string
create table public.players (
  ...
  position text not null,          -- e.g. 'CB', 'CAM', 'ST'
  secondary_position text,         -- nullable, e.g. 'LB', null
  ...
);
```

No migration was needed for this redesign since the `text` type already supports real positions.
