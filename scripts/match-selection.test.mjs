import test from 'node:test';
import assert from 'node:assert/strict';
import { previewPlayers } from './match-selection.mjs';

const match = { team:[{eaClubId:118730},{eaClubId:671277}], fullTime:[1,0], kickOff:'2026-12-22T15:30:00Z' };
const game = (id, minutes, home = 1) => ({
  matchId:id, timestamp:Date.parse(match.kickOff)/1000 + minutes*60,
  clubs:{671277:{score:'0'},118730:{score:String(home)}}, players:{671277:{p:id}},
});
const games = [game('practice',11,0),game('official',31),game('late',60)];
test('prefer the FT score then nearest time', () => {
  assert.deepEqual(previewPlayers(match,games),['official']);
  assert.deepEqual(previewPlayers(match,games,'practice'),['practice']);
});
test('hold missing scores, equal candidates, unrelated clubs and distant games', () => {
  assert.deepEqual(previewPlayers({...match,fullTime:[]},games),[]);
  assert.deepEqual(previewPlayers(match,[...games,game('other',31)]),[]);
  assert.deepEqual(previewPlayers(match,[game('other day',1440)]),[]);
  assert.deepEqual(previewPlayers({...match,team:[{eaClubId:123},match.team[1]]},games),[]);
});
